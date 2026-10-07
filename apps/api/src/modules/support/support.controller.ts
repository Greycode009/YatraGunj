/** Support tickets: thin controller (validate -> service -> JSON). */
import type { Request, Response } from 'express';
import { currentUser } from '../../common/middleware/auth';
import type { Viewer } from '../rides/rides.service';
import { adminComplaintsQuerySchema, adminReplySchema, complaintIdParamSchema, createComplaintSchema } from './support.schemas';
import type { SupportService } from './support.service';

export class SupportController {
  constructor(private readonly support: SupportService) {}

  /** `?as=driver` = reporting as the rider; default = as the passenger. */
  create = async (req: Request, res: Response): Promise<void> => {
    const viewer: Viewer = { userId: currentUser(req).id, role: req.query.as === 'driver' ? 'DRIVER' : 'RIDER' };
    res.status(201).json(await this.support.create(viewer, createComplaintSchema.parse(req.body)));
  };

  listMine = async (req: Request, res: Response): Promise<void> => {
    res.json({ items: await this.support.listMine(currentUser(req).id) });
  };

  // ---- admin

  adminList = async (req: Request, res: Response): Promise<void> => {
    const q = adminComplaintsQuerySchema.parse(req.query);
    res.json(await this.support.adminList(q.status, q.limit));
  };

  reply = async (req: Request, res: Response): Promise<void> => {
    const { id } = complaintIdParamSchema.parse(req.params);
    res.json(await this.support.reply(currentUser(req).id, id, adminReplySchema.parse(req.body)));
  };

  dismiss = async (req: Request, res: Response): Promise<void> => {
    const { id } = complaintIdParamSchema.parse(req.params);
    res.json(await this.support.dismiss(currentUser(req).id, id));
  };
}
