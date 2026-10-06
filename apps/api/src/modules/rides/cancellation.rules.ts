/**
 * Cancellation rules (pure functions — easy to read, test and change).
 * Numbers come from CANCEL_POLICY in @autoride/types so the apps show the same rules.
 *
 *  Passenger cancels:
 *    - before a rider accepted, or within 2 min after      -> free
 *    - later than that, or after the rider arrived           -> "late" (counts against the passenger)
 *  Rider (driver) cancels after accepting:
 *    - "passenger didn't come", after waiting 5 min at pickup -> counts against the PASSENGER
 *    - any other reason                                     -> counts against the rider
 *  3 counted cancellations in 24 h -> 30 min break from booking / taking rides.
 */
import { CANCEL_POLICY, PASSENGER_CANCEL_REASONS, RIDER_CANCEL_REASONS, type CancelReason } from '@autoride/types';

type Side = 'RIDER' | 'DRIVER'; // RIDER = passenger, DRIVER = rider (code names)

export function isAllowedReason(side: Side, reason: string): reason is CancelReason {
  const list: readonly string[] = side === 'RIDER' ? PASSENGER_CANCEL_REASONS : RIDER_CANCEL_REASONS;
  return list.includes(reason);
}

/** Seconds the rider still has to wait before "passenger didn't come" is allowed (0 = allowed now). */
export function noShowWaitRemaining(arrivedAt: Date | null, now: Date = new Date()): number {
  if (!arrivedAt) return CANCEL_POLICY.noShowWaitSeconds;
  const waited = (now.getTime() - arrivedAt.getTime()) / 1000;
  return Math.max(0, Math.ceil(CANCEL_POLICY.noShowWaitSeconds - waited));
}

/** Who (if anyone) a cancellation counts against. */
export function penaltyFor(
  side: Side,
  reason: CancelReason,
  ride: { assignedAt: Date | null; arrivedAt: Date | null },
  now: Date = new Date(),
): Side | null {
  if (side === 'DRIVER') {
    return reason === 'passenger_no_show' ? 'RIDER' : 'DRIVER';
  }
  if (!ride.assignedAt) return null; // nobody accepted yet: free
  if (ride.arrivedAt) return 'RIDER';
  const sinceAccepted = (now.getTime() - ride.assignedAt.getTime()) / 1000;
  return sinceAccepted > CANCEL_POLICY.freeCancelSeconds ? 'RIDER' : null;
}

/**
 * Given the times of counted cancellations in the last 24 h, is this person on a break?
 * Returns the time the break ends, or null.
 */
export function cooldownUntil(countedCancelTimes: Date[], now: Date = new Date()): Date | null {
  const dayAgo = now.getTime() - 24 * 3600 * 1000;
  const recent = countedCancelTimes.filter((d) => d.getTime() > dayAgo).sort((a, b) => b.getTime() - a.getTime());
  if (recent.length < CANCEL_POLICY.maxLateCancelsPerDay) return null;
  const latest = recent[0]!;
  const until = new Date(latest.getTime() + CANCEL_POLICY.cooldownMinutes * 60_000);
  return until > now ? until : null;
}
