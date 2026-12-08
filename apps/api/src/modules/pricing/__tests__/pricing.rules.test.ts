import { calculateFare, roundUpToRs5 } from '../pricing.rules';

// Seeded e-rickshaw rule: Rs 20 base, Rs 50 minimum, Rs 20/km, offers 80%..150%
const rule = { baseFare: 2000, minimumFare: 5000, perKmRate: 2000, perMinuteRate: 0, bidMinPercent: 80, bidMaxPercent: 150 };

describe('calculateFare', () => {
  it('charges the minimum fare for very short trips', () => {
    expect(calculateFare(rule, 500, 120).suggestedFare).toBe(5000); // Rs 30 by formula -> Rs 50 minimum
  });

  it('uses base + per km for longer trips, rounded up to Rs 5', () => {
    // 3.2 km: 2000 + 2000*3.2 = 8400 -> Rs 85
    expect(calculateFare(rule, 3200, 600).suggestedFare).toBe(8500);
  });

  it('lets the passenger offer less than the suggestion, even on a minimum-fare trip', () => {
    const short = calculateFare(rule, 500, 120);
    expect(short.minFare).toBe(4000); // 80% of Rs 50
    expect(short.minFare).toBeLessThan(short.suggestedFare);
    expect(short.maxFare).toBe(7500);

    const long = calculateFare(rule, 5000, 900); // 12000
    expect(long.minFare).toBe(9500); // 80% = Rs 96, rounded down to Rs 95 (Rs 5 steps)
    expect(long.maxFare).toBe(18000);
  });

  it('adds time cost when the rule has a per-minute rate', () => {
    const timed = calculateFare({ ...rule, perMinuteRate: 100 }, 3000, 600); // 2000+6000+1000
    expect(timed.suggestedFare).toBe(9000);
  });
});

describe('roundUpToRs5', () => {
  it.each([
    [8400, 8500],
    [8500, 8500],
    [1, 500],
  ])('%d paisa -> %d', (input, expected) => {
    expect(roundUpToRs5(input)).toBe(expected);
  });
});
