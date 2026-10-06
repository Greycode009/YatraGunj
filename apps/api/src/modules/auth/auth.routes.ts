import { type RequestHandler, Router } from 'express';
import { rateLimit } from '../../common/middleware/rate-limit';
import { docs } from '../../common/openapi';
import type { AuthController } from './auth.controller';
import {
  authTokensSchema,
  refreshTokenSchema,
  requestOtpResponseSchema,
  requestOtpSchema,
  verifyOtpResponseSchema,
  verifyOtpSchema,
} from './auth.schemas';

/*
 * Per-IP limits are generous on purpose: Nepali mobile carriers put many users
 * behind ONE shared IP (CGNAT). The real anti-abuse limits are per phone number
 * inside OtpService.
 */
export function createAuthRouter(controller: AuthController, requireAuth: RequestHandler): Router {
  const router = Router();

  router.post('/auth/otp/request', rateLimit({ name: 'otp-request', max: 30 }), controller.requestOtp);
  docs.add({
    method: 'post', path: '/api/v1/auth/otp/request', tag: 'auth', auth: false,
    summary: 'Send a login code by SMS', body: requestOtpSchema, response: requestOtpResponseSchema,
  });

  router.post('/auth/otp/verify', rateLimit({ name: 'otp-verify', max: 30 }), controller.verifyOtp);
  docs.add({
    method: 'post', path: '/api/v1/auth/otp/verify', tag: 'auth', auth: false,
    summary: 'Log in with the SMS code (creates the account on first login)',
    body: verifyOtpSchema, response: verifyOtpResponseSchema,
  });

  router.post('/auth/refresh', rateLimit({ name: 'refresh', max: 20 }), controller.refresh);
  docs.add({
    method: 'post', path: '/api/v1/auth/refresh', tag: 'auth', auth: false,
    summary: 'Get new tokens (the old refresh token stops working)', body: refreshTokenSchema, response: authTokensSchema,
  });

  router.post('/auth/logout', requireAuth, controller.logout);
  docs.add({ method: 'post', path: '/api/v1/auth/logout', tag: 'auth', summary: 'Log out this device' });

  router.post('/auth/logout-all', requireAuth, controller.logoutAll);
  docs.add({ method: 'post', path: '/api/v1/auth/logout-all', tag: 'auth', summary: 'Log out all devices' });

  return router;
}
