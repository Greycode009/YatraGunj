import { type RequestHandler, Router } from 'express';
import { docs } from '../../common/openapi';
import type { UsersController } from './users.controller';
import { updateMeSchema, userResponseSchema } from './users.schemas';

export function createUsersRouter(controller: UsersController, requireAuth: RequestHandler): Router {
  const router = Router();

  router.get('/users/me', requireAuth, controller.me);
  docs.add({ method: 'get', path: '/api/v1/users/me', tag: 'users', summary: 'My account', response: userResponseSchema });

  router.patch('/users/me', requireAuth, controller.updateMe);
  docs.add({
    method: 'patch',
    path: '/api/v1/users/me',
    tag: 'users',
    summary: 'Update my name / language',
    body: updateMeSchema,
    response: userResponseSchema,
  });

  return router;
}
