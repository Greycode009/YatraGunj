/** All database access for `rides` and `ride_status_history`. */
import type { PaymentMethod, Prisma, PrismaClient, Ride, RideStatus, RideStatusHistory, Role } from '@prisma/client';
import { ACTIVE_RIDE_STATUSES } from '@autoride/types';
import type { Db } from '../../infrastructure/transaction';
import { TERMINAL_STATUSES } from './rides.rules';

export class RidesRepository {
  constructor(private readonly db: PrismaClient) {}

  async create(data: Prisma.RideUncheckedCreateInput, db: Db = this.db): Promise<Ride> {
    const ride = await db.ride.create({ data });
    // Fill the PostGIS points from lat/lng (Prisma can't write geography columns).
    await db.$executeRaw`
      UPDATE rides
      SET "pickupPoint" = ST_SetSRID(ST_MakePoint(${ride.pickupLng}, ${ride.pickupLat}), 4326)::geography,
          "dropPoint"   = ST_SetSRID(ST_MakePoint(${ride.dropLng}, ${ride.dropLat}), 4326)::geography
      WHERE id = ${ride.id}::uuid`;
    return ride;
  }

  findById(id: string, db: Db = this.db): Promise<Ride | null> {
    return db.ride.findUnique({ where: { id } });
  }

  findByIds(ids: string[]): Promise<Ride[]> {
    return this.db.ride.findMany({ where: { id: { in: ids } } });
  }

