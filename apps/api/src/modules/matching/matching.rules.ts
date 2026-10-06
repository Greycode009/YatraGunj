/**
 * How we look for autos (inDrive style): the request is sent to a few of the
 * NEAREST free drivers at once, and every 15 s we widen the circle.
 *
 *   wave 0:  up to 5 drivers within 1.5 km
 *   wave 1:  up to 8 more within 3 km
 *   wave 2:  up to 12 more within 5 km   (Nepalgunj is small)
 *
 * Each driver has RESPONSE_SECONDS to accept or counter-offer.
 */
import type { NearbyDriver } from '@autoride/types';

export const RESPONSE_SECONDS = 15;

export const WAVES: ReadonlyArray<{ radiusMeters: number; maxDrivers: number }> = [
  { radiusMeters: 1500, maxDrivers: 5 },
  { radiusMeters: 3000, maxDrivers: 8 },
  { radiusMeters: 5000, maxDrivers: 12 },
];

/** Nearest first, skipping drivers already asked, busy drivers, and the rider themself. */
export function pickDrivers(nearby: NearbyDriver[], exclude: Set<string>, max: number): NearbyDriver[] {
  return nearby
    .filter((d) => !exclude.has(d.userId))
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
    .slice(0, max);
}

/** Rough ETA: ~1.3x straight-line distance at ~15 km/h (town traffic). */
export function etaSecondsFromDistance(distanceMeters: number): number {
  return Math.round((distanceMeters * 1.3) / (15_000 / 3600));
}
