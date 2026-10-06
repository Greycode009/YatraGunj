import { type RequestHandler, Router } from 'express';
import { requireRole } from '../../common/middleware/auth';
import { docs } from '../../common/openapi';
import type { RidersController } from './riders.controller';
import { emergencyContactResponseSchema, emergencyContactSchema } from './riders.schemas';

export function createRidersRouter(c: RidersController, requireAuth: RequestHandler): Router {
  const router = Router();
  const passenger = [requireAuth, requireRole('RIDER')];
  const path = '/riders/me/emergency-contact';
  const tag = 'passenger';

  router.get(path, ...passenger, c.getEmergencyContact);
  docs.add({ method: 'get', path: `/api/v1${path}`, tag, summary: 'My emergency contact (or null)', response: emergencyContactResponseSchema });

  router.put(path, ...passenger, c.setEmergencyContact);
  docs.add({ method: 'put', path: `/api/v1${path}`, tag, summary: 'Set my emergency contact (gets an SMS if I press SOS)', body: emergencyContactSchema, response: emergencyContactResponseSchema });

  router.delete(path, ...passenger, c.removeEmergencyContact);
  docs.add({ method: 'delete', path: `/api/v1${path}`, tag, summary: 'Remove my emergency contact', response: emergencyContactResponseSchema });

  return router;
}
