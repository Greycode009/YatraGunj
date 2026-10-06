/** All database access for the `rider_profiles` table. */
import type { PrismaClient, RiderProfile } from '@prisma/client';
import type { Db } from '../../infrastructure/transaction';

export class RidersRepository {
  constructor(private readonly db: PrismaClient) {}

  /** Create if missing. Safe to call twice (e.g. an event delivered twice). */
  ensureProfile(userId: string): Promise<RiderProfile> {
    return this.db.riderProfile.upsert({ where: { userId }, create: { userId }, update: {} });
  }

  findByUserId(userId: string): Promise<RiderProfile | null> {
    return this.db.riderProfile.findUnique({ where: { userId } });
  }

  findByUserIds(userIds: string[]): Promise<RiderProfile[]> {
    return this.db.riderProfile.findMany({ where: { userId: { in: userIds } } });
  }

  /** Mark this ride as the rider's one active ride — only if they have none. */
  async claimActiveRide(userId: string, rideId: string, db: Db = this.db): Promise<boolean> {
    const { count } = await db.riderProfile.updateMany({
      where: { userId, activeRideId: null },
      data: { activeRideId: rideId },
    });
    return count === 1;
  }

  async releaseActiveRide(userId: string, rideId: string, db: Db = this.db): Promise<void> {
    await db.riderProfile.updateMany({ where: { userId, activeRideId: rideId }, data: { activeRideId: null } });
  }

  /** Recalculate the average from all ratings this person got AS A PASSENGER (safe to repeat). */
  async recomputeRating(userId: string): Promise<void> {
    await this.db.$executeRaw`
      UPDATE rider_profiles p
      SET "ratingAvg" = COALESCE(s.avg, 5), "ratingCount" = s.cnt
      FROM (SELECT AVG(score)::float AS avg, COUNT(*)::int AS cnt
            FROM ratings WHERE "rateeId" = ${userId}::uuid AND "raterRole" = 'DRIVER') s
      WHERE p."userId" = ${userId}::uuid`;
  }

  async incrementTotalRides(userId: string, db: Db = this.db): Promise<void> {
    await db.riderProfile.updateMany({ where: { userId }, data: { totalRides: { increment: 1 } } });
  }

  /** Lowest average first, only people with enough ratings to be fair. */
  lowestRated(minCount: number, limit: number): Promise<RiderProfile[]> {
    return this.db.riderProfile.findMany({ where: { ratingCount: { gte: minCount } }, orderBy: { ratingAvg: 'asc' }, take: limit });
  }

  async setEmergencyContact(userId: string, contact: { name: string; phone: string } | null): Promise<RiderProfile> {
    return this.db.riderProfile.upsert({
      where: { userId },
      create: { userId, emergencyContactName: contact?.name ?? null, emergencyContactPhone: contact?.phone ?? null },
      update: { emergencyContactName: contact?.name ?? null, emergencyContactPhone: contact?.phone ?? null },
    });
  }
}
