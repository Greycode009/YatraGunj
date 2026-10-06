import { type RequestHandler, Router } from 'express';
import { z } from 'zod';
import { requireRole } from '../../common/middleware/auth';
import { docs } from '../../common/openapi';
import {
  adminDriverListSchema,
  adminListDriversQuerySchema,
  documentTypeParamSchema,
  driverMeResponseSchema,
  reasonSchema,
  reviewDocumentSchema,
  userIdParamSchema,
} from '../drivers/drivers.schemas';
import type { AdminDriversController } from './admin-drivers.controller';
import type { AdminOpsController } from './admin-ops.controller';
import {
  adminReasonSchema,
  adminRidesQuerySchema,
  adminUsersQuerySchema,
  fareRuleIdParamSchema,
  insightsQuerySchema,
  rideIdParamSchema,
  updateFareRuleSchema,
} from './admin.schemas';
import { type AdminOverviewController, liveDriversQuerySchema } from './admin-overview.controller';

export function createAdminRouter(
  drivers: AdminDriversController,
  overview: AdminOverviewController,
  ops: AdminOpsController,
  requireAuth: RequestHandler,
): Router {
  const router = Router();
  router.use('/admin', requireAuth, requireRole('ADMIN')); // protects every /admin/* route below
  const dayStats = z.object({
    date: z.string(), requested: z.number(), completed: z.number(), cancelled: z.number(), unmatched: z.number(), fares: z.number(),
  });

  router.get('/admin/overview', overview.overview);
  docs.add({
    method: 'get', path: '/api/v1/admin/overview', tag: 'admin: dashboard', summary: 'Dashboard numbers',
    response: z.object({
      drivers: z.record(z.number()),
      driversTotal: z.number(),
      ridersTotal: z.number(),
      onlineNow: z.number(),
      openSos: z.number(),
      activeRides: z.number(),
      today: dayStats,
      last7Days: z.array(dayStats),
    }),
  });

  router.get('/admin/live/drivers', overview.liveDrivers);
  docs.add({
    method: 'get', path: '/api/v1/admin/live/drivers', tag: 'admin: dashboard',
    summary: 'Online autos with name/phone/plate for the live map (default: 15 km around Nepalgunj)',
    query: liveDriversQuerySchema,
    response: z.array(
      z.object({
        userId: z.string(), name: z.string().nullable(), phone: z.string(), plateNumber: z.string().nullable(),
        lat: z.number(), lng: z.number(), heading: z.number().nullable(), updatedAt: z.string(), distanceMeters: z.number(),
      }),
    ),
  });

  const tag = 'admin: drivers';
  const base = '/api/v1/admin/drivers';
  const withDocType = userIdParamSchema.merge(documentTypeParamSchema);

  router.get('/admin/drivers', drivers.list);
  docs.add({
    method: 'get', path: base, tag, query: adminListDriversQuerySchema, response: adminDriverListSchema,
    summary: 'Driver list / review queue (e.g. ?status=PENDING_REVIEW), oldest submission first',
  });

  router.get('/admin/drivers/:userId', drivers.detail);
  docs.add({
    method: 'get', path: `${base}/:userId`, tag, params: userIdParamSchema, response: driverMeResponseSchema,
    summary: 'Driver details with 5-minute document view links',
  });

  router.post('/admin/drivers/:userId/documents/:type/review', drivers.reviewDocument);
  docs.add({
    method: 'post', path: `${base}/:userId/documents/:type/review`, tag, params: withDocType,
    body: reviewDocumentSchema, response: driverMeResponseSchema, summary: 'Approve or reject one document',
  });

  router.post('/admin/drivers/:userId/approve', drivers.approve);
  docs.add({
    method: 'post', path: `${base}/:userId/approve`, tag, params: userIdParamSchema, response: driverMeResponseSchema,
    summary: 'Approve driver (all required documents must be approved)',
  });

  router.post('/admin/drivers/:userId/reject', drivers.reject);
  docs.add({
    method: 'post', path: `${base}/:userId/reject`, tag, params: userIdParamSchema, body: reasonSchema,
    response: driverMeResponseSchema, summary: 'Reject registration (driver can fix and resubmit)',
  });

  router.post('/admin/drivers/:userId/suspend', drivers.suspend);
  docs.add({
    method: 'post', path: `${base}/:userId/suspend`, tag, params: userIdParamSchema, body: reasonSchema,
    response: driverMeResponseSchema, summary: 'Suspend an approved driver',
  });

  router.post('/admin/drivers/:userId/reinstate', drivers.reinstate);
  docs.add({
    method: 'post', path: `${base}/:userId/reinstate`, tag, params: userIdParamSchema, response: driverMeResponseSchema,
    summary: 'Lift a suspension',
  });

  // ---------- rides ----------
  const A = '/api/v1/admin';
  router.get('/admin/rides', ops.listRides);
  docs.add({ method: 'get', path: `${A}/rides`, tag: 'admin: rides', query: adminRidesQuerySchema, summary: 'Rides, newest first (group=active|completed|cancelled|unmatched, from/to = Nepal dates, userId)' });

  router.get('/admin/rides/:rideId', ops.rideDetail);
  docs.add({ method: 'get', path: `${A}/rides/:rideId`, tag: 'admin: rides', params: rideIdParamSchema, summary: 'One ride: everything + timeline + offers + ratings' });

  router.post('/admin/rides/:rideId/cancel', ops.cancelRide);
  docs.add({ method: 'post', path: `${A}/rides/:rideId/cancel`, tag: 'admin: rides', params: rideIdParamSchema, body: adminReasonSchema, summary: 'End a stuck ride (nobody is blamed)' });

  // ---------- people ----------
  router.get('/admin/users', ops.listUsers);
  docs.add({ method: 'get', path: `${A}/users`, tag: 'admin: people', query: adminUsersQuerySchema, summary: 'Search people by phone or name (role=RIDER is a passenger, DRIVER is a rider)' });

  router.get('/admin/users/:userId', ops.userDetail);
  docs.add({ method: 'get', path: `${A}/users/:userId`, tag: 'admin: people', params: userIdParamSchema, summary: 'One person: stats, cancellations, recent rides, ratings received' });

  router.post('/admin/users/:userId/block', ops.blockUser);
  docs.add({ method: 'post', path: `${A}/users/:userId/block`, tag: 'admin: people', params: userIdParamSchema, body: adminReasonSchema, summary: 'Block: logged out everywhere, cannot use the apps' });

  router.post('/admin/users/:userId/unblock', ops.unblockUser);
  docs.add({ method: 'post', path: `${A}/users/:userId/unblock`, tag: 'admin: people', params: userIdParamSchema, summary: 'Unblock' });

  // ---------- fares ----------
  router.get('/admin/fare-rules', ops.listFares);
  docs.add({ method: 'get', path: `${A}/fare-rules`, tag: 'admin: fares', summary: 'All fare rules (paisa)' });

  router.patch('/admin/fare-rules/:id', ops.updateFare);
  docs.add({ method: 'patch', path: `${A}/fare-rules/:id`, tag: 'admin: fares', params: fareRuleIdParamSchema, body: updateFareRuleSchema, summary: 'Change prices (applies to new estimates)' });

  // ---------- insights ----------
  router.get('/admin/insights/cancellations', ops.cancellations);
  docs.add({ method: 'get', path: `${A}/insights/cancellations`, tag: 'admin: insights', query: insightsQuerySchema, summary: 'Cancellation totals, reasons, top cancellers, people on a break' });

  router.get('/admin/insights/ratings', ops.ratingInsights);
  docs.add({ method: 'get', path: `${A}/insights/ratings`, tag: 'admin: insights', summary: 'Lowest-rated riders/passengers and recent 1–2 star ratings' });

  return router;
}
