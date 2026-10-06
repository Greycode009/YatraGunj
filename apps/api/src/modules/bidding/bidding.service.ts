/**
 * Offers (inDrive-style bargaining):
 *   - a driver who was sent the request can ACCEPT the rider's price or COUNTER
 *     with another price (within the ride's allowed range), within 15 s
 *   - the rider sees offers live and accepts ONE -> that driver is assigned
 *
 * Accepting runs in one database transaction (ride + driver + offers) and under
 * a Redis lock, so a ride can never get two drivers and a driver never two rides.
 */
import type { Ride, RideBid } from '@prisma/client';
import {
  ErrorCode,
  type RideBidView,
  type RideRequestForDriver,
  type RideView,
  SocketEvents,
  SocketRooms,
} from '@autoride/types';
import { AppError, ConflictError, ForbiddenError, NotFoundError } from '../../common/errors';
import type { EventBus } from '../../infrastructure/event-bus';
import type { RedisLock } from '../../infrastructure/redis-lock';
import type { Realtime } from '../../infrastructure/socket';
import type { TransactionRunner } from '../../infrastructure/transaction';
import type { DriversService } from '../drivers/drivers.service';
import { etaSecondsFromDistance } from '../matching/matching.rules';
import type { MatchingService } from '../matching/matching.service';
import type { WalletService } from '../payments/wallet.service';
import type { RidesService } from '../rides/rides.service';
import type { BiddingRepository } from './bidding.repository';

/** An offer stays valid this long (the driver may move on). */
export const BID_VALID_SECONDS = 60;
/** Small grace for slow networks after the 15 s response window. */
const RESPONSE_GRACE_MS = 3000;

class DriverBusyError extends ConflictError {
  constructor() {
    super('Driver is busy with another ride', ErrorCode.DRIVER_BUSY);
  }
}

export class BiddingService {
  constructor(
    private readonly bids: BiddingRepository,
    private readonly rides: RidesService,
    private readonly matching: MatchingService,
    private readonly drivers: DriversService,
    private readonly realtime: Realtime,
    private readonly transactions: TransactionRunner,
    private readonly lock: RedisLock,
    private readonly events: EventBus,
    private readonly wallet: WalletService,
  ) {}

  // ----------------------------------------------------------------- driver

  async placeBid(driverId: string, rideId: string, amount: number): Promise<RideBidView> {
    const ride = await this.rides.getById(rideId);
    if (ride.status !== 'BIDDING') {
      throw new ConflictError('Ride is no longer taking offers', ErrorCode.RIDE_NOT_AVAILABLE);
    }
    const dispatch = await this.matching.getDispatch(rideId, driverId);
    if (!dispatch) {
      throw new ForbiddenError(ErrorCode.RIDE_NOT_AVAILABLE, 'This ride was not offered to you');
    }
    if (Date.now() > dispatch.respondBy + RESPONSE_GRACE_MS) {
      throw new AppError(ErrorCode.REQUEST_EXPIRED, 'Response time is over', 410);
    }
    if (amount < ride.minFare || amount > ride.maxFare) {
      // (shared rides have min = max = the fixed price, so only "accept" passes)
      throw new AppError(ErrorCode.FARE_OUT_OF_RANGE, 'Offer is outside the allowed range', 400, {
        minFare: ride.minFare,
        maxFare: ride.maxFare,
      });
    }
    if (ride.rideType === 'SHARED') {
      const seats = (await this.drivers.getSeatState([driverId])).get(driverId);
      if (!seats || seats.onPrivateRide || seats.seatsInUse + ride.seats > seats.seatsTotal) throw new DriverBusyError();
    } else if ((await this.drivers.findBusyUserIds([driverId])).size > 0) {
      throw new DriverBusyError();
    }
    await this.rides.assertNoCooldown(driverId, 'DRIVER');
    await this.wallet.assertCanTakeRides(driverId);

    const expiresAt = new Date(Math.min(Date.now() + BID_VALID_SECONDS * 1000, ride.expiresAt?.getTime() ?? Infinity));
    const bid = await this.bids.upsertBid({
      rideId,
      driverId,
      amount,
      isCounterOffer: amount !== ride.riderOfferedFare,
      distanceMeters: dispatch.pickupDistanceMeters,
      etaSeconds: etaSecondsFromDistance(dispatch.pickupDistanceMeters),
      expiresAt,
    });
    await this.matching.recordOffer(rideId);

    const view = await this.toBidView(bid);
    this.realtime.emitToRoom(SocketRooms.rider(ride.riderId), SocketEvents.RIDE_BID, view);
    await this.events.publish('bidding.offer-placed', { rideId, riderId: ride.riderId, driverId, amount });
    return view;
  }

  /** Driver swipes the request away. */
  async decline(driverId: string, rideId: string): Promise<void> {
    await this.matching.removeRequest(driverId, rideId);
  }

