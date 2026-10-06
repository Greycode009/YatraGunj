import { type RequestHandler, Router } from 'express';
import { docs } from '../../common/openapi';
import type { NotificationsController } from './notifications.controller';
import { registerDeviceSchema, unregisterDeviceSchema } from './notifications.schemas';

export function createNotificationsRouter(c: NotificationsController, requireAuth: RequestHandler): Router {
  const router = Router();

  router.post('/users/me/devices', requireAuth, c.register);
  docs.add({ method: 'post', path: '/api/v1/users/me/devices', tag: 'notifications', summary: 'Register this phone for push notifications (Expo token)', body: registerDeviceSchema });

  router.post('/users/me/devices/unregister', requireAuth, c.unregister);
  docs.add({ method: 'post', path: '/api/v1/users/me/devices/unregister', tag: 'notifications', summary: 'Stop push notifications on this phone (call on logout)', body: unregisterDeviceSchema });

  return router;
}
