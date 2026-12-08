/**
 * Shared by the API (real prices) and the admin panel (price preview).
 * The fare formula (pure functions — no database, easy to test and to change).
 *
 *   fare = baseFare + perKmRate × km + perMinuteRate × minutes
 *   fare = at least minimumFare         (short trips still pay a fair minimum)
 *   fare rounded UP to the next Rs 5    (easy to pay in cash)
 *
 * Offer range for bargaining: bidMinPercent..bidMaxPercent of the suggested fare.
 * All amounts are paisa (Rs 1 = 100).
 */
export interface FareRuleValues {
  baseFare: number;
  minimumFare: number;
  perKmRate: number;
  perMinuteRate: number;
  bidMinPercent: number;
  bidMaxPercent: number;
}

const ROUND_TO_PAISA = 500; // Rs 5

export function roundUpToRs5(paisa: number): number {
  return Math.ceil(paisa / ROUND_TO_PAISA) * ROUND_TO_PAISA;
}

export function roundDownToRs5(paisa: number): number {
  return Math.floor(paisa / ROUND_TO_PAISA) * ROUND_TO_PAISA;
}

export function calculateFare(
  rule: FareRuleValues,
  distanceMeters: number,
  durationSeconds: number,
): { suggestedFare: number; minFare: number; maxFare: number } {
  const km = distanceMeters / 1000;
  const minutes = durationSeconds / 60;
  const raw = rule.baseFare + rule.perKmRate * km + rule.perMinuteRate * minutes;
  const suggestedFare = roundUpToRs5(Math.max(rule.minimumFare, raw));

  return {
    suggestedFare,
    // Passengers can always offer less than the suggestion (bargaining down is the point),
    // even on minimum-fare trips. Rounded down so the floor is never above bidMinPercent.
    minFare: Math.max(ROUND_TO_PAISA, roundDownToRs5((suggestedFare * rule.bidMinPercent) / 100)),
    maxFare: roundUpToRs5((suggestedFare * rule.bidMaxPercent) / 100),
  };
}

/**
 * Shared rides use their own fare rule as a PER-SEAT price table
 * (same formula, no bargaining). Total = per seat × seats.
 */
export function sharedSeatFare(rule: FareRuleValues, distanceMeters: number, durationSeconds: number): number {
  return calculateFare(rule, distanceMeters, durationSeconds).suggestedFare;
}
