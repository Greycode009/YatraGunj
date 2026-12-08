/**
 * Driver online/offline + GPS ingest + "who is near this point".
 *
 * Hot path (every few seconds per online driver): ingest() -> Redis only.
 * Background jobs (location.jobs.ts):
 *   - flushSamples():  queued samples -> Postgres in bulk (trip history)
 *   - cleanupStale():  drivers whose GPS stopped for 90s -> set offline
 */
import {
  DRIVER_STALE_AFTER_SECONDS,
  type DriverLocationUpdate,
  type DriverOnlineStatus,
  ErrorCode,
  type LocationPoint,
  type NearbyDriver,
  SocketEvents,
  SocketRooms,
} from '@autoride/types';
import type { Realtime } from '../../infrastructure/socket';
import { ConflictError, ForbiddenError } from '../../common/errors';
import type { EventBus } from '../../infrastructure/event-bus';
import { logger } from '../../infrastructure/logger';
import type { DriversService } from '../drivers/drivers.service';
import type { LocationRepository } from './location.repository';
import type { LiveLocation, LocationStore } from './location.store';

/** Readings less accurate than this don't move the driver on the map. */
const MAX_USABLE_ACCURACY_METERS = 150;

export { DRIVER_STALE_AFTER_SECONDS };

export class LocationService {
  constructor(
    private readonly store: LocationStore,
    private readonly repository: LocationRepository,
    private readonly drivers: DriversService,
    private readonly events: EventBus,
    private readonly realtime: Realtime,
    /** payments module: riders who owe too much can't go online */
    private readonly wallet: { assertCanTakeRides(userId: string): Promise<void> },
  ) {}

  async goOnline(userId: string, point: { lat: number; lng: number; accuracy?: number | undefined }): Promise<DriverOnlineStatus> {
    if (!(await this.drivers.canGoOnline(userId))) {
      throw new ForbiddenError(ErrorCode.DRIVER_NOT_APPROVED, 'Driver must be approved and have a vehicle');
    }
    await this.wallet.assertCanTakeRides(userId);
    const live: LiveLocation = {
      lat: point.lat,
      lng: point.lng,
      heading: null,
      speed: null,
      accuracy: point.accuracy ?? null,
      recordedAt: new Date().toISOString(),
    };
    await this.store.setOnline(userId, live);
    await this.drivers.setOnlineFlag([userId], true);
    await this.events.publish('location.driver-online', { userId });
    return { online: true, lastPingAt: live.recordedAt };
  }

  async goOffline(userId: string, reason: 'manual' | 'suspended' = 'manual'): Promise<DriverOnlineStatus> {
    await this.store.setOffline([userId]);
    await this.drivers.setOnlineFlag([userId], false);
    await this.events.publish('location.driver-offline', { userId, reason });
    return { online: false, lastPingAt: null };
  }

  /** Latest position of an online driver, or null if offline. */
  async getDriverPosition(userId: string): Promise<{ lat: number; lng: number } | null> {
    if (!(await this.store.isOnline(userId))) return null;
    const live = await this.store.getLive(userId);
    return live ? { lat: live.lat, lng: live.lng } : null;
  }

  async getStatus(userId: string): Promise<DriverOnlineStatus> {
    if (!(await this.store.isOnline(userId))) return { online: false, lastPingAt: null };
    const live = await this.store.getLive(userId);
    return { online: true, lastPingAt: live?.recordedAt ?? null };
  }

  /**
   * GPS points from the driver app (a batch, oldest -> newest is not guaranteed).
   * Only the NEWEST point moves the driver; one sample may be kept for history.
   */
  async ingest(userId: string, points: LocationPoint[]): Promise<{ accepted: number }> {
    if (!(await this.store.isOnline(userId))) {
      // The app should stop sending and show "you are offline".
      throw new ConflictError('Driver is offline', ErrorCode.DRIVER_OFFLINE);
    }

    const now = Date.now();
    const cleaned = points
      .map((p) => ({ ...p, time: Math.min(new Date(p.recordedAt).getTime(), now) })) // phone clock may run ahead
      .filter((p) => Number.isFinite(p.time))
      .sort((a, b) => b.time - a.time);
    const newest = cleaned.find((p) => (p.accuracy ?? 0) <= MAX_USABLE_ACCURACY_METERS);

    if (!newest) {
      await this.store.touch(userId); // phone is alive, GPS just poor right now
      return { accepted: 0 };
    }

    const current = await this.store.getLive(userId);
    const live: LiveLocation = {
      lat: newest.lat,
      lng: newest.lng,
      heading: newest.heading ?? null,
      speed: newest.speed ?? null,
      accuracy: newest.accuracy ?? null,
      recordedAt: new Date(newest.time).toISOString(),
    };

    if (current && new Date(current.recordedAt).getTime() > newest.time) {
      // A delayed batch arrived after a newer one: don't move the driver backwards.
      await this.store.touch(userId);
    } else {
      await this.store.updateLive(userId, live);
      const rideIds = await this.store.getDriverRides(userId);
      await this.store.pushSampleThrottled({ userId, rideId: rideIds[0] ?? null, ...live });
      // On a ride: every passenger in the auto watches it move.
      for (const rideId of rideIds) this.broadcastToRide(rideId, live);
    }
    return { accepted: cleaned.length };
  }

