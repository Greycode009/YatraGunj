/**
 * Builds the Express app (middlewares + routes). Kept separate from server.ts
 * so tests can create the app without opening a network port.
 *
 * Request flow:
 *   helmet/cors/json -> request logger -> rate limit -> router -> controller
 *   -> service -> repository -> DB ... any thrown error -> errorHandler
 */
import cors from 'cors';
import express, { type Express, Router } from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { createRequireAuth } from './common/middleware/auth';
import { errorHandler, notFoundHandler } from './common/middleware/error-handler';
import { globalRateLimit } from './common/middleware/rate-limit';
import { requestLogger } from './common/middleware/request-logger';
import { docs } from './common/openapi';
import { config } from './config/env';
import type { Container } from './container';
import { createAdminRouter } from './modules/admin/admin.routes';
import { createAuthRouter } from './modules/auth/auth.routes';
import { createDriversRouter } from './modules/drivers/drivers.routes';
import { createLocationRouter } from './modules/location/location.routes';
import { createNotificationsRouter } from './modules/notifications/notifications.routes';
import { createPaymentPagesRouter, createPaymentsRouter } from './modules/payments/payments.routes';
import { createRatingsRouter } from './modules/ratings/ratings.routes';
import { createRidersRouter } from './modules/riders/riders.routes';
import { createSupportRouter } from './modules/support/support.routes';
import { createSafetyRouter, createSharePageRouter } from './modules/safety/safety.routes';
import { createRidesRouter } from './modules/rides/rides.routes';
import { createHealthRouter } from './modules/health/health.routes';
import { createUsersRouter } from './modules/users/users.routes';

export function createApp(container: Container): Express {
  const { controllers, services, infra } = container;
  const app = express();

  app.set('trust proxy', config.trustProxyHops); // correct client IP behind a load balancer
  app.use(requestLogger); // first, so every response (even bad JSON) gets a request id
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigins }));
  app.use(express.json({ limit: '100kb' }));

  app.use(createHealthRouter(infra.db, infra.redis));
  app.use(createSharePageRouter(controllers.safety)); // public live-trip page: /t/<token>
  app.use(createPaymentPagesRouter(controllers.payments)); // /pay/<id> + eSewa/Khalti return pages

  const requireAuth = createRequireAuth(services.tokenService.verifyAccessToken);

  // Every feature router is mounted under /api/v1
  const api = Router();
  api.use(globalRateLimit());
  api.use(createAuthRouter(controllers.auth, requireAuth));
  api.use(createUsersRouter(controllers.users, requireAuth));
  api.use(createDriversRouter(controllers.drivers, requireAuth));
  api.use(createLocationRouter(controllers.location, requireAuth));
  api.use(createRidesRouter(controllers.rides, requireAuth));
  api.use(createRatingsRouter(controllers.ratings, requireAuth));
  api.use(createRidersRouter(controllers.riders, requireAuth));
  api.use(createSafetyRouter(controllers.safety, requireAuth));
  api.use(createNotificationsRouter(controllers.notifications, requireAuth));
  api.use(createSupportRouter(controllers.support, requireAuth));
  api.use(createPaymentsRouter(controllers.payments, requireAuth));
  api.use(createAdminRouter(controllers.adminDrivers, controllers.adminOverview, controllers.adminOps, requireAuth));
  app.use('/api/v1', api);

  if (!config.isProduction) {
    app.use('/docs', swaggerUi.serve, swaggerUi.setup(docs.build(), { swaggerOptions: { persistAuthorization: true } }));
  }

  app.use(notFoundHandler);
  app.use(errorHandler); // must be last
  return app;
}
