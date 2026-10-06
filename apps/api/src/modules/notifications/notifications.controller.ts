import type { Request, Response } from 'express';
import { ErrorCode } from '@autoride/types';
import { currentUser } from '../../common/middleware/auth';
import { ForbiddenError } from '../../common/errors';
import { registerDeviceSchema, unregisterDeviceSchema } from './notifications.schemas';
import type { NotificationsService } from './notifications.service';

export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  /** The app calls this after login (and whenever Expo gives it a new token). */
  register = async (req: Request, res: Response): Promise<void> => {
    const input = registerDeviceSchema.parse(req.body);
    const user = currentUser(req);
    // You can only register an app you're allowed to use.
    if (!user.roles.includes(input.app)) throw new ForbiddenError(ErrorCode.FORBIDDEN, `Not a ${input.app} account`);
    await this.notifications.registerDevice(user.id, input);
    res.status(204).end();
  };

  /** The app calls this on logout so the phone stops getting this person's notifications. */
  unregister = async (req: Request, res: Response): Promise<void> => {
    const { token } = unregisterDeviceSchema.parse(req.body);
    await this.notifications.unregisterDevice(currentUser(req).id, token);
    res.status(204).end();
  };
}
