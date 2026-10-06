/**
 * Shared rides: may this new passenger join an auto that already carries
 * shared passengers? (Pure functions — easy to test and to tune.)
 *
 *   1. the auto has enough free seats
 *   2. the new pickup is close to the auto (≤ 1.5 km)
 *   3. the new trip goes roughly the same way as every passenger already
 *      on board (direction difference ≤ 50°)
 *
 * An empty auto (no shared passengers yet) can take any shared request.
 */
import { type LatLng, SHARED_RIDE } from '@autoride/types';
import { haversineMeters } from '../../infrastructure/maps/maps';

/** Compass direction from a to b, 0–360° (0 = north, 90 = east). */
export function bearingDegrees(a: LatLng, b: LatLng): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const y = Math.sin(toRad(b.lng - a.lng)) * Math.cos(toRad(b.lat));
  const x = Math.cos(toRad(a.lat)) * Math.sin(toRad(b.lat)) - Math.sin(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.cos(toRad(b.lng - a.lng));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** Smallest difference between two directions (0–180°). */
export function directionDiff(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

export interface PoolState {
  /** where the auto is now */
  position: LatLng;
  seatsTotal: number;
  seatsInUse: number;
  /** drop points of the passengers already booked on this auto */
  drops: LatLng[];
}

export function canJoinPool(pool: PoolState, request: { pickup: LatLng; drop: LatLng; seats: number }): boolean {
  if (pool.seatsInUse + request.seats > pool.seatsTotal) return false;
  if (pool.drops.length === 0) return true; // empty auto: anything goes

  if (haversineMeters(pool.position, request.pickup) > SHARED_RIDE.joinRadiusMeters) return false;

  const newDirection = bearingDegrees(request.pickup, request.drop);
  return pool.drops.every((drop) => {
    // A passenger about to get off (< 300 m) doesn't decide the direction any more.
    if (haversineMeters(pool.position, drop) < 300) return true;
    return directionDiff(bearingDegrees(pool.position, drop), newDirection) <= SHARED_RIDE.maxDirectionDiffDegrees;
  });
}
