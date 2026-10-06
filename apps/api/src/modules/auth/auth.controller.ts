import type { Request, Response } from 'express';
import { currentUser } from '../../common/middleware/auth';
import { refreshTokenSchema, requestOtpSchema, verifyOtpSchema } from './auth.schemas';
import type { AuthService } from './auth.service';

export class AuthController {
  constructor(private readonly auth: AuthService) {}

  requestOtp = async (req: Request, res: Response): Promise<void> => {
    const { phone } = requestOtpSchema.parse(req.body);
    res.json(await this.auth.requestOtp(phone));
  };

  verifyOtp = async (req: Request, res: Response): Promise<void> => {
    const input = verifyOtpSchema.parse(req.body);
    res.json(await this.auth.verifyOtp(input));
  };

  refresh = async (req: Request, res: Response): Promise<void> => {
    const { refreshToken } = refreshTokenSchema.parse(req.body);
    res.json(await this.auth.refresh(refreshToken));
  };

  logout = async (req: Request, res: Response): Promise<void> => {
    await this.auth.logout(currentUser(req).sessionId);
    res.status(204).end();
  };

  logoutAll = async (req: Request, res: Response): Promise<void> => {
    await this.auth.logoutAll(currentUser(req).id);
    res.status(204).end();
  };
}
