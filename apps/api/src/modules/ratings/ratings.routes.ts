import { type RequestHandler, Router } from 'express';
import { z } from 'zod';
import { docs } from '../../common/openapi';
import { rideIdParamSchema } from '../rides/rides.schemas';
import type { RatingsController } from './ratings.controller';
import { ratingViewSchema, submitRatingSchema } from './ratings.schemas';

export function createRatingsRouter(c: RatingsController, requireAuth: RequestHandler): Router {
  const router = Router();
  const A = '/api/v1';

  router.post('/rides/:rideId/rating', requireAuth, c.submit);
  docs.add({ method: 'post', path: `${A}/rides/:rideId/rating`, tag: 'ratings', summary: 'Rate the other person after a finished trip (once)', params: rideIdParamSchema, body: submitRatingSchema, response: ratingViewSchema, successStatus: 201 });

  router.get('/rides/:rideId/rating', requireAuth, c.mine);
  docs.add({ method: 'get', path: `${A}/rides/:rideId/rating`, tag: 'ratings', summary: 'The rating I gave for this trip, or null', params: rideIdParamSchema, response: z.object({ rating: ratingViewSchema.nullable() }) });

  return router;
}
