/**
 * Ride lifecycle. Owns the `rides` table and its status rules.
 * Bidding (offers) and matching (finding autos) are separate modules that call
 * into this service — this module never calls them.
 */
import type { Ride, RideStatus, Role } from '@prisma/client';
import {
  ACTIVE_RIDE_STATUSES,
  type AdminCancellationInsights,
  type AdminDayStats,
  type AdminRideListItem,
  CANCEL_POLICY,
  type CancelReason,
  ErrorCode,
  type EarningsSummary,
  type FareEstimate,
  type LatLng,
  type Paginated,
  type RideHistoryItem,
  type RidePool,
  type RideView,
} from '@autoride/types';
import { AppError, ConflictError, ForbiddenError, NotFoundError, RateLimitedError } from '../../common/errors';
import type { AttemptLimiter } from '../../infrastructure/attempt-limiter';
import { decodeCursor, toPage } from '../../common/utils/pagination';
import type { EventBus } from '../../infrastructure/event-bus';
import type { Tx, TransactionRunner } from '../../infrastructure/transaction';
import type { DriversService } from '../drivers/drivers.service';
import type { PricingService } from '../pricing/pricing.service';
import type { RidersService } from '../riders/riders.service';
import type { UsersService } from '../users/users.service';
import { commissionFor, type WalletService } from '../payments/wallet.service';
import { cooldownUntil, isAllowedReason, noShowWaitRemaining, penaltyFor } from './cancellation.rules';
import type { RidesRepository } from './rides.repository';
import {
  BIDDING_WINDOW_SECONDS,
  canTransition,
  generateTripOtp,
  RIDE_TRANSITIONS,
  type RideAction,
  startOfTodayInNepal,
  TERMINAL_STATUSES,
  TRIP_OTP_LOCK_SECONDS,
  TRIP_OTP_MAX_ATTEMPTS,
} from './rides.rules';
import type { RequestRideInput } from './rides.schemas';

export interface Viewer {
  userId: string;
  role: 'RIDER' | 'DRIVER';
}

/** Whoever changes a ride's status (admins too). */
type Actor = { userId: string; role: Role };

export class RidesService {
  constructor(
    private readonly rides: RidesRepository,
    private readonly pricing: PricingService,
    private readonly riders: RidersService,
    private readonly drivers: DriversService,
    private readonly users: UsersService,
    private readonly transactions: TransactionRunner,
    private readonly events: EventBus,
    private readonly wallet: WalletService,
    private readonly limiter: AttemptLimiter,
  ) {}

  estimate(pickup: LatLng, drop: LatLng): Promise<FareEstimate> {
    return this.pricing.estimate(pickup, drop);
  }

  // ------------------------------------------------------------------ rider

