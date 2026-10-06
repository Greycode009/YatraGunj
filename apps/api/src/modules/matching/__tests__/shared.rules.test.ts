import { bearingDegrees, canJoinPool, directionDiff } from '../shared.rules';

// Around Nepalgunj: north is +lat, east is +lng (~0.009° lat ≈ 1 km)
const AUTO = { lat: 28.05, lng: 81.62 };
const north = (km: number) => ({ lat: AUTO.lat + km * 0.009, lng: AUTO.lng });
const south = (km: number) => ({ lat: AUTO.lat - km * 0.009, lng: AUTO.lng });
const east = (km: number) => ({ lat: AUTO.lat, lng: AUTO.lng + km * 0.0102 });

describe('directions', () => {
  it('measures compass direction and differences', () => {
    expect(bearingDegrees(AUTO, north(1))).toBeCloseTo(0, 0);
    expect(bearingDegrees(AUTO, east(1))).toBeCloseTo(90, 0);
    expect(directionDiff(350, 10)).toBe(20);
    expect(directionDiff(90, 270)).toBe(180);
  });
});

describe('canJoinPool', () => {
  const pool = { position: AUTO, seatsTotal: 4, seatsInUse: 2, drops: [north(3)] };

  it('an empty auto takes any shared request that fits', () => {
    expect(canJoinPool({ ...pool, seatsInUse: 0, drops: [] }, { pickup: south(5), drop: south(6), seats: 3 })).toBe(true);
    expect(canJoinPool({ ...pool, seatsInUse: 0, drops: [] }, { pickup: south(1), drop: south(2), seats: 5 })).toBe(false);
  });

  it('takes a nearby passenger going the same way', () => {
    expect(canJoinPool(pool, { pickup: north(0.5), drop: north(4), seats: 2 })).toBe(true);
  });

  it('refuses when seats would overflow', () => {
    expect(canJoinPool(pool, { pickup: north(0.5), drop: north(4), seats: 3 })).toBe(false);
  });

  it('refuses a pickup that is too far away', () => {
    expect(canJoinPool(pool, { pickup: north(2), drop: north(4), seats: 1 })).toBe(false);
  });

  it('refuses a trip in another direction', () => {
    expect(canJoinPool(pool, { pickup: north(0.3), drop: south(2), seats: 1 })).toBe(false);
    expect(canJoinPool(pool, { pickup: east(0.3), drop: east(3), seats: 1 })).toBe(false);
  });

  it('ignores a passenger who is about to get off', () => {
    const almostThere = { ...pool, drops: [north(0.2)] };
    expect(canJoinPool(almostThere, { pickup: east(0.3), drop: east(3), seats: 1 })).toBe(true);
  });
});
