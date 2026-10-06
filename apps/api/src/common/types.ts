import type { Role } from '@autoride/types';

/** The logged-in user, attached to `req.user` by the requireAuth middleware. */
export interface AuthUser {
  id: string;
  roles: Role[];
  sessionId: string;
}

// Tell TypeScript that Express requests may carry `req.user`.
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}
