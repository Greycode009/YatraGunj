/**
 * Admin endpoints for driver onboarding. The admin module holds no business
 * logic of its own — it's the admin "door" into other modules' services.
 */
import type { Request, Response } from 'express';
import { currentUser } from '../../common/middleware/auth';
import type { DriverVerificationService } from '../drivers/driver-verification.service';
import {
  adminListDriversQuerySchema,
  documentTypeParamSchema,
  reasonSchema,
  reviewDocumentSchema,
  userIdParamSchema,
} from '../drivers/drivers.schemas';

export class AdminDriversController {
  constructor(private readonly verification: DriverVerificationService) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const query = adminListDriversQuerySchema.parse(req.query);
    res.json(await this.verification.list(query));
  };

  detail = async (req: Request, res: Response): Promise<void> => {
    const { userId } = userIdParamSchema.parse(req.params);
    res.json(await this.verification.getDetail(userId));
  };

  reviewDocument = async (req: Request, res: Response): Promise<void> => {
    const { userId } = userIdParamSchema.parse(req.params);
    const { type } = documentTypeParamSchema.parse(req.params);
    const review = reviewDocumentSchema.parse(req.body);
    res.json(await this.verification.reviewDocument(currentUser(req).id, userId, type, review));
  };

  approve = async (req: Request, res: Response): Promise<void> => {
    const { userId } = userIdParamSchema.parse(req.params);
    res.json(await this.verification.approve(currentUser(req).id, userId));
  };

  reject = async (req: Request, res: Response): Promise<void> => {
    const { userId } = userIdParamSchema.parse(req.params);
    const { reason } = reasonSchema.parse(req.body);
    res.json(await this.verification.reject(currentUser(req).id, userId, reason));
  };

  suspend = async (req: Request, res: Response): Promise<void> => {
    const { userId } = userIdParamSchema.parse(req.params);
    const { reason } = reasonSchema.parse(req.body);
    res.json(await this.verification.suspend(currentUser(req).id, userId, reason));
  };

  reinstate = async (req: Request, res: Response): Promise<void> => {
    const { userId } = userIdParamSchema.parse(req.params);
    res.json(await this.verification.reinstate(currentUser(req).id, userId));
  };
}
