import { cooldownUntil, isAllowedReason, noShowWaitRemaining, penaltyFor } from '../cancellation.rules';

const now = new Date('2026-10-05T10:00:00Z');
const ago = (seconds: number) => new Date(now.getTime() - seconds * 1000);

describe('penaltyFor', () => {
  it('is free for a passenger before anyone accepted, or within 2 minutes', () => {
    expect(penaltyFor('RIDER', 'changed_plans', { assignedAt: null, arrivedAt: null }, now)).toBeNull();
    expect(penaltyFor('RIDER', 'changed_plans', { assignedAt: ago(60), arrivedAt: null }, now)).toBeNull();
  });

  it('counts against a passenger who cancels late or after the rider arrived', () => {
    expect(penaltyFor('RIDER', 'changed_plans', { assignedAt: ago(180), arrivedAt: null }, now)).toBe('RIDER');
    expect(penaltyFor('RIDER', 'waited_too_long', { assignedAt: ago(30), arrivedAt: ago(10) }, now)).toBe('RIDER');
  });

  it('counts against the rider for backing out, but against the passenger for a no-show', () => {
    expect(penaltyFor('DRIVER', 'vehicle_problem', { assignedAt: ago(30), arrivedAt: null }, now)).toBe('DRIVER');
    expect(penaltyFor('DRIVER', 'passenger_no_show', { assignedAt: ago(600), arrivedAt: ago(400) }, now)).toBe('RIDER');
  });
});

describe('noShowWaitRemaining', () => {
  it('requires 5 minutes at the pickup', () => {
    expect(noShowWaitRemaining(null, now)).toBe(300);
    expect(noShowWaitRemaining(ago(120), now)).toBe(180);
    expect(noShowWaitRemaining(ago(301), now)).toBe(0);
  });
});

describe('cooldownUntil', () => {
  it('gives a 30-minute break after the 3rd counted cancel in a day', () => {
    expect(cooldownUntil([ago(3600), ago(600)], now)).toBeNull();
    expect(cooldownUntil([ago(7200), ago(3600), ago(600)], now)?.toISOString()).toBe('2026-10-05T10:20:00.000Z');
  });

  it('ends after 30 minutes and ignores cancels older than 24 hours', () => {
    expect(cooldownUntil([ago(7200), ago(5400), ago(3600)], now)).toBeNull();
    expect(cooldownUntil([ago(90_000), ago(3600), ago(60)], now)).toBeNull();
  });
});

describe('isAllowedReason', () => {
  it('checks reasons per side', () => {
    expect(isAllowedReason('RIDER', 'changed_plans')).toBe(true);
    expect(isAllowedReason('RIDER', 'passenger_no_show')).toBe(false);
    expect(isAllowedReason('DRIVER', 'passenger_no_show')).toBe(true);
    expect(isAllowedReason('DRIVER', 'made up')).toBe(false);
  });
});
