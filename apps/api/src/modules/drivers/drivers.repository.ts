/** All database access for `driver_profiles` and `driver_documents`. */
import type {
  DocumentType,
  DriverDocument,
  DriverProfile,
  DriverVerificationStatus,
  Prisma,
  PrismaClient,
} from '@prisma/client';
import type { Db } from '../../infrastructure/transaction';

export class DriversRepository {
  constructor(private readonly db: PrismaClient) {}

  // ---------- profiles ----------

  /** Create if missing. Safe to call twice. */
  ensureProfile(userId: string): Promise<DriverProfile> {
    return this.db.driverProfile.upsert({ where: { userId }, create: { userId }, update: {} });
  }

  findByUserId(userId: string): Promise<DriverProfile | null> {
    return this.db.driverProfile.findUnique({ where: { userId } });
  }

  updateProfile(id: string, data: { licenseNumber?: string; citizenshipNumber?: string }): Promise<DriverProfile> {
    return this.db.driverProfile.update({ where: { id }, data });
  }

  /**
   * Change status ONLY if the current status is one of `from` (one atomic UPDATE).
   * If two admins click "approve" at the same time, only one succeeds.
   * Returns false if the status had already changed.
   */
  async transitionStatus(
    id: string,
    from: DriverVerificationStatus[],
    to: DriverVerificationStatus,
    extra: Prisma.DriverProfileUpdateManyMutationInput = {},
  ): Promise<boolean> {
    const { count } = await this.db.driverProfile.updateMany({
      where: { id, verificationStatus: { in: from } },
      data: { ...extra, verificationStatus: to },
    });
    return count === 1;
  }

