/** Passenger-only settings. (Passengers are "RIDER" in the code.) */
import type { Request, Response } from 'express';
import { currentUser } from '../../common/middleware/auth';
import { emergencyContactSchema } from './riders.schemas';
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
}
