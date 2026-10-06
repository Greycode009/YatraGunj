import { type RequestHandler, Router } from 'express';
import { z } from 'zod';
import { requireRole } from '../../common/middleware/auth';
import { idempotent } from '../../common/middleware/idempotency';
import { docs } from '../../common/openapi';
import type { RidesController } from './rides.controller';
import {
  acceptBidSchema,
  activeQuerySchema,
  bidViewSchema,
  cancelSchema,
  earningsQuerySchema,
  earningsSummarySchema,
  estimateResponseSchema,
  estimateSchema,
  placeBidSchema,
  historyQuerySchema,
  requestRideSchema,
  rideHistoryItemSchema,
  rideIdParamSchema,
  rideRequestForDriverSchema,
  rideViewSchema,
  startTripSchema,
} from './rides.schemas';

export function createRidesRouter(c: RidesController, requireAuth: RequestHandler): Router {
  const router = Router();
  const rider = [requireAuth, requireRole('RIDER')];
  const driver = [requireAuth, requireRole('DRIVER')];
  const id = rideIdParamSchema;
  const A = '/api/v1';

  // ---------- rider ----------
  router.post('/rides/estimate', ...rider, c.estimate);
  docs.add({ method: 'post', path: `${A}/rides/estimate`, tag: 'rides (rider)', summary: 'Fare suggestion + allowed offer range (paisa)', body: estimateSchema, response: estimateResponseSchema });

  // Idempotent: a retried request on a bad network never creates a second ride.
  router.post('/rides', ...rider, idempotent(), c.request);
  docs.add({ method: 'post', path: `${A}/rides`, tag: 'rides (rider)', summary: 'Request a ride with your offered fare (needs Idempotency-Key header)', body: requestRideSchema, response: rideViewSchema, successStatus: 201, headers: z.object({ 'idempotency-key': z.string() }) });

  router.get('/rides/:rideId/offers', ...rider, c.offers);
  docs.add({ method: 'get', path: `${A}/rides/:rideId/offers`, tag: 'rides (rider)', summary: 'Open offers from drivers (cheapest first)', params: id, response: z.array(bidViewSchema) });

  router.post('/rides/:rideId/offers/accept', ...rider, c.acceptOffer);
  docs.add({ method: 'post', path: `${A}/rides/:rideId/offers/accept`, tag: 'rides (rider)', summary: 'Accept one offer -> that driver is assigned', params: id, body: acceptBidSchema, response: rideViewSchema });

  // ---------- rider or driver ----------
  router.get('/rides/active', requireAuth, c.active);
  docs.add({ method: 'get', path: `${A}/rides/active`, tag: 'rides', summary: 'My current ride (as=rider|driver), or null', query: activeQuerySchema, response: z.object({ ride: rideViewSchema.nullable() }) });

  // (before /rides/:rideId so "history" is not read as a ride id)
  router.get('/rides/active/all', requireAuth, c.activeAll);
  docs.add({ method: 'get', path: `${A}/rides/active/all`, tag: 'rides', summary: 'All my live rides (a rider with shared passengers has several)', query: activeQuerySchema, response: z.object({ rides: z.array(rideViewSchema) }) });

  router.get('/rides/history', requireAuth, c.history);
  docs.add({ method: 'get', path: `${A}/rides/history`, tag: 'rides', summary: 'My finished rides, newest first (as=rider|driver, cursor paging)', query: historyQuerySchema, response: z.object({ items: z.array(rideHistoryItemSchema), nextCursor: z.string().nullable() }) });

  router.get('/rides/:rideId', requireAuth, c.get);
  docs.add({ method: 'get', path: `${A}/rides/:rideId`, tag: 'rides', summary: 'One ride (only its rider or assigned driver)', params: id, response: rideViewSchema });

  router.post('/rides/:rideId/cancel', requireAuth, c.cancel);
  docs.add({ method: 'post', path: `${A}/rides/:rideId/cancel`, tag: 'rides', summary: 'Cancel with a reason code (late cancels count; 3 in a day = 30 min break)', params: id, body: cancelSchema, response: rideViewSchema });

  // ---------- driver ----------
  router.get('/drivers/me/ride-requests', ...driver, c.requestsForMe);
  docs.add({ method: 'get', path: `${A}/drivers/me/ride-requests`, tag: 'rides (driver)', summary: 'Requests currently offered to me', response: z.array(rideRequestForDriverSchema) });

  router.get('/drivers/me/stats/today', ...driver, c.todayStats);
  docs.add({ method: 'get', path: `${A}/drivers/me/stats/today`, tag: 'rides (driver)', summary: "Today's completed rides and earnings (Nepal time)", response: z.object({ rides: z.number(), earnings: z.number() }) });

  router.get('/drivers/me/earnings', ...driver, c.earnings);
  docs.add({ method: 'get', path: `${A}/drivers/me/earnings`, tag: 'rides (driver)', summary: 'Earnings per day for the last N days (Nepal dates, paisa)', query: earningsQuerySchema, response: earningsSummarySchema });

  router.post('/rides/:rideId/offers', ...driver, c.placeOffer);
  docs.add({ method: 'post', path: `${A}/rides/:rideId/offers`, tag: 'rides (driver)', summary: "Accept the rider's price or counter-offer (paisa)", params: id, body: placeBidSchema, response: bidViewSchema, successStatus: 201 });

  router.post('/rides/:rideId/decline', ...driver, c.decline);
  docs.add({ method: 'post', path: `${A}/rides/:rideId/decline`, tag: 'rides (driver)', summary: 'Hide this request', params: id });

  router.post('/rides/:rideId/arrived', ...driver, c.arrived);
  docs.add({ method: 'post', path: `${A}/rides/:rideId/arrived`, tag: 'rides (driver)', summary: 'I am at the pickup', params: id, response: rideViewSchema });

  router.post('/rides/:rideId/start', ...driver, c.start);
  docs.add({ method: 'post', path: `${A}/rides/:rideId/start`, tag: 'rides (driver)', summary: "Start the trip with the rider's 4-digit code", params: id, body: startTripSchema, response: rideViewSchema });

  router.post('/rides/:rideId/complete', ...driver, c.complete);
  docs.add({ method: 'post', path: `${A}/rides/:rideId/complete`, tag: 'rides (driver)', summary: 'End the trip (rider pays cash)', params: id, response: rideViewSchema });

  return router;
}
