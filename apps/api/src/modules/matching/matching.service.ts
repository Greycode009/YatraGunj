/**
 * Finds autos for a ride and sends them the request.
 *
 *   rides.requested ──> wave 0 now, then a job every 15 s for the next wave
 *   after the last wave: no offers at all  -> NO_DRIVER_FOUND
 *   at the ride's expiry (3 min): still not accepted -> EXPIRED
 *
 * The timers are BullMQ jobs (survive restarts, run once even with many servers).
 */
import type { Ride } from '@prisma/client';
import { type RideRequestForDriver, SocketEvents, SocketRooms } from '@autoride/types';
import type { EventBus } from '../../infrastructure/event-bus';
import { logger } from '../../infrastructure/logger';
import { type JobScheduler, QueueName } from '../../infrastructure/queue';
import type { Realtime } from '../../infrastructure/socket';
import type { DriversService } from '../drivers/drivers.service';
import type { LocationService } from '../location/location.service';
import type { RidesService } from '../rides/rides.service';
import { pickDrivers, RESPONSE_SECONDS, WAVES } from './matching.rules';
import { canJoinPool } from './shared.rules';
import type { DispatchInfo, MatchingStore } from './matching.store';

export const MatchingJobs = {
  DISPATCH_WAVE: 'dispatch-wave',
  FINAL_CHECK: 'final-check',
  EXPIRE_RIDE: 'expire-ride',
} as const;

export class MatchingService {
  constructor(
    private readonly store: MatchingStore,
    private readonly rides: RidesService,
    private readonly location: LocationService,
    private readonly drivers: DriversService,
    private readonly realtime: Realtime,
    private readonly scheduler: JobScheduler,
    private readonly events: EventBus,
  ) {}

  async startMatching(rideId: string): Promise<void> {
    const ride = await this.rides.getById(rideId);
    if (ride.expiresAt) {
      await this.scheduler.schedule(
        QueueName.MATCHING,
        MatchingJobs.EXPIRE_RIDE,
        { rideId },
        ride.expiresAt.getTime() - Date.now(),
        `expire:${rideId}`,
      );
    }
    await this.dispatchWave(rideId, 0);
  }

  /** Offer the ride to the next group of nearby free drivers. Returns who was asked. */
  async dispatchWave(rideId: string, wave: number): Promise<string[]> {
    const ride = await this.rides.getById(rideId);
    const config = WAVES[wave];
    if (ride.status !== 'BIDDING' || !config) return [];

    const nearby = await this.location.findNearby(ride.pickupLat, ride.pickupLng, config.radiusMeters, 50);
    const alreadyAsked = new Set(await this.store.dispatchedDriverIds(rideId));
    const unavailable =
      ride.rideType === 'SHARED'
        ? await this.unableToShare(ride, nearby)
        : await this.drivers.findBusyUserIds(nearby.map((d) => d.userId));
    const exclude = new Set([...alreadyAsked, ...unavailable, ride.riderId]);
    const chosen = pickDrivers(nearby, exclude, config.maxDrivers);

    const respondBy = Date.now() + RESPONSE_SECONDS * 1000;
    await this.store.recordDispatch(
      rideId,
      ride.expiresAt?.getTime() ?? respondBy,
      chosen.map((d) => ({ driverId: d.userId, respondBy, pickupDistanceMeters: d.distanceMeters })),
    );

    if (chosen.length > 0) {
      // Same ride for everyone: build the card once, then only the distance differs per rider.
      const base = await this.buildRequest(ride, chosen[0]!.userId, { respondBy, pickupDistanceMeters: 0 });
      for (const driver of chosen) {
        this.realtime.emitToRoom(SocketRooms.driver(driver.userId), SocketEvents.RIDE_REQUEST, {
          ...base,
          pickupDistanceMeters: driver.distanceMeters,
        });
      }
    }
    logger.info({ rideId, wave, asked: chosen.length, radius: config.radiusMeters }, 'ride dispatched');
    if (chosen.length > 0) {
      // e.g. push notifications for riders whose app is in the background
      await this.events.publish('matching.dispatched', {
        rideId,
        offeredFare: ride.riderOfferedFare ?? ride.suggestedFare,
        drivers: chosen.map((d) => ({ driverId: d.userId, pickupDistanceMeters: d.distanceMeters })),
      });
    }

    // Schedule the next step 15 s from now.
    const isLastWave = wave >= WAVES.length - 1;
    await this.scheduler.schedule(
      QueueName.MATCHING,
      isLastWave ? MatchingJobs.FINAL_CHECK : MatchingJobs.DISPATCH_WAVE,
      isLastWave ? { rideId } : { rideId, wave: wave + 1 },
      RESPONSE_SECONDS * 1000,
      isLastWave ? `final:${rideId}` : `wave:${rideId}:${wave + 1}`,
    );
    return chosen.map((d) => d.userId);
  }

