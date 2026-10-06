/** All database access for `device_tokens` (one row per phone app install). */
import type { DevicePlatform, PrismaClient, Role } from '@prisma/client';

export class NotificationsRepository {
  constructor(private readonly db: PrismaClient) {}

  /** A token belongs to one install; if someone else logs in on that phone, it moves to them. */
  async upsert(userId: string, token: string, platform: DevicePlatform, appRole: Role): Promise<void> {
    await this.db.deviceToken.upsert({
      where: { token },
      create: { userId, token, platform, appRole },
      update: { userId, platform, appRole, lastSeenAt: new Date() },
    });
  }

  async remove(userId: string, token: string): Promise<void> {
    await this.db.deviceToken.deleteMany({ where: { userId, token } });
  }

  async removeTokens(tokens: string[]): Promise<void> {
    if (tokens.length > 0) await this.db.deviceToken.deleteMany({ where: { token: { in: tokens } } });
  }

  async removeAllForUser(userId: string): Promise<void> {
    await this.db.deviceToken.deleteMany({ where: { userId } });
  }

  /** Tokens of these people's installs of one app (passenger app = RIDER, rider app = DRIVER). */
  findTokens(userIds: string[], appRole: Role): Promise<Array<{ userId: string; token: string }>> {
    if (userIds.length === 0) return Promise.resolve([]);
    return this.db.deviceToken.findMany({ where: { userId: { in: userIds }, appRole }, select: { userId: true, token: true } });
  }
}
