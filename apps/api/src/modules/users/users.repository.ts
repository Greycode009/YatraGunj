/** All database access for the `users` table. Only the users module uses this. */
import { Prisma, type Language, type PrismaClient, type Role, type UserStatus } from '@prisma/client';
import type { UserRecord } from './users.types';

export class UsersRepository {
  constructor(private readonly db: PrismaClient) {}

  findById(id: string): Promise<UserRecord | null> {
    return this.db.user.findUnique({ where: { id } });
  }

  findByIds(ids: string[]): Promise<UserRecord[]> {
    return this.db.user.findMany({ where: { id: { in: ids } } });
  }

  findByPhone(phone: string): Promise<UserRecord | null> {
    return this.db.user.findUnique({ where: { phone } });
  }

  /** Returns null if another request created this phone at the same moment. */
  async createIfAbsent(phone: string, role: Role): Promise<UserRecord | null> {
    try {
      return await this.db.user.create({ data: { phone, roles: [role] } });
    } catch (err: unknown) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') return null;
      throw err;
    }
  }

  /** Adds a role only if the user doesn't have it (single atomic UPDATE). True if added. */
  async addRoleIfMissing(id: string, role: Role): Promise<boolean> {
    const { count } = await this.db.user.updateMany({
      where: { id, NOT: { roles: { has: role } } },
      data: { roles: { push: role } },
    });
    return count > 0;
  }

  countWithRole(role: Role): Promise<number> {
    return this.db.user.count({ where: { roles: { has: role } } });
  }

  update(id: string, data: { name?: string; language?: Language }): Promise<UserRecord> {
    return this.db.user.update({ where: { id }, data });
  }

  /** Admin search by phone digits or name, newest first. Fetches limit + 1 rows (see toPage). */
  search(filter: { q?: string; role?: Role; status?: UserStatus }, limit: number, cursorId?: string): Promise<UserRecord[]> {
    const q = filter.q?.trim();
    const digits = q?.replace(/\D/g, '');
    return this.db.user.findMany({
      where: {
        ...(filter.role ? { roles: { has: filter.role } } : {}),
        ...(filter.status ? { status: filter.status } : {}),
        ...(q
          ? {
              OR: [
                ...(digits ? [{ phone: { contains: digits } }] : []),
                { name: { contains: q, mode: 'insensitive' as const } },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
    });
  }

  setStatus(id: string, status: UserStatus, blockedReason: string | null): Promise<UserRecord> {
    return this.db.user.update({ where: { id }, data: { status, blockedReason } });
  }
}