  async requestRide(riderId: string, input: RequestRideInput, idempotencyKey?: string): Promise<RideView> {
    // Price is always recalculated on the server — never trust the app's numbers.
    const estimate = await this.pricing.estimate(input.pickup, input.drop);
    let fare: { offered: number; suggested: number; min: number; max: number };
    if (input.rideType === 'SHARED') {
      // Shared: fixed price per seat, no bargaining.
      if (!estimate.shared) throw new AppError(ErrorCode.NO_FARE_RULE, 'Shared rides are not available right now', 503);
      const total = estimate.shared.perSeatFare * input.seats;
      fare = { offered: total, suggested: total, min: total, max: total };
    } else {
      const offered = input.offeredFare ?? 0;
      if (offered < estimate.minFare || offered > estimate.maxFare) {
        throw new AppError(ErrorCode.FARE_OUT_OF_RANGE, 'Offered fare is outside the allowed range', 400, {
          minFare: estimate.minFare,
          maxFare: estimate.maxFare,
        });
      }
      fare = { offered, suggested: estimate.suggestedFare, min: estimate.minFare, max: estimate.maxFare };
    }

    await this.assertNoCooldown(riderId, 'RIDER');
    await this.riders.ensureProfile(riderId);
    const ride = await this.transactions.run(async (tx) => {
      const created = await this.rides.create(
        {
          riderId,
          status: 'BIDDING',
          rideType: input.rideType,
          seats: input.seats,
          pickupLat: input.pickup.lat,
          pickupLng: input.pickup.lng,
          pickupLandmark: input.pickup.landmark ?? null,
          dropLat: input.drop.lat,
          dropLng: input.drop.lng,
          dropLandmark: input.drop.landmark ?? null,
          distanceMeters: estimate.distanceMeters,
          durationSeconds: estimate.durationSeconds,
          suggestedFare: fare.suggested,
          minFare: fare.min,
          maxFare: fare.max,
          riderOfferedFare: fare.offered,
          tripOtp: generateTripOtp(),
          expiresAt: new Date(Date.now() + BIDDING_WINDOW_SECONDS * 1000),
          idempotencyKey: idempotencyKey ?? null,
        },
        tx,
      );
      // One active ride per rider (if they already have one, everything is undone).
      if (!(await this.riders.claimActiveRide(riderId, created.id, tx))) {
        throw new ConflictError('You already have an active ride', ErrorCode.RIDE_ALREADY_ACTIVE);
      }
      await this.rides.addHistory(created.id, 'BIDDING', riderId, 'RIDER', tx);
      return created;
    });

    await this.events.publish('rides.requested', { rideId: ride.id, riderId });
    return this.toView(ride, { userId: riderId, role: 'RIDER' });
  }

