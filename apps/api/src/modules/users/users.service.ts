/**
 * Users business logic. Other modules (auth, drivers, admin) call THIS service,
 * never the users repository.
 */
import type { Language, Paginated } from '@autoride/types';
import { NotFoundError } from '../../common/errors';
import { decodeCursor, toPage } from '../../common/utils/pagination';
import type { EventBus } from '../../infrastructure/event-bus';
import type { UsersRepository } from './users.repository';
import type { UserRecord } from './users.types';

export class UsersService {
  constructor(
    private readonly users: UsersRepository,
    private readonly events: EventBus,
  ) {}

  findByPhone(phone: string): Promise<UserRecord | null> {
    return this.users.findByPhone(phone);
  }

  async getById(id: string): Promise<UserRecord> {
    const user = await this.users.findById(id);
    if (!user) throw new NotFoundError('User');
    return user;
  }

  /** Returns a Map id -> user (handy for adding names/phones to lists). */
  async getManyByIds(ids: string[]): Promise<Map<string, UserRecord>> {
    const users = ids.length > 0 ? await this.users.findByIds([...new Set(ids)]) : [];
    return new Map(users.map((u) => [u.id, u]));
  }

  /**
   * Called on OTP login from the rider or driver app.
   * - New phone      -> create user with that role, emit 'users.registered'
   * - Existing phone -> add the role if missing (rider starts driving), emit 'users.role-added'
   * ADMIN can never be granted here.
   */
  async findOrCreateForLogin(
    phone: string,
    role: 'RIDER' | 'DRIVER',
  ): Promise<{ user: UserRecord; isNewUser: boolean }> {
    const existing = await this.users.findByPhone(phone);

    if (!existing) {
      const created = await this.users.createIfAbsent(phone, role);
      if (created) {
        await this.events.publish('users.registered', { userId: created.id, phone, role });
        return { user: created, isNewUser: true };
      }
      // Someone created it a moment ago (double tap) — treat as existing.
      return this.findOrCreateForLogin(phone, role);
    }

    if (!existing.roles.includes(role)) {
      if (await this.users.addRoleIfMissing(existing.id, role)) {
        await this.events.publish('users.role-added', { userId: existing.id, role });
      }
      return { user: await this.getById(existing.id), isNewUser: false };
    }

    return { user: existing, isNewUser: false };
  }

  // ----- admin

  async search(
    filter: { q?: string; role?: 'RIDER' | 'DRIVER' | 'ADMIN'; status?: 'ACTIVE' | 'BLOCKED' },
    limit: number,
    cursor?: string,
  ): Promise<Paginated<UserRecord>> {
    return toPage(await this.users.search(filter, limit, decodeCursor(cursor)), limit);
  }

  setStatus(id: string, status: 'ACTIVE' | 'BLOCKED', blockedReason: string | null): Promise<UserRecord> {
    return this.users.setStatus(id, status, blockedReason);
  }

  countWithRole(role: 'RIDER' | 'DRIVER' | 'ADMIN'): Promise<number> {
    return this.users.countWithRole(role);
  }

  updateProfile(id: string, data: { name?: string; language?: Language }): Promise<UserRecord> {
    return this.users.update(id, data);
  }
}
