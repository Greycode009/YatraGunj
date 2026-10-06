/**
 * Ride status rules — enforced ONLY on the server (apps just display the status).
 *
 *   BIDDING ──rider accepts an offer──> DRIVER_ARRIVING ──driver "Arrived"──> ARRIVED
 *      │                                       │                               │
 *      │ no offers / time up                   │ cancel (rider or driver)       │ driver enters rider's 4-digit code
 *      v                                       v                               v
 *   NO_DRIVER_FOUND / EXPIRED          CANCELLED_BY_*                     IN_PROGRESS ──"End trip"──> COMPLETED
 *
 * REQUESTED and DRIVER_ASSIGNED exist in the enum but are passed through instantly
 * today (a request starts bidding immediately; an accepted driver is "arriving").
 */
import { randomInt } from 'node:crypto';
import type { RideStatus } from '@autoride/types';

export type RideAction =
  | 'assign'
  | 'arrive'
  | 'start'
  | 'complete'
  | 'riderCancel'
  | 'driverCancel'
  | 'adminCancel'
  | 'noDriver'
  | 'expire';

export const RIDE_TRANSITIONS: Record<RideAction, { from: RideStatus[]; to: RideStatus }> = {
  assign: { from: ['BIDDING'], to: 'DRIVER_ARRIVING' },
  arrive: { from: ['DRIVER_ASSIGNED', 'DRIVER_ARRIVING'], to: 'ARRIVED' },
  start: { from: ['ARRIVED'], to: 'IN_PROGRESS' },
  complete: { from: ['IN_PROGRESS'], to: 'COMPLETED' },
  // A rider can cancel until the trip starts; a driver only after accepting.
  riderCancel: { from: ['REQUESTED', 'BIDDING', 'DRIVER_ASSIGNED', 'DRIVER_ARRIVING', 'ARRIVED'], to: 'CANCELLED_BY_RIDER' },
  driverCancel: { from: ['DRIVER_ASSIGNED', 'DRIVER_ARRIVING', 'ARRIVED'], to: 'CANCELLED_BY_DRIVER' },
  // An admin can end any live ride that is stuck (e.g. a phone died mid-trip).
  adminCancel: {
    from: ['REQUESTED', 'BIDDING', 'DRIVER_ASSIGNED', 'DRIVER_ARRIVING', 'ARRIVED', 'IN_PROGRESS'],
    to: 'CANCELLED_BY_ADMIN',
  },
  noDriver: { from: ['BIDDING'], to: 'NO_DRIVER_FOUND' },
  expire: { from: ['BIDDING'], to: 'EXPIRED' },
};

/** Finished rides: the rider and driver become free again. */
export const TERMINAL_STATUSES: RideStatus[] = [
  'COMPLETED',
  'CANCELLED_BY_RIDER',
  'CANCELLED_BY_DRIVER',
  'CANCELLED_BY_ADMIN',
  'NO_DRIVER_FOUND',
  'EXPIRED',
];

export function canTransition(action: RideAction, current: RideStatus): boolean {
  return RIDE_TRANSITIONS[action].from.includes(current);
}

/** How long a rider waits for offers before the request expires. */
export const BIDDING_WINDOW_SECONDS = 180;

/** 4-digit start code. Crypto-random: it must not be guessable. */
export function generateTripOtp(random: () => number = () => randomInt(0, 10_000) / 10_000): string {
  return String(Math.floor(random() * 10_000)).padStart(4, '0');
}

/** Wrong trip codes allowed per ride before a 10-minute lock (stops guessing all 10,000). */
export const TRIP_OTP_MAX_ATTEMPTS = 5;
export const TRIP_OTP_LOCK_SECONDS = 600;

/** Start of "today" in Nepal time (UTC+5:45), as a UTC Date — for daily earnings. */
export function startOfTodayInNepal(now: Date = new Date()): Date {
  const offsetMs = (5 * 60 + 45) * 60_000;
  const nepalNow = new Date(now.getTime() + offsetMs);
  const nepalMidnight = Date.UTC(nepalNow.getUTCFullYear(), nepalNow.getUTCMonth(), nepalNow.getUTCDate());
  return new Date(nepalMidnight - offsetMs);
}
