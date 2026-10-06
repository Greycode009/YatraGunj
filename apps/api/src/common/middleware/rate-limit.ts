/**
 * Rate limiting with counters stored in Redis, so the limit is shared by ALL
 * API servers (an in-memory counter would reset per server).
 *
 *   router.post('/otp/request', rateLimit({ name: 'otp-request', max: 30 }), ...)
 */
import type { RequestHandler } from 'express';
import { rateLimit as expressRateLimit } from 'express-rate-limit';
import { RedisStore, type RedisReply } from 'rate-limit-redis';
import { ErrorCode, type ApiErrorBody } from '@autoride/types';
import { config } from '../../config/env';
import { redis, RedisKeys } from '../../infrastructure/redis';

export function rateLimit(options: {
  name: string;
  max: number;
  windowSeconds?: number;
  /** 'ip' (default) or 'user' (needs requireAuth before it). */
  by?: 'ip' | 'user';
}): RequestHandler {
  return expressRateLimit({
    windowMs: (options.windowSeconds ?? config.rateLimit.windowSeconds) * 1000,
    limit: options.max,
    ...(options.by === 'user'
      ? { keyGenerator: (req) => `user:${req.user?.id ?? 'anon'}` }
      : {}),
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    store: new RedisStore({
      prefix: `${RedisKeys.rateLimitPrefix}${options.name}:`,
      sendCommand: (command: string, ...args: string[]) => redis.call(command, ...args) as Promise<RedisReply>,
    }),
    handler: (req, res) => {
      const body: ApiErrorBody = {
        error: { code: ErrorCode.RATE_LIMITED, message: 'Too many requests', requestId: String(req.id) },
      };
      res.status(429).json(body);
    },
  });
}

/** Default limit for every /api/v1 route. */
export function globalRateLimit(): RequestHandler {
  return rateLimit({ name: 'global', max: config.rateLimit.max });
}