  /** Cancel with a reason code. See cancellation.rules.ts for what counts as a "late" cancel. */
  async cancel(viewer: Viewer, rideId: string, reason: CancelReason): Promise<RideView> {
    const ride = await this.getById(rideId);
    this.assertParticipant(ride, viewer);
    if (!isAllowedReason(viewer.role, reason)) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, `"${reason}" is not a valid reason here`);
    }
    if (reason === 'passenger_no_show') {
      const wait = ride.status === 'ARRIVED' ? noShowWaitRemaining(ride.arrivedAt) : noShowWaitRemaining(null);
      if (wait > 0) {
        throw new AppError(ErrorCode.NO_SHOW_TOO_EARLY, 'Please wait at the pickup a little longer', 400, {
          waitSeconds: wait,
        });
      }
    }

    const action: RideAction = viewer.role === 'RIDER' ? 'riderCancel' : 'driverCancel';
    const updated = await this.transition(ride, action, {
      actor: viewer,
      reason,
      data: {
        cancelledAt: new Date(),
        cancelReason: reason,
        cancelPenaltyFor: penaltyFor(viewer.role, reason, ride),
      },
    });
    return this.toView(updated, viewer);
  }

  /** Too many late cancels today -> a short break from booking (passenger) or taking rides (rider). */
  async assertNoCooldown(userId: string, side: 'RIDER' | 'DRIVER'): Promise<void> {
    const times = await this.rides.countedCancelTimes(userId, side, new Date(Date.now() - 24 * 3600 * 1000));
    const until = cooldownUntil(times);
    if (until) {
      throw new AppError(ErrorCode.CANCEL_COOLDOWN, 'Too many cancellations, please wait', 429, {
        until: until.toISOString(),
        retryAfterSeconds: Math.ceil((until.getTime() - Date.now()) / 1000),
      });
    }
  }

  // ------------------------------------------------------------------ history

  /** My finished rides, newest first (one page). `myRating` is filled in by the controller. */
  async history(viewer: Viewer, limit: number, cursor?: string): Promise<{ items: RideHistoryItem[]; nextCursor: string | null }> {
    const rides = await this.rides.history(viewer.userId, viewer.role, limit, cursor);
    const otherOf = (r: Ride) => (viewer.role === 'RIDER' ? r.driverId : r.riderId);
    const users = await this.users.getManyByIds(rides.flatMap((r) => otherOf(r) ?? []));
    const items = rides.map(
      (r): RideHistoryItem => ({
        id: r.id,
        status: r.status,
        pickupLandmark: r.pickupLandmark,
        dropLandmark: r.dropLandmark,
        pickup: { lat: r.pickupLat, lng: r.pickupLng },
        drop: { lat: r.dropLat, lng: r.dropLng },
        distanceMeters: r.distanceMeters,
        fare: r.finalFare ?? r.agreedFare,
        otherName: users.get(otherOf(r) ?? '')?.name ?? null,
        requestedAt: r.requestedAt.toISOString(),
        completedAt: r.completedAt?.toISOString() ?? null,
        cancelledAt: r.cancelledAt?.toISOString() ?? null,
        myRating: null,
      }),
    );
    return { items, nextCursor: rides.length === limit ? rides[rides.length - 1]!.id : null };
  }

  // ----------------------------------------------------------------- driver

  async markArrived(driverId: string, rideId: string): Promise<RideView> {
    const ride = await this.getAssignedRide(driverId, rideId);
    const updated = await this.transition(ride, 'arrive', {
      actor: { userId: driverId, role: 'DRIVER' },
      data: { arrivedAt: new Date() },
    });
    return this.toView(updated, { userId: driverId, role: 'DRIVER' });
  }

  /** The rider tells the driver their 4-digit code; this proves the right person got in. */
  async startTrip(driverId: string, rideId: string, otp: string): Promise<RideView> {
    const ride = await this.getAssignedRide(driverId, rideId);
    if (!canTransition('start', ride.status)) {
      throw new ConflictError(`Cannot start a ride that is ${ride.status}`, ErrorCode.INVALID_STATUS_TRANSITION);
    }
    const key = `trip-otp:${ride.id}`;
    const lock = await this.limiter.isBlocked(key, TRIP_OTP_MAX_ATTEMPTS);
    if (lock.blocked) throw new RateLimitedError(ErrorCode.RATE_LIMITED, 'Too many wrong codes, try again later', lock.retryAfterSeconds);
    if (ride.tripOtp !== otp) {
      await this.limiter.hit(key, TRIP_OTP_MAX_ATTEMPTS, TRIP_OTP_LOCK_SECONDS);
      throw new AppError(ErrorCode.TRIP_OTP_INVALID, 'Trip code does not match');
    }
    await this.limiter.reset(key);
    const updated = await this.transition(ride, 'start', {
      actor: { userId: driverId, role: 'DRIVER' },
      data: { startedAt: new Date() },
    });
    return this.toView(updated, { userId: driverId, role: 'DRIVER' });
  }

  async completeTrip(driverId: string, rideId: string): Promise<RideView> {
    const ride = await this.getAssignedRide(driverId, rideId);
    const fare = ride.agreedFare ?? 0;
    const commission = commissionFor(fare, await this.pricing.commissionPercent(ride.rideType));
    const updated = await this.transition(ride, 'complete', {
      actor: { userId: driverId, role: 'DRIVER' },
      data: { completedAt: new Date(), finalFare: fare, commissionAmount: commission },
      // Count the trip and charge AutoRide's commission — all in the same transaction.
      extra: async (tx) => {
        await this.riders.incrementTotalRides(ride.riderId, tx);
        await this.drivers.incrementTotalRides(driverId, tx);
        await this.wallet.chargeCommissionInTx(tx, driverId, ride.id, commission);
      },
    });
    return this.toView(updated, { userId: driverId, role: 'DRIVER' });
  }

  async driverTodayStats(driverId: string): Promise<{ rides: number; earnings: number }> {
    return this.rides.driverStatsSince(driverId, startOfTodayInNepal());
  }

  /** Earnings for the last `days` days (Nepal dates), including days with nothing. */
  async driverEarnings(driverId: string, days: number): Promise<EarningsSummary> {
    const dayMs = 24 * 3600 * 1000;
    const nepalOffsetMs = (5 * 60 + 45) * 60_000;
    const since = new Date(startOfTodayInNepal().getTime() - (days - 1) * dayMs);
    const rows = await this.rides.driverEarningsByDay(driverId, since);
    const byDay = new Map(rows.map((r) => [r.day, r]));

    const list = Array.from({ length: days }, (_, i) => {
      const date = new Date(since.getTime() + i * dayMs + nepalOffsetMs).toISOString().slice(0, 10);
      const row = byDay.get(date);
      return { date, rides: row?.rides ?? 0, earnings: row?.earnings ?? 0, commission: row?.commission ?? 0 };
    });
    const today = list[list.length - 1]!;
    return {
      days: list,
      totalRides: list.reduce((sum, d) => sum + d.rides, 0),
      totalEarnings: list.reduce((sum, d) => sum + d.earnings, 0),
      totalCommission: list.reduce((sum, d) => sum + d.commission, 0),
      today: { rides: today.rides, earnings: today.earnings, commission: today.commission },
    };
  }

  // ------------------------------------------------- used by bidding/matching

  async getById(rideId: string): Promise<Ride> {
    const ride = await this.rides.findById(rideId);
    if (!ride) throw new NotFoundError('Ride');
    return ride;
  }

  getManyByIds(ids: string[]): Promise<Ride[]> {
    return ids.length > 0 ? this.rides.findByIds(ids) : Promise.resolve([]);
  }

  /**
   * Called by the bidding module INSIDE its transaction when the rider accepts an
   * offer. Returns null if the ride is no longer open (someone else won the race).
   */
  assignDriverInTx(ride: Ride, driverId: string, agreedFare: number, tx: Tx): Promise<Ride | null> {
    return this.rides.transition(
      {
        rideId: ride.id,
        expectedStatus: 'BIDDING',
        to: RIDE_TRANSITIONS.assign.to,
        data: { driverId, agreedFare, assignedAt: new Date() },
        actorId: ride.riderId,
        actorRole: 'RIDER',
      },
      tx,
    );
  }

  // ------------------------------------------------- used by the payments module

  async setPaymentMethod(ride: Ride, method: 'CASH' | 'ESEWA' | 'KHALTI'): Promise<Ride> {
    const updated = await this.rides.setPaymentMethod(ride.id, method);
    await this.announceUpdate(updated);
    return updated;
  }

  /** Inside the payment's transaction: mark the ride paid (false if it already was). */
  markPaidInTx(tx: Tx, rideId: string, method: 'ESEWA' | 'KHALTI'): Promise<boolean> {
    return this.rides.markPaid(rideId, method, tx);
  }

  /** Something other than the status changed: send the new ride to both phones. */
  async announceUpdate(ride: Ride): Promise<void> {
    await this.events.publish('rides.updated', { rideId: ride.id, riderId: ride.riderId, driverId: ride.driverId });
  }

  /** Announce a change that happened inside someone else's transaction (after commit). */
  async announceStatus(ride: Ride, from: RideStatus | null): Promise<void> {
    await this.events.publish('rides.status-changed', {
      rideId: ride.id,
      riderId: ride.riderId,
      driverId: ride.driverId,
      from,
      to: ride.status,
    });
  }

  /** Matching: nobody made an offer (or the rider never chose one) in time. */
  async closeUnmatched(rideId: string, hadOffers: boolean): Promise<void> {
    const ride = await this.getById(rideId);
    if (ride.status !== 'BIDDING') return;
    await this.transition(ride, hadOffers ? 'expire' : 'noDriver', { actor: null }).catch((err: unknown) => {
      if (!(err instanceof ConflictError)) throw err; // rider accepted/cancelled at the same moment: fine
    });
  }

  // ------------------------------------------------------------------ admin

  async adminList(
    filter: Parameters<RidesRepository['adminList']>[0],
    limit: number,
    cursor?: string,
  ): Promise<Paginated<AdminRideListItem>> {
    const page = toPage(await this.rides.adminList(filter, limit, decodeCursor(cursor)), limit);
    return { items: await this.toAdminListItems(page.items), nextCursor: page.nextCursor };
  }

  async toAdminListItems(rides: Ride[]): Promise<AdminRideListItem[]> {
    const users = await this.users.getManyByIds(rides.flatMap((r) => [r.riderId, ...(r.driverId ? [r.driverId] : [])]));
    const person = (id: string) => ({ userId: id, name: users.get(id)?.name ?? null, phone: users.get(id)?.phone ?? '' });
    return rides.map((r) => ({
      id: r.id,
      status: r.status,
      rideType: r.rideType,
      seats: r.seats,
      requestedAt: r.requestedAt.toISOString(),
      pickupLandmark: r.pickupLandmark,
      dropLandmark: r.dropLandmark,
      distanceMeters: r.distanceMeters,
      fare: r.finalFare ?? r.agreedFare ?? r.riderOfferedFare,
      passenger: person(r.riderId),
      rider: r.driverId ? person(r.driverId) : null,
      cancelReason: r.cancelReason,
      cancelPenaltyFor: r.cancelPenaltyFor,
    }));
  }

  /** The ride as its passenger sees it (incl. trip code), plus the audit timeline. */
  async adminDetail(rideId: string) {
    const ride = await this.getById(rideId);
    const [view, history] = await Promise.all([
      this.toView(ride, { userId: ride.riderId, role: 'RIDER' }),
      this.rides.statusHistory(rideId),
    ]);
    return {
      ride: view,
      cancelPenaltyFor: ride.cancelPenaltyFor,
      timeline: history.map((h) => ({
        from: h.fromStatus,
        to: h.toStatus,
        actorRole: h.actorRole,
        reason: h.reason,
        at: h.createdAt.toISOString(),
      })),
    };
  }

  /** End a stuck ride. Frees both people and blames nobody. */
  async adminCancel(adminId: string, rideId: string, reason: string): Promise<void> {
    const ride = await this.getById(rideId);
    await this.transition(ride, 'adminCancel', {
      actor: { userId: adminId, role: 'ADMIN' },
      reason,
      data: { cancelledAt: new Date(), cancelReason: `admin: ${reason}`, cancelPenaltyFor: null },
    });
  }

  countActive(): Promise<number> {
    return this.rides.countActive();
  }

  /** Per-day numbers for the last `days` Nepal days (oldest first, today last). */
  async dayStats(days: number): Promise<AdminDayStats[]> {
    const dayMs = 24 * 3600 * 1000;
    const nepalOffsetMs = (5 * 60 + 45) * 60_000;
    const since = new Date(startOfTodayInNepal().getTime() - (days - 1) * dayMs);
    const byDay = new Map((await this.rides.dayStats(since)).map((r) => [r.day, r]));
    return Array.from({ length: days }, (_, i) => {
      const date = new Date(since.getTime() + i * dayMs + nepalOffsetMs).toISOString().slice(0, 10);
      const r = byDay.get(date);
      return {
        date,
        requested: r?.requested ?? 0,
        completed: r?.completed ?? 0,
        cancelled: r?.cancelled ?? 0,
        unmatched: r?.unmatched ?? 0,
        fares: r?.fares ?? 0,
        commission: r?.commission ?? 0,
        onlinePaid: r?.onlinePaid ?? 0,
      };
    });
  }

  /** Counted cancels in the last 24 h and any break, for one person on one side. */
  async cancelStatus(userId: string, side: 'RIDER' | 'DRIVER'): Promise<{ last24h: number; breakUntil: string | null }> {
    const times = await this.rides.countedCancelTimes(userId, side, new Date(Date.now() - 24 * 3600 * 1000));
    return { last24h: times.length, breakUntil: cooldownUntil(times)?.toISOString() ?? null };
  }

  async cancellationInsights(days: number): Promise<AdminCancellationInsights> {
    const since = new Date(Date.now() - days * 24 * 3600 * 1000);
    const dayAgo = new Date(Date.now() - 24 * 3600 * 1000);
    const [totals, byReason, top, recent] = await Promise.all([
      this.rides.cancelTotals(since),
      this.rides.cancelReasons(since),
      this.rides.countedCancelsByPerson(since, 1, 10),
      this.rides.countedCancelsByPerson(dayAgo, CANCEL_POLICY.maxLateCancelsPerDay, 50),
    ]);
    // On a break = enough counted cancels today AND the latest one less than 30 min ago.
    const onBreak = recent
      .map((r) => ({ ...r, until: new Date(r.latest.getTime() + CANCEL_POLICY.cooldownMinutes * 60_000) }))
      .filter((r) => r.until.getTime() > Date.now());
    const users = await this.users.getManyByIds([...top, ...onBreak].map((r) => r.userId));
    const person = (id: string) => ({ userId: id, name: users.get(id)?.name ?? null, phone: users.get(id)?.phone ?? '' });
    return {
      days,
      totals,
      byReason,
      top: top.map((r) => ({ ...person(r.userId), side: r.side, counted: r.counted })),
      onBreak: onBreak.map((r) => ({ ...person(r.userId), side: r.side, until: r.until.toISOString() })),
    };
  }

  // ------------------------------------------------------------------ views

  /** Is this user the ride's rider or its driver? (A person can have both roles.) */
  async resolveViewer(rideId: string, userId: string): Promise<Viewer> {
    const ride = await this.getById(rideId);
    if (ride.riderId === userId) return { userId, role: 'RIDER' };
    if (ride.driverId === userId) return { userId, role: 'DRIVER' };
    throw new ForbiddenError(ErrorCode.FORBIDDEN, 'Not your ride');
  }

  async getView(rideId: string, viewer: Viewer): Promise<RideView> {
    const ride = await this.getById(rideId);
    this.assertParticipant(ride, viewer);
    return this.toView(ride, viewer);
  }

  /** Every live ride of a rider (several when carrying shared passengers). Passengers have at most one. */
  async getActiveAll(viewer: Viewer): Promise<RideView[]> {
    const rides =
      viewer.role === 'DRIVER'
        ? await this.rides.findAllActiveForDriver(viewer.userId)
        : [await this.rides.findActiveForRider(viewer.userId)].flatMap((r) => (r ? [r] : []));
    return Promise.all(rides.map((r) => this.toView(r, viewer)));
  }

  /** riderId -> their live shared rides (matching uses this to fill autos). */
  async activeSharedByDriver(driverIds: string[]): Promise<Map<string, Ride[]>> {
    const map = new Map<string, Ride[]>();
    for (const r of await this.rides.findActiveSharedForDrivers(driverIds)) {
      if (!r.driverId) continue;
      map.set(r.driverId, [...(map.get(r.driverId) ?? []), r]);
    }
    return map;
  }

  async getActive(viewer: Viewer): Promise<RideView | null> {
    const ride =
      viewer.role === 'RIDER'
        ? await this.rides.findActiveForRider(viewer.userId)
        : await this.rides.findActiveForDriver(viewer.userId);
    return ride ? this.toView(ride, viewer) : null;
  }

  /** Builds what an app shows. Sensitive fields depend on who is looking. */
  async toView(ride: Ride, viewer: Viewer): Promise<RideView> {
    const assigned = ride.driverId !== null;
    const [riderUser, riderRatings, driverInfo, pool] = await Promise.all([
      this.users.getById(ride.riderId),
      this.riders.getRatings([ride.riderId]),
      ride.driverId ? this.drivers.getPublicInfo([ride.driverId]) : Promise.resolve(new Map()),
      this.poolOf(ride),
    ]);
    const isRider = viewer.role === 'RIDER';
    const iso = (d: Date | null) => d?.toISOString() ?? null;

    return {
      id: ride.id,
      status: ride.status,
      rideType: ride.rideType,
      seats: ride.seats,
      pool,
      payment: { method: ride.paymentMethod, paid: ride.paidAt !== null, paidAt: iso(ride.paidAt) },
      commission: isRider ? null : ride.commissionAmount,
      pickup: { lat: ride.pickupLat, lng: ride.pickupLng, landmark: ride.pickupLandmark },
      drop: { lat: ride.dropLat, lng: ride.dropLng, landmark: ride.dropLandmark },
      distanceMeters: ride.distanceMeters,
      durationSeconds: ride.durationSeconds,
      suggestedFare: ride.suggestedFare,
      offeredFare: ride.riderOfferedFare,
      agreedFare: ride.agreedFare,
      minFare: ride.minFare,
      maxFare: ride.maxFare,
      // Only the rider ever sees the code, and only once a driver is coming.
      tripOtp: isRider && assigned ? ride.tripOtp : null,
      rider: {
        userId: ride.riderId,
        name: riderUser.name,
        // The driver gets the rider's phone only after being assigned.
        phone: isRider || assigned ? riderUser.phone : null,
        rating: riderRatings.get(ride.riderId) ?? 5,
      },
      driver: ride.driverId ? (driverInfo.get(ride.driverId) ?? null) : null,
      requestedAt: ride.requestedAt.toISOString(),
      expiresAt: iso(ride.expiresAt),
      assignedAt: iso(ride.assignedAt),
      arrivedAt: iso(ride.arrivedAt),
      startedAt: iso(ride.startedAt),
      completedAt: iso(ride.completedAt),
      cancelledAt: iso(ride.cancelledAt),
      cancelReason: ride.cancelReason,
    };
  }

  // ---------------------------------------------------------------- helpers

  /** Who else is in the auto (live shared rides only). */
  private async poolOf(ride: Ride): Promise<RidePool | null> {
    if (ride.rideType !== 'SHARED' || !ride.driverId || !ACTIVE_RIDE_STATUSES.includes(ride.status)) return null;
    const [shared, seats] = await Promise.all([
      this.rides.findActiveSharedForDrivers([ride.driverId]),
      this.drivers.getSeatState([ride.driverId]),
    ]);
    return {
      passengers: shared.length,
      seatsTaken: shared.reduce((n, r) => n + r.seats, 0),
      seatsTotal: seats.get(ride.driverId)?.seatsTotal ?? 4,
    };
  }

  /**
   * The one place where a ride changes status: check the rule, update with an
   * optimistic lock, free the rider/driver if the ride ended, then announce it.
   */
  private async transition(
    ride: Ride,
    action: RideAction,
    options: {
      actor: Actor | null;
      reason?: string | null;
      data?: Parameters<RidesRepository['transition']>[0]['data'];
      extra?: (tx: Tx) => Promise<void>;
    },
  ): Promise<Ride> {
    const rule = RIDE_TRANSITIONS[action];
    if (!rule.from.includes(ride.status)) {
      throw new ConflictError(`Cannot ${action} a ride that is ${ride.status}`, ErrorCode.INVALID_STATUS_TRANSITION);
    }

    const updated = await this.transactions.run(async (tx) => {
      const result = await this.rides.transition(
        {
          rideId: ride.id,
          expectedStatus: ride.status,
          to: rule.to,
          ...(options.data ? { data: options.data } : {}),
          actorId: options.actor?.userId ?? null,
          actorRole: options.actor?.role ?? null,
          reason: options.reason ?? null,
        },
        tx,
      );
      if (!result) {
        throw new ConflictError('The ride changed, please refresh', ErrorCode.INVALID_STATUS_TRANSITION);
      }
      if (TERMINAL_STATUSES.includes(rule.to)) {
        await this.riders.releaseActiveRide(ride.riderId, ride.id, tx);
        if (ride.driverId) {
          if (ride.rideType === 'SHARED') await this.drivers.releaseSharedSeats(ride.driverId, ride.seats, tx);
          else await this.drivers.releaseCurrentRide(ride.driverId, ride.id, tx);
        }
      }
      await options.extra?.(tx);
      return result;
    });

    await this.announceStatus(updated, ride.status);
    return updated;
  }

  private assertParticipant(ride: Ride, viewer: Viewer): void {
    const ok = viewer.role === 'RIDER' ? ride.riderId === viewer.userId : ride.driverId === viewer.userId;
    if (!ok) throw new ForbiddenError(ErrorCode.FORBIDDEN, 'Not your ride');
  }

  private async getAssignedRide(driverId: string, rideId: string): Promise<Ride> {
    const ride = await this.getById(rideId);
    this.assertParticipant(ride, { userId: driverId, role: 'DRIVER' });
    return ride;
  }
}
