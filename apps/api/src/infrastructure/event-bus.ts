/**
 * Domain events: how modules react to each other WITHOUT importing each other.
 *
 *   usersService:  await eventBus.publish('users.registered', { userId, role })
 *   riders module: eventBus.subscribe('users.registered', async (payload) => { ... })
 *
 * Today this runs in-process. Later it can be swapped for BullMQ / Redis Streams
 * (so events survive crashes or go to another service) by changing only this file.
 * That's why payloads must be plain JSON (ids, strings, numbers).
 */
import type { RideStatus } from '@autoride/types';
import { logger } from './logger';

/** Every event name and its payload type. Add new events here. */
export interface EventMap {
  'users.registered': { userId: string; phone: string; role: 'RIDER' | 'DRIVER' };
  'users.role-added': { userId: string; role: 'RIDER' | 'DRIVER' };
  'users.blocked': { userId: string; adminId: string; reason: string };
  'users.unblocked': { userId: string; adminId: string };
  'drivers.submitted': { userId: string; driverProfileId: string };
  'drivers.approved': { userId: string; driverProfileId: string; adminId: string };
  'drivers.rejected': { userId: string; driverProfileId: string; adminId: string; reason: string };
  'drivers.suspended': { userId: string; driverProfileId: string; adminId: string; reason: string };
  'drivers.reinstated': { userId: string; driverProfileId: string; adminId: string };
  /** A rider created a request -> matching starts looking for autos. */
  'rides.requested': { rideId: string; riderId: string };
  /** Any status change (assign, arrive, start, complete, cancel, expire…). */
  'rides.status-changed': {
    rideId: string;
    riderId: string;
    driverId: string | null;
    from: RideStatus | null;
    to: RideStatus;
  };
  /** Something other than the status changed (e.g. payment) -> apps get the new ride. */
  'rides.updated': { rideId: string; riderId: string; driverId: string | null };
  /** An online payment went through. */
  'payments.completed': { paymentId: string; purpose: 'RIDE_FARE' | 'RIDER_DUES'; payerId: string; rideId: string | null; amount: number };
  /** Someone was rated -> their profile's average is recalculated. */
  'ratings.created': { rideId: string; rateeId: string; rateeRole: 'RIDER' | 'DRIVER'; score: number };
  /** Matching offered a ride to these riders (code: drivers). */
  'matching.dispatched': { rideId: string; offeredFare: number; drivers: Array<{ driverId: string; pickupDistanceMeters: number }> };
  /** A rider made (or changed) an offer on a passenger's request. */
  'bidding.offer-placed': { rideId: string; riderId: string; driverId: string; amount: number };
  /** Someone pressed SOS. */
  'safety.sos-raised': { sosId: string; userId: string; rideId: string | null };
  'location.driver-online': { userId: string };
  'location.driver-offline': { userId: string; reason: 'manual' | 'stale' | 'suspended' };
}
export type EventName = keyof EventMap;
type Handler<E extends EventName> = (payload: EventMap[E]) => Promise<void> | void;

export class EventBus {
  private readonly handlers = new Map<EventName, Array<Handler<EventName>>>();

  subscribe<E extends EventName>(event: E, handler: Handler<E>): void {
    const list = this.handlers.get(event) ?? [];
    list.push(handler as Handler<EventName>);
    this.handlers.set(event, list);
  }

  /**
   * Runs all handlers and waits for them. A failing handler is logged but never
   * fails the caller — e.g. a broken notification must not cancel a ride.
   */
  async publish<E extends EventName>(event: E, payload: EventMap[E]): Promise<void> {
    const list = this.handlers.get(event) ?? [];
    const results = await Promise.allSettled(list.map((handler) => handler(payload)));
    for (const result of results) {
      if (result.status === 'rejected') {
        logger.error({ err: result.reason, event }, 'event handler failed');
      }
    }
  }
}
