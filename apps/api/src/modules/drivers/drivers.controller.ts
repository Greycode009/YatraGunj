/** Driver-app endpoints (/drivers/me/...). Every route requires the DRIVER role. */
import type { Request, Response } from 'express';
import { currentUser } from '../../common/middleware/auth';
import { upsertVehicleSchema } from '../vehicles/vehicles.schemas';
import { confirmDocumentSchema, documentUploadUrlSchema, updateDriverMeSchema } from './drivers.schemas';
import type { DriversService } from './drivers.service';

export class DriversController {
  constructor(private readonly drivers: DriversService) {}

  getMe = async (req: Request, res: Response): Promise<void> => {
    res.json(await this.drivers.getMe(currentUser(req).id));
  };

  updateMe = async (req: Request, res: Response): Promise<void> => {
    const input = updateDriverMeSchema.parse(req.body);
    res.json(await this.drivers.updateMe(currentUser(req).id, input));
  };

  upsertVehicle = async (req: Request, res: Response): Promise<void> => {
    const input = upsertVehicleSchema.parse(req.body);
    res.json(await this.drivers.upsertVehicle(currentUser(req).id, input));
  };

  createUploadUrl = async (req: Request, res: Response): Promise<void> => {
    const input = documentUploadUrlSchema.parse(req.body);
    res.json(await this.drivers.createDocumentUploadUrl(currentUser(req).id, input));
  };

  confirmDocument = async (req: Request, res: Response): Promise<void> => {
    const input = confirmDocumentSchema.parse(req.body);
    res.json(await this.drivers.confirmDocument(currentUser(req).id, input));
  };

  submit = async (req: Request, res: Response): Promise<void> => {
    res.json(await this.drivers.submitForReview(currentUser(req).id));
  };
}