  /** After the last wave: if nobody offered anything, tell the rider now (don't wait 3 min). */
  async finalCheck(rideId: string): Promise<void> {
    if ((await this.store.offerCount(rideId)) === 0) {
      await this.rides.closeUnmatched(rideId, false);
    }
  }

  /** Bidding window over: the rider didn't pick any offer in time. */
  async expireRide(rideId: string): Promise<void> {
    await this.rides.closeUnmatched(rideId, (await this.store.offerCount(rideId)) > 0);
  }

  /** The ride left BIDDING (assigned/cancelled/expired): clear it from drivers' screens. */
  async onRideClosed(rideId: string, assignedDriverId: string | null): Promise<void> {
    const asked = await this.store.dispatchedDriverIds(rideId);
    await this.store.removeRequestFromAll(rideId, asked);
    for (const driverId of asked) {
      if (driverId === assignedDriverId) continue;
      this.realtime.emitToRoom(SocketRooms.driver(driverId), SocketEvents.RIDE_REQUEST_CLOSED, { rideId });
    }
  }

  /**
   * Shared request: riders who CAN'T take it — on a private ride, not enough
   * free seats, or already carrying passengers going another way.
   */
  private async unableToShare(ride: Ride, nearby: Array<{ userId: string; lat: number; lng: number }>): Promise<Set<string>> {
    const ids = nearby.map((d) => d.userId);
    const [seatState, pools] = await Promise.all([this.drivers.getSeatState(ids), this.rides.activeSharedByDriver(ids)]);
    const request = { pickup: { lat: ride.pickupLat, lng: ride.pickupLng }, drop: { lat: ride.dropLat, lng: ride.dropLng }, seats: ride.seats };
    const unable = new Set<string>();
    for (const d of nearby) {
      const seats = seatState.get(d.userId);
      const pool = pools.get(d.userId) ?? [];
      const ok =
        seats !== undefined &&
        !seats.onPrivateRide &&
        canJoinPool(
          {
            position: { lat: d.lat, lng: d.lng },
            seatsTotal: seats.seatsTotal,
            seatsInUse: seats.seatsInUse,
            drops: pool.map((r) => ({ lat: r.dropLat, lng: r.dropLng })),
          },
          request,
        );
      if (!ok) unable.add(d.userId);
    }
    return unable;
  }

  // ----- used by the bidding module -----

  getDispatch(rideId: string, driverId: string): Promise<DispatchInfo | null> {
    return this.store.getDispatch(rideId, driverId);
  }

  recordOffer(rideId: string): Promise<void> {
    return this.store.incrementOffers(rideId);
  }

  openRideIdsForDriver(driverId: string): Promise<string[]> {
    return this.store.openRideIdsForDriver(driverId);
  }

  removeRequest(driverId: string, rideId: string): Promise<void> {
    return this.store.removeRequest(driverId, rideId);
  }

  async buildRequest(
    ride: Ride,
    driverId: string,
    dispatch: DispatchInfo,
    myBid: RideRequestForDriver['myBid'] = null,
  ): Promise<RideRequestForDriver> {
    const view = await this.rides.toView(ride, { userId: driverId, role: 'DRIVER' });
    return {
      rideId: ride.id,
      rideType: ride.rideType,
      seats: ride.seats,
      pickup: view.pickup,
      drop: view.drop,
      distanceMeters: ride.distanceMeters,
      durationSeconds: ride.durationSeconds,
      pickupDistanceMeters: dispatch.pickupDistanceMeters,
      offeredFare: ride.riderOfferedFare ?? ride.suggestedFare,
      suggestedFare: ride.suggestedFare,
      minFare: ride.minFare,
      maxFare: ride.maxFare,
      riderName: view.rider?.name ?? null,
      riderRating: view.rider?.rating ?? 5,
      respondBy: new Date(dispatch.respondBy).toISOString(),
      myBid,
    };
  }
}
