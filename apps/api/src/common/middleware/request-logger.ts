/**
 * Logs every request and gives it an id (from the X-Request-Id header set by a
 * load balancer, or a new UUID). The id is returned in the response header and
 * in error bodies, so a user's error can be found in the logs.
 * Adds `req.log` (a logger that includes the request id) and `req.id`.
 */
import { randomUUID } from 'node:crypto';
import { pinoHttp } from 'pino-http';
import { logger } from '../../infrastructure/logger';

export const requestLogger = pinoHttp({
  logger,
  genReqId: (req, res) => {
    const incoming = req.headers['x-request-id'];
    const given = Array.isArray(incoming) ? incoming[0] : incoming;
    // Accept the client's id only if it looks like one (no log injection, no huge values).
    const id = given && /^[A-Za-z0-9-]{8,64}$/.test(given) ? given : randomUUID();
    res.setHeader('x-request-id', id);
    return id;
  },
  customLogLevel: (_req, res, err) => (err || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info'),
  autoLogging: { ignore: (req) => req.url?.startsWith('/health') ?? false },
  serializers: {
    req: (req: { id: string; method: string; url: string }) => ({ id: req.id, method: req.method, url: safeUrl(req.url) }),
    res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
  },
});

/**
 * URLs without secrets: share-link tokens and payment ids are capabilities,
 * and gateway callbacks carry signed data in the query string.
 */
export function safeUrl(url: string): string {
  const [path = '', query] = url.split('?');
  const masked = path.replace(/^\/t\/[^/]+/, '/t/***').replace(/^\/pay\/[^/]+/, '/pay/***').replace(/^\/api\/v1\/share\/[^/]+/, '/api/v1/share/***');
  return query ? `${masked}?…` : masked;
}
