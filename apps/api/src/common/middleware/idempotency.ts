/**
 * Makes a POST safe to retry on a flaky mobile network.
 *
 * The app sends a random `Idempotency-Key` header (a UUID it generates once per
 * action). If the request is retried with the same key we return the FIRST
 * response instead of e.g. creating a second ride.
 *
 *   router.post('/rides', requireAuth, idempotent(), controller.create)
 */
import { createHash } from 'node:crypto';
import type { RequestHandler } from 'express';
import { ErrorCode } from '@autoride/types';
import { AppError, ConflictError } from '../errors';
import { redis, RedisKeys } from '../../infrastructure/redis';

type Stored =
  | { state: 'processing'; fingerprint: string }
  | { state: 'done'; fingerprint: string; status: number; body: unknown };

export function idempotent(options: { required?: boolean; ttlSeconds?: number } = {}): RequestHandler {
  const required = options.required ?? true;
  const ttlSeconds = options.ttlSeconds ?? 24 * 3600;

  return async (req, res, next) => {
    const clientKey = req.header('idempotency-key');
    if (!clientKey) {
      if (required) throw new AppError(ErrorCode.VALIDATION_FAILED, 'Idempotency-Key header is required');
      next();
      return;
    }
    if (clientKey.length > 128) throw new AppError(ErrorCode.VALIDATION_FAILED, 'Idempotency-Key is too long');

    // Scope by user + route so two users can't collide on the same key.
    const key = RedisKeys.idempotency(`${req.user?.id ?? 'anon'}:${req.method}:${req.baseUrl}${req.path}`, clientKey);
    const fingerprint = createHash('sha256').update(JSON.stringify(req.body ?? {})).digest('hex');

    // Claim the key. "processing" expires quickly in case this server crashes mid-request.
    const claimed = await redis.set(key, JSON.stringify({ state: 'processing', fingerprint } satisfies Stored), 'EX', 60, 'NX');
    if (claimed !== 'OK') {
      const raw = await redis.get(key);
      const existing = raw ? (JSON.parse(raw) as Stored) : null;
      if (!existing) throw new ConflictError('Please retry', ErrorCode.IDEMPOTENCY_CONFLICT);
      if (existing.fingerprint !== fingerprint) {
        throw new AppError(ErrorCode.IDEMPOTENCY_CONFLICT, 'Idempotency-Key reused with a different body', 422);
      }
      if (existing.state === 'processing') {
        throw new ConflictError('Original request is still processing', ErrorCode.IDEMPOTENCY_CONFLICT);
      }
      res.setHeader('Idempotent-Replayed', 'true');
      res.status(existing.status).json(existing.body);
      return;
    }

    // Capture the response body so we can store it when the request finishes.
    let responseBody: unknown;
    const originalJson = res.json.bind(res);
    res.json = (body: unknown) => {
      responseBody = body;
      return originalJson(body);
    };
    res.on('finish', () => {
      if (res.statusCode < 400) {
        const done: Stored = { state: 'done', fingerprint, status: res.statusCode, body: responseBody };
        void redis.set(key, JSON.stringify(done), 'EX', ttlSeconds);
      } else {
        void redis.del(key); // failed -> let the client retry for real
      }
    });
    next();
  };
}
