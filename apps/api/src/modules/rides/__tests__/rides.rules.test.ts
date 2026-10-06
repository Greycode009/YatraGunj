import { canTransition, generateTripOtp, startOfTodayInNepal, TERMINAL_STATUSES } from '../rides.rules';

describe('ride status rules', () => {
  it('follows the happy path', () => {
    expect(canTransition('assign', 'BIDDING')).toBe(true);
    expect(canTransition('arrive', 'DRIVER_ARRIVING')).toBe(true);
    expect(canTransition('start', 'ARRIVED')).toBe(true);
    expect(canTransition('complete', 'IN_PROGRESS')).toBe(true);
  });

  it('refuses skipping steps', () => {
    expect(canTransition('start', 'DRIVER_ARRIVING')).toBe(false); // must arrive first
    expect(canTransition('complete', 'ARRIVED')).toBe(false); // must start first
    expect(canTransition('assign', 'DRIVER_ARRIVING')).toBe(false); // already has a driver
  });

  it('lets the rider cancel until the trip starts, the driver only after accepting', () => {
    expect(canTransition('riderCancel', 'BIDDING')).toBe(true);
    expect(canTransition('riderCancel', 'ARRIVED')).toBe(true);
    expect(canTransition('riderCancel', 'IN_PROGRESS')).toBe(false);
    expect(canTransition('driverCancel', 'BIDDING')).toBe(false);
    expect(canTransition('driverCancel', 'ARRIVED')).toBe(true);
  });

  it('never leaves a terminal status', () => {
    for (const status of TERMINAL_STATUSES) {
      for (const action of ['assign', 'arrive', 'start', 'complete', 'riderCancel', 'driverCancel'] as const) {
        expect(canTransition(action, status)).toBe(false);
      }
    }
  });
});

describe('generateTripOtp', () => {
  it('always gives 4 digits', () => {
    expect(generateTripOtp(() => 0)).toBe('0000');
    expect(generateTripOtp(() => 0.0042)).toBe('0042');
    expect(generateTripOtp(() => 0.99999)).toBe('9999');
  });
});

describe('startOfTodayInNepal', () => {
  it('uses Nepal midnight (UTC+5:45)', () => {
    // 2026-10-04 03:00 UTC = 08:45 in Nepal -> Nepal midnight = 2026-10-03 18:15 UTC
    expect(startOfTodayInNepal(new Date('2026-10-04T03:00:00Z')).toISOString()).toBe('2026-10-03T18:15:00.000Z');
    // 2026-10-04 20:00 UTC = 01:45 on Oct 5 in Nepal
    expect(startOfTodayInNepal(new Date('2026-10-04T20:00:00Z')).toISOString()).toBe('2026-10-04T18:15:00.000Z');
  });
});
