/** All database access for `ride_bids` (one offer per driver per ride). */
import type { BidStatus, PrismaClient, RideBid } from '@prisma/client';
import type { Db } from '../../infrastructure/transaction';

export class BiddingRepository {
  constructor(private readonly db: PrismaClient) {}

  /** A driver's offer. Sending again (a new counter-offer) replaces the old one. */
  upsertBid(data: {
    rideId: string;
    driverId: string;
    amount: number;
    isCounterOffer: boolean;
    distanceMeters: number | null;
    etaSeconds: number | null;
    expiresAt: Date;
  }): Promise<RideBid> {
    const { rideId, driverId, ...rest } = data;
    return this.db.rideBid.upsert({
      where: { rideId_driverId: { rideId, driverId } },
      create: { rideId, driverId, ...rest },
      update: { ...rest, status: 'PENDING', respondedAt: null },
    });
  }

  findById(id: string, db: Db = this.db): Promise<RideBid | null> {
    return db.rideBid.findUnique({ where: { id } });
  }

  listOpenForRide(rideId: string): Promise<RideBid[]> {
    return this.db.rideBid.findMany({
      where: { rideId, status: 'PENDING', expiresAt: { gt: new Date() } },
      orderBy: [{ amount: 'asc' }, { createdAt: 'asc' }],
    });
  }

  findForDriver(driverId: string, rideIds: string[]): Promise<RideBid[]> {
    if (rideIds.length === 0) return Promise.resolve([]);
    return this.db.rideBid.findMany({ where: { driverId, rideId: { in: rideIds } } });
  }

  /** Accept one offer (only if still PENDING). */
  async accept(bidId: string, db: Db): Promise<boolean> {
    const { count } = await db.rideBid.updateMany({
      where: { id: bidId, status: 'PENDING' },
      data: { status: 'ACCEPTED', respondedAt: new Date() },
    });
    return count === 1;
  }

  /** Close every other open offer on this ride. Returns the drivers whose offers were closed. */
  async closeOthers(rideId: string, exceptBidId: string | null, status: BidStatus, db: Db = this.db): Promise<string[]> {
    const open = await db.rideBid.findMany({
      where: { rideId, status: 'PENDING', ...(exceptBidId ? { id: { not: exceptBidId } } : {}) },
      select: { id: true, driverId: true },
    });
    if (open.length === 0) return [];
    await db.rideBid.updateMany({
      where: { id: { in: open.map((b) => b.id) } },
      data: { status, respondedAt: new Date() },
    });
    return open.map((b) => b.driverId);
  }

  async markWithdrawn(bidId: string): Promise<void> {
    await this.db.rideBid.updateMany({ where: { id: bidId, status: 'PENDING' }, data: { status: 'WITHDRAWN' } });
  }

  /** Every offer ever made on a ride (any status), oldest first. */
  listAllForRide(rideId: string): Promise<RideBid[]> {
    return this.db.rideBid.findMany({ where: { rideId }, orderBy: { createdAt: 'asc' } });
  }
}