  findActiveForRider(riderId: string): Promise<Ride | null> {
    return this.db.ride.findFirst({
      where: { riderId, status: { in: [...ACTIVE_RIDE_STATUSES] } },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** A rider can have several live rides at once when they are shared. Oldest first. */
  findAllActiveForDriver(driverId: string): Promise<Ride[]> {
    return this.db.ride.findMany({
      where: { driverId, status: { in: [...ACTIVE_RIDE_STATUSES] } },
      orderBy: { assignedAt: 'asc' },
    });
  }

  /** Live SHARED rides of these riders (for pooling decisions). */
  findActiveSharedForDrivers(driverIds: string[]): Promise<Ride[]> {
    if (driverIds.length === 0) return Promise.resolve([]);
    return this.db.ride.findMany({
      where: { driverId: { in: driverIds }, rideType: 'SHARED', status: { in: [...ACTIVE_RIDE_STATUSES] } },
    });
  }

  findActiveForDriver(driverId: string): Promise<Ride | null> {
    return this.db.ride.findFirst({
      where: { driverId, status: { in: [...ACTIVE_RIDE_STATUSES] } },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Change status only if it is still `expectedStatus` (optimistic locking):
   * if two requests race (e.g. rider cancels while driver arrives), exactly one wins.
   * Also writes the audit history row. Returns the updated ride, or null if we lost.
   */
  async transition(
    params: {
      rideId: string;
      expectedStatus: RideStatus;
      to: RideStatus;
      data?: Prisma.RideUncheckedUpdateManyInput;
      actorId?: string | null;
      actorRole?: Role | null;
      reason?: string | null;
    },
    db: Db = this.db,
  ): Promise<Ride | null> {
    const { count } = await db.ride.updateMany({
      where: { id: params.rideId, status: params.expectedStatus },
      data: { ...params.data, status: params.to, version: { increment: 1 } },
    });
    if (count !== 1) return null;

    await db.rideStatusHistory.create({
      data: {
        rideId: params.rideId,
        fromStatus: params.expectedStatus,
        toStatus: params.to,
        actorId: params.actorId ?? null,
        actorRole: params.actorRole ?? null,
        reason: params.reason ?? null,
      },
    });
    return db.ride.findUnique({ where: { id: params.rideId } });
  }

  addHistory(rideId: string, toStatus: RideStatus, actorId: string, actorRole: Role, db: Db = this.db): Promise<unknown> {
    return db.rideStatusHistory.create({ data: { rideId, fromStatus: null, toStatus, actorId, actorRole } });
  }

  /** Completed rides and earnings for a driver since `since`. */
  async driverStatsSince(driverId: string, since: Date): Promise<{ rides: number; earnings: number }> {
    const result = await this.db.ride.aggregate({
      where: { driverId, status: 'COMPLETED', completedAt: { gte: since } },
      _count: { _all: true },
      _sum: { finalFare: true },
    });
    return { rides: result._count._all, earnings: result._sum.finalFare ?? 0 };
  }

  /** When this person's "counted" cancellations happened (newest first, last 24 h). */
  async countedCancelTimes(userId: string, side: Role, since: Date): Promise<Date[]> {
    const rows = await this.db.ride.findMany({
      where: {
        cancelPenaltyFor: side,
        cancelledAt: { gte: since },
        ...(side === 'RIDER' ? { riderId: userId } : { driverId: userId }),
      },
      select: { cancelledAt: true },
      orderBy: { cancelledAt: 'desc' },
      take: 10,
    });
    return rows.flatMap((r) => (r.cancelledAt ? [r.cancelledAt] : []));
  }

  /** Finished rides, newest first. `cursor` = id of the last ride on the previous page. */
  history(userId: string, side: Role, limit: number, cursor?: string): Promise<Ride[]> {
    return this.db.ride.findMany({
      where: {
        status: { in: TERMINAL_STATUSES },
        ...(side === 'RIDER' ? { riderId: userId } : { driverId: userId }),
      },
      orderBy: [{ requestedAt: 'desc' }, { id: 'desc' }],
      take: limit,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
  }

  /** Completed rides + earnings per Nepal calendar day since `since`. */
  driverEarningsByDay(driverId: string, since: Date): Promise<Array<{ day: string; rides: number; earnings: number; commission: number }>> {
    // Prisma stores UTC timestamps; convert to Nepal time before grouping by date.
    return this.db.$queryRaw`
      SELECT to_char(("completedAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kathmandu', 'YYYY-MM-DD') AS day,
             COUNT(*)::int AS rides,
             COALESCE(SUM("finalFare"), 0)::int AS earnings,
             COALESCE(SUM("commissionAmount"), 0)::int AS commission
      FROM rides
      WHERE "driverId" = ${driverId}::uuid AND status = 'COMPLETED' AND "completedAt" >= ${since}
      GROUP BY day`;
  }

  // ---------------------------------------------------------------- admin

  /** Admin ride list, newest first. Fetches limit + 1 rows (see toPage). */
  adminList(
    filter: { statuses?: RideStatus[]; from?: Date; to?: Date; userId?: string },
    limit: number,
    cursorId?: string,
  ): Promise<Ride[]> {
    const requestedAt = filter.from || filter.to ? { ...(filter.from ? { gte: filter.from } : {}), ...(filter.to ? { lt: filter.to } : {}) } : undefined;
    return this.db.ride.findMany({
      where: {
        ...(filter.statuses ? { status: { in: filter.statuses } } : {}),
        ...(requestedAt ? { requestedAt } : {}),
        ...(filter.userId ? { OR: [{ riderId: filter.userId }, { driverId: filter.userId }] } : {}),
      },
      orderBy: [{ requestedAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
    });
  }

  countActive(): Promise<number> {
    return this.db.ride.count({ where: { status: { in: [...ACTIVE_RIDE_STATUSES] } } });
  }

  statusHistory(rideId: string): Promise<RideStatusHistory[]> {
    return this.db.rideStatusHistory.findMany({ where: { rideId }, orderBy: { createdAt: 'asc' } });
  }

  /** Ride counts per Nepal calendar day (by request time) since `since`. */
  dayStats(since: Date): Promise<Array<{ day: string; requested: number; completed: number; cancelled: number; unmatched: number; fares: number; commission: number; onlinePaid: number }>> {
    return this.db.$queryRaw`
      SELECT to_char(("requestedAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kathmandu', 'YYYY-MM-DD') AS day,
             COUNT(*)::int AS requested,
             COUNT(*) FILTER (WHERE status = 'COMPLETED')::int AS completed,
             COUNT(*) FILTER (WHERE status IN ('CANCELLED_BY_RIDER', 'CANCELLED_BY_DRIVER', 'CANCELLED_BY_ADMIN'))::int AS cancelled,
             COUNT(*) FILTER (WHERE status IN ('NO_DRIVER_FOUND', 'EXPIRED'))::int AS unmatched,
             COALESCE(SUM("finalFare") FILTER (WHERE status = 'COMPLETED'), 0)::int AS fares,
             COALESCE(SUM("commissionAmount") FILTER (WHERE status = 'COMPLETED'), 0)::int AS commission,
             COALESCE(SUM(COALESCE("finalFare", "agreedFare")) FILTER (WHERE "paidAt" IS NOT NULL), 0)::int AS "onlinePaid"
      FROM rides
      WHERE "requestedAt" >= ${since}
      GROUP BY day`;
  }

  /** How many cancellations of each kind since `since`. */
  async cancelTotals(since: Date): Promise<{ byPassenger: number; byRider: number; byAdmin: number; counted: number }> {
    const [row] = await this.db.$queryRaw<Array<{ byPassenger: number; byRider: number; byAdmin: number; counted: number }>>`
      SELECT COUNT(*) FILTER (WHERE status = 'CANCELLED_BY_RIDER')::int  AS "byPassenger",
             COUNT(*) FILTER (WHERE status = 'CANCELLED_BY_DRIVER')::int AS "byRider",
             COUNT(*) FILTER (WHERE status = 'CANCELLED_BY_ADMIN')::int  AS "byAdmin",
             COUNT(*) FILTER (WHERE "cancelPenaltyFor" IS NOT NULL)::int AS counted
      FROM rides
      WHERE "cancelledAt" >= ${since}`;
    return row ?? { byPassenger: 0, byRider: 0, byAdmin: 0, counted: 0 };
  }

  /** Cancel reasons, most common first. side: RIDER = passenger cancelled, DRIVER = rider cancelled. */
  cancelReasons(since: Date): Promise<Array<{ reason: string; side: 'RIDER' | 'DRIVER'; count: number }>> {
    return this.db.$queryRaw`
      SELECT COALESCE("cancelReason", 'other') AS reason,
             CASE WHEN status = 'CANCELLED_BY_RIDER' THEN 'RIDER' ELSE 'DRIVER' END AS side,
             COUNT(*)::int AS count
      FROM rides
      WHERE "cancelledAt" >= ${since} AND status IN ('CANCELLED_BY_RIDER', 'CANCELLED_BY_DRIVER')
      GROUP BY 1, 2
      ORDER BY 3 DESC`;
  }

  /** People with counted cancellations since `since`: how many, and when the latest was. */
  countedCancelsByPerson(since: Date, minCount: number, limit: number): Promise<Array<{ userId: string; side: 'RIDER' | 'DRIVER'; counted: number; latest: Date }>> {
    return this.db.$queryRaw`
      SELECT (CASE WHEN "cancelPenaltyFor" = 'RIDER' THEN "riderId" ELSE "driverId" END)::text AS "userId",
             "cancelPenaltyFor"::text AS side,
             COUNT(*)::int AS counted,
             MAX("cancelledAt") AS latest
      FROM rides
      WHERE "cancelPenaltyFor" IS NOT NULL AND "cancelledAt" >= ${since}
      GROUP BY 1, 2
      HAVING COUNT(*) >= ${minCount}
      ORDER BY 3 DESC, 4 DESC
      LIMIT ${limit}`;
  }

  // ---------------------------------------------------------------- payments

  async setPaymentMethod(rideId: string, method: PaymentMethod): Promise<Ride> {
    return this.db.ride.update({ where: { id: rideId }, data: { paymentMethod: method } });
  }

  /** Mark paid online — only once (false if it was already paid). */
  async markPaid(rideId: string, method: PaymentMethod, db: Db = this.db): Promise<boolean> {
    const { count } = await db.ride.updateMany({ where: { id: rideId, paidAt: null }, data: { paidAt: new Date(), paymentMethod: method } });
    return count === 1;
  }
}
