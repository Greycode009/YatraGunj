import express, { type RequestHandler, Router } from 'express';
import { z } from 'zod';
import { requireRole } from '../../common/middleware/auth';
import { docs } from '../../common/openapi';
import type { PaymentsController } from './payments.controller';
import {
  adminWalletSchema,
  paymentIdParamSchema,
  payWithSchema,
  rideIdParamSchema,
  setMethodSchema,
  startPaymentResponseSchema,
  userIdParamSchema,
  walletQuerySchema,
} from './payments.schemas';

/** App endpoints, under /api/v1. */
export function createPaymentsRouter(c: PaymentsController, requireAuth: RequestHandler): Router {
  const router = Router();
  const A = '/api/v1';
  const passenger = [requireAuth, requireRole('RIDER')];
  const rider = [requireAuth, requireRole('DRIVER')];

  router.put('/rides/:rideId/payment-method', ...passenger, c.setMethod);
  docs.add({ method: 'put', path: `${A}/rides/:rideId/payment-method`, tag: 'payments', summary: 'Passenger: pay with Cash / eSewa / Khalti (during the ride)', params: rideIdParamSchema, body: setMethodSchema });

  router.post('/rides/:rideId/pay', ...passenger, c.payRide);
  docs.add({ method: 'post', path: `${A}/rides/:rideId/pay`, tag: 'payments', summary: 'Passenger: start an online payment, then open checkoutUrl in a browser', params: rideIdParamSchema, body: payWithSchema, response: startPaymentResponseSchema, successStatus: 201 });

  router.post('/rides/:rideId/cash-received', ...rider, c.cashReceived);
  docs.add({ method: 'post', path: `${A}/rides/:rideId/cash-received`, tag: 'payments', summary: 'Rider: the passenger paid cash instead of online', params: rideIdParamSchema });

  router.get('/payments/:paymentId', requireAuth, c.status);
  docs.add({ method: 'get', path: `${A}/payments/:paymentId`, tag: 'payments', summary: 'Status of my payment', params: paymentIdParamSchema });

  router.get('/drivers/me/wallet', ...rider, c.myWallet);
  docs.add({ method: 'get', path: `${A}/drivers/me/wallet`, tag: 'payments', summary: 'Rider wallet: balance with AutoRide + history', query: walletQuerySchema });

  router.post('/drivers/me/wallet/pay-dues', ...rider, c.payDues);
  docs.add({ method: 'post', path: `${A}/drivers/me/wallet/pay-dues`, tag: 'payments', summary: 'Rider: pay what you owe online', body: payWithSchema, response: startPaymentResponseSchema, successStatus: 201 });

  router.post('/admin/users/:userId/wallet', requireAuth, requireRole('ADMIN'), c.adminWalletEntry);
  docs.add({ method: 'post', path: `${A}/admin/users/:userId/wallet`, tag: 'admin: people', summary: 'Record cash from a rider, a payout, or a correction', params: userIdParamSchema, body: adminWalletSchema, response: z.object({ balance: z.number() }) });

  return router;
}

/** Browser pages around the gateways (outside /api/v1, no login). */
export function createPaymentPagesRouter(c: PaymentsController): Router {
  const router = Router();
  router.get('/pay/:paymentId', c.checkoutPage);
  router.get('/pay/:paymentId/mock', c.mockPage);
  router.post('/pay/:paymentId/mock', express.urlencoded({ extended: false, limit: '2kb' }), c.mockSubmit);
  router.get('/payments/esewa/return', c.esewaReturn);
  router.get('/payments/esewa/fail', c.esewaFail);
  router.get('/payments/khalti/return', c.khaltiReturn);
  return router;
}
