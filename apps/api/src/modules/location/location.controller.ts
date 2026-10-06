import type { Request, Response } from 'express';
import { currentUser } from '../../common/middleware/auth';
import { goOnlineSchema, locationPingSchema, nearbyQuerySchema } from './location.schemas';
import type { LocationService } from './location.service';

export class LocationController {
  constructor(private readonly location: LocationService) {}

  goOnline = async (req: Request, res: Response): Promise<void> => {
    const point = goOnlineSchema.parse(req.body);
    res.json(await this.location.goOnline(currentUser(req).id, point));
  };

  goOffline = async (req: Request, res: Response): Promise<void> => {
    res.json(await this.location.goOffline(currentUser(req).id));
  };

  status = async (req: Request, res: Response): Promise<void> => {
    res.json(await this.location.getStatus(currentUser(req).id));
  };

  ping = async (req: Request, res: Response): Promise<void> => {
    const { points } = locationPingSchema.parse(req.body);
    res.json(await this.location.ingest(currentUser(req).id, points));
  };

  nearby = async (req: Request, res: Response): Promise<void> => {
    const q = nearbyQuerySchema.parse(req.query);
    const [drivers, onlineTotal] = await Promise.all([
      this.location.findNearby(q.lat, q.lng, q.radiusMeters, q.limit),
      this.location.countOnline(),
    ]);
    res.json({ onlineTotal, drivers });
  };
}
