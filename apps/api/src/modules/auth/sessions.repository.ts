/**
 * All database access for the `sessions` table.
 * One session = one logged-in device. It stores a HASH of the refresh token.
 */
import type { PrismaClient, Role, Session } from '@prisma/client';

export class SessionsRepository {
  constructor(private readonly db: PrismaClient) {}

  create(data: {
    id: string;
    userId: string;
    role: Role;
    refreshTokenHash: string;
    deviceName: string | null;
    expiresAt: Date;
  }): Promise<Session> {
    return this.db.session.create({ data });
  }

  findById(id: string): Promise<Session | null> {
    return this.db.session.findUnique({ where: { id } });
  }

  /**
   * Replace the refresh token hash, but ONLY if the old hash is still current.
   * If two requests try to use the same refresh token, only one wins (returns true).
   */
  async rotate(id: string, oldHash: string, newHash: string, expiresAt: Date): Promise<boolean> {
    const { count } = await this.db.session.updateMany({
      where: { id, refreshTokenHash: oldHash, revokedAt: null },
      data: { refreshTokenHash: newHash, expiresAt, lastUsedAt: new Date() },
    });
    return count === 1;
  }

  async revoke(id: string): Promise<void> {
    await this.db.session.updateMany({ where: { id, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  /** Revokes every active session of a user; returns their ids. */
  async revokeAllForUser(userId: string): Promise<string[]> {
    const active = await this.db.session.findMany({ where: { userId, revokedAt: null }, select: { id: true } });
    await this.db.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
    return active.map((s) => s.id);
  }
}
