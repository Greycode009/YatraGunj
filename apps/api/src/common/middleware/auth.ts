/**
 * Auth middlewares:
 *
 *   router.get('/me', requireAuth, controller.me)
 *   router.post('/drivers/:id/approve', requireAuth, requireRole('ADMIN'), controller.approve)
 *
 * In controllers, `currentUser(req)` returns the logged-in user (typed, never undefined).
 */
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ErrorCode, type Role } from '@autoride/types';
import { ForbiddenError, UnauthorizedError } from '../errors';
import type { AuthUser } from '../types';

export type VerifyAccessToken = (token: string) => Promise<AuthUser>;

export function createRequireAuth(verifyAccessToken: VerifyAccessToken): RequestHandler {
  return async (req: Request, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization ?? '';
    const [scheme, token] = header.split(' ');
    if (scheme?.toLowerCase() !== 'bearer' || !token) {
      throw new UnauthorizedError(ErrorCode.UNAUTHORIZED, 'Missing bearer token');
    }
    req.user = await verifyAccessToken(token);
    next();
  };
}

/** Allow the request if the user has at least one of these roles. Use after requireAuth. */
export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    const user = req.user;
    if (!user || !roles.some((role) => user.roles.includes(role))) {
      throw new ForbiddenError();
    }
    next();
  };
}

export function currentUser(req: Request): AuthUser {
  if (!req.user) {
    // Programming error: route is missing requireAuth.
    throw new UnauthorizedError();
  }
  return req.user;
}
