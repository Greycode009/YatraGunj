import type { AuthUser as PublicUser, Language, Role, UserStatus } from '@autoride/types';

/** A user row as the users module exposes it to other modules. */
export interface UserRecord {
  id: string;
  phone: string;
  name: string | null;
  roles: Role[];
  status: UserStatus;
  blockedReason: string | null;
  language: Language;
  createdAt: Date;
  updatedAt: Date;
}

/** What we send to apps (no internal fields). */
export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    phone: user.phone,
    name: user.name,
    roles: user.roles,
    status: user.status,
    language: user.language,
  };
}
