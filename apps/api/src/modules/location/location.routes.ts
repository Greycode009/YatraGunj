import { type RequestHandler, Router } from 'express';
import { z } from 'zod';
import { requireRole } from '../../common/middleware/auth';
import { rateLimit } from '../../common/middleware/rate-limit';
import { docs } from '../../common/openapi';
import type { LocationController } from './location.controller';
import {
  goOnlineSchema,
  locationPingSchema,
  nearbyQuerySchema,
  nearbyResponseSchema,
  onlineStatusSchema,
} from './location.schemas';

export function createLocationRouter(controller: LocationController, requireAuth: RequestHandler): Router {
  const router = Router();
  const driverOnly = [requireAuth, requireRole('DRIVER')];
  const tag = 'location';

  router.post('/drivers/me/online', ...driverOnly, controller.goOnline);
  docs.add({ method: 'post', path: '/api/v1/drivers/me/online', tag, summary: 'Go online (approved drivers only)', body: goOnlineSchema, response: onlineStatusSchema });

  router.post('/drivers/me/offline', ...driverOnly, controller.goOffline);
  docs.add({ method: 'post', path: '/api/v1/drivers/me/offline', tag, summary: 'Go offline', response: onlineStatusSchema });

  router.get('/drivers/me/online-status', ...driverOnly, controller.status);
  docs.add({ method: 'get', path: '/api/v1/drivers/me/online-status', tag, summary: 'Am I online?', response: onlineStatusSchema });

  // Hottest endpoint: keep it cheap. Limit per driver (not per IP — CGNAT).
  router.post('/drivers/me/location', ...driverOnly, rateLimit({ name: 'location', max: 120, by: 'user' }), controller.ping);
  docs.add({
    method: 'post', path: '/api/v1/drivers/me/location', tag,
    summary: 'Send GPS points (batch of 1-50). 409 DRIVER_OFFLINE means: stop sending, show offline.',
    body: locationPingSchema, response: z.object({ accepted: z.number() }),
  });

  router.get('/admin/location/nearby', requireAuth, requireRole('ADMIN'), controller.nearby);
  docs.add({
    method: 'get', path: '/api/v1/admin/location/nearby', tag,
    summary: 'Online autos near a point, nearest first (admin / debugging)',
    query: nearbyQuerySchema, response: nearbyResponseSchema,
  });

  return router;
}