  /** Requests currently on this driver's screen (used when the app opens/reconnects). */
  async openRequestsForDriver(driverId: string): Promise<RideRequestForDriver[]> {
    const rideIds = await this.matching.openRideIdsForDriver(driverId);
    const [rides, myBids] = await Promise.all([this.rides.getManyByIds(rideIds), this.bids.findForDriver(driverId, rideIds)]);
    const bidByRide = new Map(myBids.map((b) => [b.rideId, b]));

    const result: RideRequestForDriver[] = [];
    for (const ride of rides.filter((r) => r.status === 'BIDDING')) {
      const dispatch = await this.matching.getDispatch(ride.id, driverId);
      if (!dispatch) continue;
      const bid = bidByRide.get(ride.id);
      // Hide requests whose 15 s passed without an offer from this driver.
      if (!bid && Date.now() > dispatch.respondBy) continue;
      result.push(await this.matching.buildRequest(ride, driverId, dispatch, bid ? { amount: bid.amount, status: bid.status } : null));
    }
    return result;
  }

  // ------------------------------------------------------------------ rider

  /** Admin: every offer on a ride, any status. */
  allOffersForRide(rideId: string): Promise<RideBid[]> {
    return this.bids.listAllForRide(rideId);
  }

  async listOffers(riderId: string, rideId: string): Promise<RideBidView[]> {
    const ride = await this.rides.getById(rideId);
    if (ride.riderId !== riderId) throw new ForbiddenError(ErrorCode.FORBIDDEN, 'Not your ride');
    const open = await this.bids.listOpenForRide(rideId);
    return Promise.all(open.map((b) => this.toBidView(b)));
  }

  async acceptOffer(riderId: string, rideId: string, bidId: string): Promise<RideView> {
    // The lock stops two taps / two devices racing; the transaction guarantees correctness.
    const assigned = await this.lock.withLock(`ride:${rideId}`, 10_000, async () => {
      const ride = await this.rides.getById(rideId);
      if (ride.riderId !== riderId) throw new ForbiddenError(ErrorCode.FORBIDDEN, 'Not your ride');
      if (ride.status !== 'BIDDING') {
        throw new ConflictError('Ride is no longer taking offers', ErrorCode.RIDE_NOT_AVAILABLE);
      }
      const bid = await this.bids.findById(bidId);
      if (!bid || bid.rideId !== rideId) throw new NotFoundError('Offer');
      if (bid.status !== 'PENDING' || bid.expiresAt.getTime() < Date.now()) {
        throw new AppError(ErrorCode.BID_EXPIRED, 'This offer has expired', 410);
      }

      try {
        return await this.assign(ride, bid);
      } catch (err: unknown) {
        // The driver took another ride a moment ago: drop their offer so it disappears.
        if (err instanceof DriverBusyError) await this.bids.markWithdrawn(bid.id);
        throw err;
      }
    });

    // After commit: announce (sockets, matching cleanup…).
    await this.rides.announceStatus(assigned, 'BIDDING');
    return this.rides.toView(assigned, { userId: riderId, role: 'RIDER' });
  }

  /** Close open offers when a ride ends without an accepted offer (cancel / expiry). */
  async closeOpenOffers(rideId: string): Promise<void> {
    await this.bids.closeOthers(rideId, null, 'EXPIRED');
  }

  // ---------------------------------------------------------------- helpers

  private assign(ride: Ride, bid: RideBid): Promise<Ride> {
    return this.transactions.run(async (tx) => {
      const updated = await this.rides.assignDriverInTx(ride, bid.driverId, bid.amount, tx);
      if (!updated) throw new ConflictError('Ride is no longer taking offers', ErrorCode.RIDE_NOT_AVAILABLE);
      if (ride.rideType === 'SHARED') {
        // Take the seats (fails if the auto filled up or the rider took a private ride meanwhile).
        const seatsTotal = (await this.drivers.getSeatState([bid.driverId])).get(bid.driverId)?.seatsTotal ?? 0;
        if (!(await this.drivers.claimSharedSeats(bid.driverId, ride.seats, seatsTotal, tx))) throw new DriverBusyError();
      } else if (!(await this.drivers.claimCurrentRide(bid.driverId, ride.id, tx))) {
        throw new DriverBusyError();
      }
      if (!(await this.bids.accept(bid.id, tx))) throw new AppError(ErrorCode.BID_EXPIRED, 'This offer has expired', 410);
      await this.bids.closeOthers(ride.id, bid.id, 'REJECTED', tx);
      return updated;
    });
  }

  private async toBidView(bid: RideBid): Promise<RideBidView> {
    const info = (await this.drivers.getPublicInfo([bid.driverId])).get(bid.driverId);
    return {
      id: bid.id,
      rideId: bid.rideId,
      amount: bid.amount,
      isCounterOffer: bid.isCounterOffer,
      status: bid.status,
      distanceMeters: bid.distanceMeters,
      etaSeconds: bid.etaSeconds,
      expiresAt: bid.expiresAt.toISOString(),
      driver: info ?? {
        userId: bid.driverId,
        name: null,
        phone: '',
        rating: 5,
        plateNumber: null,
        vehicleType: null,
        vehicleColor: null,
        verified: false,
      },
    };
  }
}
