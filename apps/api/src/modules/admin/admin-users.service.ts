/**
 * People in the admin panel: search, one person's full picture, block / unblock.
 * Pulls data from the users, riders (passenger), drivers (rider), rides and
 * ratings modules through their services.
 */
import type { UserRecord } from '../users/users.types';
import {
  type AdminUserDetail,
  type AdminUserListItem,
  ErrorCode,
  type Paginated,
} from '@autoride/types';
import { AppError, ForbiddenError } from '../../common/errors';
import type { EventBus } from '../../infrastructure/event-bus';
import { logger } from '../../infrastructure/logger';
import type { TokenService } from '../auth/token.service';
import type { DriversService } from '../drivers/drivers.service';
import type { WalletService } from '../payments/wallet.service';
import type { RatingsService } from '../ratings/ratings.service';
import type { RidersService } from '../riders/riders.service';
import type { RidesService } from '../rides/rides.service';
import type { UsersService } from '../users/users.service';

const round1 = (n: number) => Math.round(n * 10) / 10;

export class AdminUsersService {
  constructor(
    private readonly users: UsersService,
    private readonly riders: RidersService,
    private readonly drivers: DriversService,
    private readonly rides: RidesService,
    private readonly ratings: RatingsService,
    private readonly tokens: TokenService,
    private readonly events: EventBus,
    private readonly wallet: WalletService,
  ) {}

  async list(
    filter: Parameters<UsersService['search']>[0],
    limit: number,
    cursor?: string,
  ): Promise<Paginated<AdminUserListItem>> {
    const page = await this.users.search(filter, limit, cursor);
    return { items: await this.toListItems(page.items), nextCursor: page.nextCursor };
  }

  async detail(userId: string): Promise<AdminUserDetail> {
    const user = await this.users.getById(userId);
    const [[item], asPassenger, asRider, recent, ratingsReceived, wallet] = await Promise.all([
      this.toListItems([user]),
      this.rides.cancelStatus(userId, 'RIDER'),
      this.rides.cancelStatus(userId, 'DRIVER'),
      this.rides.adminList({ userId }, 15),
      this.ratings.receivedBy(userId, 20),
      user.roles.includes('DRIVER') ? this.wallet.view(userId, 20) : Promise.resolve(null),
    ]);
    return {
      ...item!,
      blockedReason: user.blockedReason,
      language: user.language,
      cancels: { asPassenger, asRider },
      recentRides: recent.items,
      ratingsReceived,
      wallet,
    };
  }

  /** Blocked people can't log in or use the apps; an online rider goes offline at once. */
  async block(adminId: string, userId: string, reason: string): Promise<AdminUserDetail> {
    if (adminId === userId) throw new AppError(ErrorCode.FORBIDDEN, 'You cannot block yourself', 400);
    const user = await this.users.getById(userId);
    if (user.roles.includes('ADMIN')) throw new ForbiddenError(ErrorCode.FORBIDDEN, 'Admins cannot be blocked here');

    await this.users.setStatus(userId, 'BLOCKED', reason);
    await this.tokens.setUserBlocked(userId, true);
    await this.events.publish('users.blocked', { userId, adminId, reason });
    logger.info({ adminId, userId, reason }, 'admin blocked user');
    return this.detail(userId);
  }

  async unblock(adminId: string, userId: string): Promise<AdminUserDetail> {
    await this.users.getById(userId);
    await this.users.setStatus(userId, 'ACTIVE', null);
    await this.tokens.setUserBlocked(userId, false);
    await this.events.publish('users.unblocked', { userId, adminId });
    logger.info({ adminId, userId }, 'admin unblocked user');
    return this.detail(userId);
  }

  private async toListItems(users: UserRecord[]): Promise<AdminUserListItem[]> {
    const ids = users.map((u) => u.id);
    const [passengers, riders] = await Promise.all([this.riders.getProfiles(ids), this.drivers.getProfiles(ids)]);
    return users.map((u) => {
      const p = passengers.get(u.id);
      const r = riders.get(u.id);
      return {
        userId: u.id,
        name: u.name,
        phone: u.phone,
        roles: u.roles,
        status: u.status,
        createdAt: u.createdAt.toISOString(),
        passenger: p ? { ratingAvg: round1(p.ratingAvg), ratingCount: p.ratingCount, totalRides: p.totalRides } : null,
        rider: r
          ? { verificationStatus: r.verificationStatus, ratingAvg: round1(r.ratingAvg), ratingCount: r.ratingCount, totalRides: r.totalRides }
          : null,
      };
    });
  }
}