  // ----- live tracking during a ride (driven by ride events, see location.listeners.ts) -----

  async startRideTracking(driverId: string, rideId: string): Promise<void> {
    await this.store.addDriverRide(driverId, rideId);
    // Send the current position right away so the rider sees the auto immediately.
    const live = await this.store.getLive(driverId);
    if (live) this.broadcastToRide(rideId, live);
  }

  stopRideTracking(driverId: string, rideId: string): Promise<void> {
    return this.store.removeDriverRide(driverId, rideId);
  }

  private broadcastToRide(rideId: string, live: LiveLocation): void {
    const update: DriverLocationUpdate = {
      rideId,
      lat: live.lat,
      lng: live.lng,
      heading: live.heading,
      updatedAt: live.recordedAt,
    };
    this.realtime.emitToRoom(SocketRooms.ride(rideId), SocketEvents.DRIVER_LOCATION, update);
  }

  /** Online drivers near a point, nearest first. Used by matching (phase 4) and the admin map. */
  async findNearby(lat: number, lng: number, radiusMeters: number, limit = 20): Promise<NearbyDriver[]> {
    const hits = await this.store.searchNearby(lat, lng, radiusMeters, limit);
    const live = await this.store.getLiveMany(hits.map((h) => h.userId));
    return hits
      .filter((h) => live.has(h.userId)) // skip drivers that just went stale
      .map((h) => {
        const l = live.get(h.userId)!;
        return {
          userId: h.userId,
          distanceMeters: h.distanceMeters,
          lat: l.lat,
          lng: l.lng,
          heading: l.heading,
          updatedAt: l.recordedAt,
        };
      });
  }

  countOnline(): Promise<number> {
    return this.store.countOnline();
  }

  /** Job: move queued GPS samples into Postgres in bulk. Returns how many were saved. */
  async flushSamples(batchSize = 500): Promise<number> {
    const samples = await this.store.popSamples(batchSize);
    if (samples.length === 0) return 0;
    try {
      await this.repository.insertSamples(samples);
      // Newest sample per driver -> driver_profiles.lastLocation
      const latest = new Map<string, (typeof samples)[number]>();
      for (const s of samples) {
        const prev = latest.get(s.userId);
        if (!prev || prev.recordedAt < s.recordedAt) latest.set(s.userId, s);
      }
      await this.drivers.updateLastLocations(
        [...latest.values()].map((s) => ({ userId: s.userId, lat: s.lat, lng: s.lng, at: s.recordedAt })),
      );
      return samples.length;
    } catch (err: unknown) {
      await this.store.requeueSamples(samples);
      throw err;
    }
  }

  /**
   * Job: drivers whose phone stopped sending GPS are set offline. Returns their ids.
   * Drivers on a ride are left online: a dead zone mid-trip must not stop their tracking
   * for the rest of the ride (the phone catches up when signal returns).
   */
  async cleanupStale(): Promise<string[]> {
    const silent = await this.store.findStale(await this.store.listOnlineDriverIds());
    const onRide = await Promise.all(silent.map(async (userId) => (await this.store.getDriverRides(userId)).length > 0));
    const stale = silent.filter((_, i) => !onRide[i]);
    if (stale.length === 0) return [];
    await this.store.setOffline(stale);
    await this.drivers.setOnlineFlag(stale, false);
    for (const userId of stale) {
      await this.events.publish('location.driver-offline', { userId, reason: 'stale' });
    }
    logger.info({ count: stale.length }, 'stale drivers set offline');
    return stale;
  }
}