  /** Admin queue. Oldest submission first (fair), then by sign-up time. */
  listByStatus(
    status: DriverVerificationStatus | undefined,
    limit: number,
    cursorId?: string,
    onlyUserId?: string,
  ): Promise<DriverProfile[]> {
    return this.db.driverProfile.findMany({
      where: {
        ...(status ? { verificationStatus: status } : {}),
        ...(onlyUserId ? { userId: onlyUserId } : {}),
      },
      orderBy: [{ submittedAt: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
      take: limit + 1,
      ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
    });
  }

  // ---------- ride assignment (the "one ride at a time" guard) ----------

  /**
   * Mark the driver busy with this ride — only if they are free right now.
   * One atomic UPDATE + a unique column = a driver can never hold two rides.
   */
  async claimCurrentRide(userId: string, rideId: string, db: Db = this.db): Promise<boolean> {
    const { count } = await db.driverProfile.updateMany({
      where: { userId, currentRideId: null },
      data: { currentRideId: rideId },
    });
    return count === 1;
  }

  /**
   * Shared ride: take `seats` seats — only if not on a private ride and the
   * seats fit (one atomic UPDATE, so two passengers can't take the last seat).
   */
  async claimSharedSeats(userId: string, seats: number, capacity: number, db: Db = this.db): Promise<boolean> {
    const count = await db.$executeRaw`
      UPDATE driver_profiles SET "sharedSeatsInUse" = "sharedSeatsInUse" + ${seats}
      WHERE "userId" = ${userId}::uuid AND "currentRideId" IS NULL AND "sharedSeatsInUse" + ${seats} <= ${capacity}`;
    return count === 1;
  }

  async releaseSharedSeats(userId: string, seats: number, db: Db = this.db): Promise<void> {
    await db.$executeRaw`
      UPDATE driver_profiles SET "sharedSeatsInUse" = GREATEST(0, "sharedSeatsInUse" - ${seats})
      WHERE "userId" = ${userId}::uuid`;
  }

  async releaseCurrentRide(userId: string, rideId: string, db: Db = this.db): Promise<void> {
    await db.driverProfile.updateMany({ where: { userId, currentRideId: rideId }, data: { currentRideId: null } });
  }

  /** Busy for a PRIVATE ride = on a private ride OR carrying shared passengers. */
  async findBusyUserIds(userIds: string[]): Promise<Set<string>> {
    if (userIds.length === 0) return new Set();
    const rows = await this.db.driverProfile.findMany({
      where: { userId: { in: userIds }, OR: [{ currentRideId: { not: null } }, { sharedSeatsInUse: { gt: 0 } }] },
      select: { userId: true },
    });
    return new Set(rows.map((r) => r.userId));
  }

  async incrementTotalRides(userId: string, db: Db = this.db): Promise<void> {
    await db.driverProfile.updateMany({ where: { userId }, data: { totalRides: { increment: 1 } } });
  }

  async setOnlineFlag(userIds: string[], isOnline: boolean): Promise<void> {
    if (userIds.length === 0) return;
    await this.db.driverProfile.updateMany({ where: { userId: { in: userIds } }, data: { isOnline } });
  }

  /**
   * Save the last known position of many drivers in ONE query.
   * (lastLocation is a PostGIS column, so this is raw SQL.)
   */
  async updateLastLocations(rows: Array<{ userId: string; lat: number; lng: number; at: string }>): Promise<void> {
    if (rows.length === 0) return;
    await this.db.$executeRaw`
      UPDATE driver_profiles AS d
      SET "lastLocation"   = ST_SetSRID(ST_MakePoint(x.lng, x.lat), 4326)::geography,
          "lastLocationAt" = x.at
      FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb)
           AS x("userId" uuid, lat float8, lng float8, at timestamptz)
      WHERE d."userId" = x."userId"
        AND (d."lastLocationAt" IS NULL OR d."lastLocationAt" < x.at)`;
  }

  async countByStatus(): Promise<Array<{ status: DriverVerificationStatus; count: number }>> {
    const rows = await this.db.driverProfile.groupBy({ by: ['verificationStatus'], _count: { _all: true } });
    return rows.map((r) => ({ status: r.verificationStatus, count: r._count._all }));
  }

  findByUserIds(userIds: string[]): Promise<DriverProfile[]> {
    return this.db.driverProfile.findMany({ where: { userId: { in: userIds } } });
  }

  /** Recalculate the average from all ratings this person got AS A RIDER (safe to repeat). */
  async recomputeRating(userId: string): Promise<void> {
    await this.db.$executeRaw`
      UPDATE driver_profiles p
      SET "ratingAvg" = COALESCE(s.avg, 5), "ratingCount" = s.cnt
      FROM (SELECT AVG(score)::float AS avg, COUNT(*)::int AS cnt
            FROM ratings WHERE "rateeId" = ${userId}::uuid AND "raterRole" = 'RIDER') s
      WHERE p."userId" = ${userId}::uuid`;
  }

  // ---------- documents ----------

  findDocuments(driverProfileId: string): Promise<DriverDocument[]> {
    return this.db.driverDocument.findMany({ where: { driverId: driverProfileId }, orderBy: { type: 'asc' } });
  }

  findDocumentsForDrivers(driverProfileIds: string[]): Promise<DriverDocument[]> {
    return this.db.driverDocument.findMany({ where: { driverId: { in: driverProfileIds } } });
  }

  findDocument(driverProfileId: string, type: DocumentType): Promise<DriverDocument | null> {
    return this.db.driverDocument.findUnique({ where: { driverId_type: { driverId: driverProfileId, type } } });
  }

  /** New upload or re-upload: always resets the review to PENDING. */
  upsertDocument(
    driverProfileId: string,
    type: DocumentType,
    file: { storageKey: string; mimeType: string; sizeBytes: number },
  ): Promise<DriverDocument> {
    const reset = { status: 'PENDING' as const, reviewNote: null, reviewedAt: null, reviewedById: null };
    return this.db.driverDocument.upsert({
      where: { driverId_type: { driverId: driverProfileId, type } },
      create: { driverId: driverProfileId, type, ...file },
      update: { ...file, ...reset },
    });
  }

  reviewDocument(
    documentId: string,
    review: { status: 'APPROVED' | 'REJECTED'; reviewNote: string | null; reviewedById: string },
  ): Promise<DriverDocument> {
    return this.db.driverDocument.update({
      where: { id: documentId },
      data: { ...review, reviewedAt: new Date() },
    });
  }

  /** Lowest average first, only approved riders with enough ratings to be fair. */
  lowestRated(minCount: number, limit: number): Promise<DriverProfile[]> {
    return this.db.driverProfile.findMany({
      where: { ratingCount: { gte: minCount }, verificationStatus: 'APPROVED' },
      orderBy: { ratingAvg: 'asc' },
      take: limit,
    });
  }
}
