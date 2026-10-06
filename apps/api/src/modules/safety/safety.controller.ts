/** SOS + trip sharing for the apps, the admin SOS desk, and the public tracking page. */
import type { Request, Response } from 'express';
import { currentUser } from '../../common/middleware/auth';
import {
  adminSosQuerySchema,
  raiseSosSchema,
  resolveSosSchema,
  sharePageQuerySchema,
  shareRideParamSchema,
  shareTokenParamSchema,
  sosIdParamSchema,
} from './safety.schemas';
import type { SafetyService } from './safety.service';
import { newNonce, renderSharePage, sharePageCsp } from './share-page';

export class SafetyController {
  constructor(private readonly safety: SafetyService) {}

  // ----- apps

  raiseSos = async (req: Request, res: Response): Promise<void> => {
    const input = raiseSosSchema.parse(req.body ?? {});
    res.status(201).json(await this.safety.raiseSos(currentUser(req).id, input));
  };

  shareRide = async (req: Request, res: Response): Promise<void> => {
    const { rideId } = shareRideParamSchema.parse(req.params);
    res.json(await this.safety.createShareLink(currentUser(req).id, rideId));
  };

  // ----- public (no login)

  sharedTrip = async (req: Request, res: Response): Promise<void> => {
    const { token } = shareTokenParamSchema.parse(req.params);
    res.setHeader('Cache-Control', 'no-store');
    res.json(await this.safety.getSharedTrip(token));
  };

  sharePage = (req: Request, res: Response): void => {
    const { token } = shareTokenParamSchema.parse(req.params);
    const { lang } = sharePageQuerySchema.parse(req.query);
    const nonce = newNonce();
    res.setHeader('Content-Security-Policy', sharePageCsp(nonce)); // replaces helmet's default for this page
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer'); // don't leak the secret link to other sites
    res.type('html').send(renderSharePage(token, lang, nonce));
  };

  // ----- admin

  adminList = async (req: Request, res: Response): Promise<void> => {
    const { status } = adminSosQuerySchema.parse(req.query);
    res.json(await this.safety.adminList(status));
  };

  acknowledge = async (req: Request, res: Response): Promise<void> => {
    const { id } = sosIdParamSchema.parse(req.params);
    await this.safety.acknowledge(currentUser(req).id, id);
    res.status(204).end();
  };

  resolve = async (req: Request, res: Response): Promise<void> => {
    const { id } = sosIdParamSchema.parse(req.params);
    const { note } = resolveSosSchema.parse(req.body);
    await this.safety.resolve(currentUser(req).id, id, note);
    res.status(204).end();
  };
}
