import type { Request, Response } from 'express';
import { currentUser } from '../../common/middleware/auth';
import { rideIdParamSchema } from '../rides/rides.schemas';
import { submitRatingSchema } from './ratings.schemas';
import type { RatingsService } from './ratings.service';

export class RatingsController {
  constructor(private readonly ratings: RatingsService) {}

  submit = async (req: Request, res: Response): Promise<void> => {
    const { rideId } = rideIdParamSchema.parse(req.params);
    const input = submitRatingSchema.parse(req.body);
    res.status(201).json(await this.ratings.submit(currentUser(req).id, rideId, input));
  };

  mine = async (req: Request, res: Response): Promise<void> => {
    const { rideId } = rideIdParamSchema.parse(req.params);
    res.json({ rating: await this.ratings.mine(currentUser(req).id, rideId) });
  };
}
