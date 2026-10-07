/** Passenger-only settings. (Passengers are "RIDER" in the code.) */
import type { Request, Response } from 'express';
import { currentUser } from '../../common/middleware/auth';
import { emergencyContactSchema, savedPlaceKindParamSchema, savedPlaceSchema } from './riders.schemas';
import type { RidersService } from './riders.service';

export class RidersController {
  constructor(private readonly riders: RidersService) {}

  getEmergencyContact = async (req: Request, res: Response): Promise<void> => {
    res.json({ contact: await this.riders.getEmergencyContact(currentUser(req).id) });
  };

  setEmergencyContact = async (req: Request, res: Response): Promise<void> => {
    const contact = emergencyContactSchema.parse(req.body);
    res.json({ contact: await this.riders.setEmergencyContact(currentUser(req).id, contact) });
  };

  removeEmergencyContact = async (req: Request, res: Response): Promise<void> => {
    res.json({ contact: await this.riders.setEmergencyContact(currentUser(req).id, null) });
  };

  // ----- saved places

  getPlaces = async (req: Request, res: Response): Promise<void> => {
    res.json(await this.riders.getPlaces(currentUser(req).id));
  };

  setPlace = async (req: Request, res: Response): Promise<void> => {
    const { kind } = savedPlaceKindParamSchema.parse(req.params);
    const body = savedPlaceSchema.parse(req.body);
    res.json(await this.riders.setPlace(currentUser(req).id, kind, { lat: body.lat, lng: body.lng, landmark: body.landmark ?? null }));
  };

  removePlace = async (req: Request, res: Response): Promise<void> => {
    const { kind } = savedPlaceKindParamSchema.parse(req.params);
    await this.riders.removePlace(currentUser(req).id, kind);
    res.status(204).end();
  };
}
