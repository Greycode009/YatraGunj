/**
 * /health        -> "the process is alive" (load balancer liveness check)
 * /health/ready  -> "Postgres and Redis are reachable" (send traffic here?)
 * Mounted outside /api/v1 so the URL never changes between API versions.
 */
import type { PrismaClient } from '@prisma/client';
import { Router } from 'express';
import type Redis from 'ioredis';
import { z } from 'zod';
import { docs } from '../../common/openapi';

export function createHealthRouter(db: PrismaClient, redis: Redis): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    res.json({ status: 'ok', uptimeSeconds: Math.round(process.uptime()) });
  });

  router.get('/health/ready', async (_req, res) => {
    const [database, cache] = await Promise.all([
      db.$queryRaw`SELECT 1`.then(() => 'up' as const).catch(() => 'down' as const),
      redis.ping().then(() => 'up' as const).catch(() => 'down' as const),
    ]);
    const ok = database === 'up' && cache === 'up';
    res.status(ok ? 200 : 503).json({ status: ok ? 'ok' : 'degraded', checks: { database, redis: cache } });
  });

  docs.add({
    method: 'get', path: '/health/ready', tag: 'health', auth: false, summary: 'Readiness check',
    response: z.object({ status: z.string(), checks: z.object({ database: z.string(), redis: z.string() }) }),
  });

  return router;
}
