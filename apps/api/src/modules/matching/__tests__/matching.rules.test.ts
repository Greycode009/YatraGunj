import type { NearbyDriver } from '@autoride/types';
import { etaSecondsFromDistance, pickDrivers, WAVES } from '../matching.rules';

const driver = (userId: string, distanceMeters: number): NearbyDriver => ({
  userId,
  distanceMeters,
  lat: 28,
  lng: 81,
  heading: null,
  updatedAt: new Date().toISOString(),
});

describe('pickDrivers', () => {
  const nearby = [driver('far', 1400), driver('near', 100), driver('mid', 600), driver('busy', 50), driver('asked', 200)];

  it('picks the nearest drivers first', () => {
    expect(pickDrivers(nearby, new Set(), 2).map((d) => d.userId)).toEqual(['busy', 'near']);
  });

  it('skips busy drivers, drivers already asked, and the rider', () => {
    expect(pickDrivers(nearby, new Set(['busy', 'asked']), 10).map((d) => d.userId)).toEqual(['near', 'mid', 'far']);
  });
});

describe('waves', () => {
  it('widens 1.5 km -> 3 km -> 5 km', () => {
    expect(WAVES.map((w) => w.radiusMeters)).toEqual([1500, 3000, 5000]);
  });

  it('estimates pickup ETA from distance', () => {
    expect(etaSecondsFromDistance(1000)).toBe(312); // ~5 min for 1 km in town
  });
});
