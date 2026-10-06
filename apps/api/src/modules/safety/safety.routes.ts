import { type RequestHandler, Router } from 'express';
import { requireRole } from '../../common/middleware/auth';
import { docs } from '../../common/openapi';
import type { SafetyController } from './safety.controller';
import {
  adminSosQuerySchema,
  raiseSosSchema,
  resolveSosSchema,
  shareLinkSchema,
  shareRideParamSchema,
  shareTokenParamSchema,
  sosIdParamSchema,
  sosResultSchema,
} from './safety.schemas';

/** API routes (mounted under /api/v1). */
export function createSafetyRouter(c: SafetyController, requireAuth: RequestHandler): Router {
  const router = Router();
  const A = '/api/v1';

  router.post('/safety/sos', requireAuth, c.raiseSos);
  docs.add({ method: 'post', path: `${A}/safety/sos`, tag: 'safety', summary: 'SOS: alert AutoRide (+ SMS the emergency contact). Pressing again = same alert', body: raiseSosSchema, response: sosResultSchema, successStatus: 201 });

  router.post('/rides/:rideId/share', requireAuth, requireRole('RIDER'), c.shareRide);
  docs.add({ method: 'post', path: `${A}/rides/:rideId/share`, tag: 'safety', summary: 'Passenger: get a live tracking link for this ride', params: shareRideParamSchema, response: shareLinkSchema });

  router.get('/share/:token', c.sharedTrip); // public: the tracking page reads this
  docs.add({ method: 'get', path: `${A}/share/:token`, tag: 'safety', summary: 'Public: live trip data for a share link (no phone numbers)', params: shareTokenParamSchema });

  const admin = [requireAuth, requireRole('ADMIN')];
  router.get('/admin/sos', ...admin, c.adminList);
  docs.add({ method: 'get', path: `${A}/admin/sos`, tag: 'admin: safety', summary: 'SOS alerts, newest first', query: adminSosQuerySchema });

  router.post('/admin/sos/:id/acknowledge', ...admin, c.acknowledge);
  docs.add({ method: 'post', path: `${A}/admin/sos/:id/acknowledge`, tag: 'admin: safety', summary: "I'm handling this SOS", params: sosIdParamSchema });

  router.post('/admin/sos/:id/resolve', ...admin, c.resolve);
  docs.add({ method: 'post', path: `${A}/admin/sos/:id/resolve`, tag: 'admin: safety', summary: 'Close an SOS with a note', params: sosIdParamSchema, body: resolveSosSchema });

  return router;
}

/** The public tracking web page, outside /api/v1: GET /t/<token>?lang=en */
export function createSharePageRouter(c: SafetyController): Router {
  const router = Router();
  router.get('/t/:token', c.sharePage);
  return router;
}
