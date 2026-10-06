import { type RequestHandler, Router } from 'express';
import { requireRole } from '../../common/middleware/auth';
import { docs } from '../../common/openapi';
import { upsertVehicleSchema } from '../vehicles/vehicles.schemas';
import type { DriversController } from './drivers.controller';
import {
  confirmDocumentSchema,
  documentUploadUrlSchema,
  driverMeResponseSchema,
  updateDriverMeSchema,
  uploadUrlResponseSchema,
} from './drivers.schemas';

export function createDriversRouter(controller: DriversController, requireAuth: RequestHandler): Router {
  const router = Router();
  const driverOnly = [requireAuth, requireRole('DRIVER')];
  const tag = 'drivers (driver app)';

  router.get('/drivers/me', ...driverOnly, controller.getMe);
  docs.add({ method: 'get', path: '/api/v1/drivers/me', tag, summary: 'My driver profile, vehicle, documents and checklist', response: driverMeResponseSchema });

  router.patch('/drivers/me', ...driverOnly, controller.updateMe);
  docs.add({ method: 'patch', path: '/api/v1/drivers/me', tag, summary: 'Update name / license no. / citizenship no.', body: updateDriverMeSchema, response: driverMeResponseSchema });

  router.put('/drivers/me/vehicle', ...driverOnly, controller.upsertVehicle);
  docs.add({ method: 'put', path: '/api/v1/drivers/me/vehicle', tag, summary: 'Add or update my auto', body: upsertVehicleSchema, response: driverMeResponseSchema });

  router.post('/drivers/me/documents/upload-url', ...driverOnly, controller.createUploadUrl);
  docs.add({
    method: 'post', path: '/api/v1/drivers/me/documents/upload-url', tag,
    summary: 'Step 1: get a URL, then PUT the file there with the returned headers',
    body: documentUploadUrlSchema, response: uploadUrlResponseSchema,
  });

  router.post('/drivers/me/documents', ...driverOnly, controller.confirmDocument);
  docs.add({
    method: 'post', path: '/api/v1/drivers/me/documents', tag,
    summary: 'Step 2: confirm the uploaded file', body: confirmDocumentSchema, response: driverMeResponseSchema,
  });

  router.post('/drivers/me/submit', ...driverOnly, controller.submit);
  docs.add({ method: 'post', path: '/api/v1/drivers/me/submit', tag, summary: 'Submit for admin review', response: driverMeResponseSchema });

  return router;
}
