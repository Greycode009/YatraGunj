import { type RequestHandler, Router } from 'express';
import { z } from 'zod';
import { requireRole } from '../../common/middleware/auth';
import { docs } from '../../common/openapi';
import type { SupportController } from './support.controller';
import { adminComplaintsQuerySchema, adminReplySchema, complaintIdParamSchema, createComplaintSchema } from './support.schemas';

export function createSupportRouter(c: SupportController, requireAuth: RequestHandler): Router {
  const router = Router();
  const A = '/api/v1';
  const asQuery = z.object({ as: z.enum(['rider', 'driver']).optional() });

  router.post('/support/complaints', requireAuth, c.create);
  docs.add({ method: 'post', path: `${A}/support/complaints`, tag: 'support', summary: 'Report a problem with a finished ride (?as=driver when reporting as the rider)', query: asQuery, body: createComplaintSchema, successStatus: 201 });

  router.get('/support/complaints', requireAuth, c.listMine);
  docs.add({ method: 'get', path: `${A}/support/complaints`, tag: 'support', summary: 'My reports, newest first, with admin replies' });

  const admin = [requireAuth, requireRole('ADMIN')];
  router.get('/admin/complaints', ...admin, c.adminList);
  docs.add({ method: 'get', path: `${A}/admin/complaints`, tag: 'admin: support', summary: 'Support tickets (open ones oldest first)', query: adminComplaintsQuerySchema });

  router.post('/admin/complaints/:id/reply', ...admin, c.reply);
  docs.add({ method: 'post', path: `${A}/admin/complaints/:id/reply`, tag: 'admin: support', summary: 'Reply (push notification to the person). status RESOLVED closes it, IN_REVIEW keeps it open', params: complaintIdParamSchema, body: adminReplySchema });

  router.post('/admin/complaints/:id/dismiss', ...admin, c.dismiss);
  docs.add({ method: 'post', path: `${A}/admin/complaints/:id/dismiss`, tag: 'admin: support', summary: 'Close without a reply (spam / duplicate)', params: complaintIdParamSchema });

  return router;
}
