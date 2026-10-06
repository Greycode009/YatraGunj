import type { RideStatus } from './enums';
import type { Paisa } from './common';

// ---------------------------------------------------------------- ratings

/** Quick tags a passenger can give a rider (the auto driver). */
export const RIDER_TAGS = ['safe_riding', 'polite', 'clean_auto', 'on_time', 'knows_route', 'rude', 'unsafe', 'late', 'overcharged'] as const;
/** Quick tags a rider can give a passenger. */
export const PASSENGER_TAGS = ['polite', 'on_time', 'clear_pickup', 'rude', 'late', 'wrong_pickup'] as const;
export type RatingTag = (typeof RIDER_TAGS)[number] | (typeof PASSENGER_TAGS)[number];

export interface SubmitRatingRequest {
  /** 1 to 5 stars */
  score: number;
  tags?: RatingTag[];
  comment?: string;
}

export interface RatingView {
  rideId: string;
  score: number;
  tags: string[];
  comment: string | null;
  createdAt: string;
}

// ---------------------------------------------------------------- history

export interface RideHistoryItem {
  id: string;
  status: RideStatus;
  pickupLandmark: string | null;
  dropLandmark: string | null;
  pickup: { lat: number; lng: number };
  drop: { lat: number; lng: number };
  distanceMeters: number;
  fare: Paisa | null;
  /** The other person (rider name for passengers, passenger name for riders). */
  otherName: string | null;
  requestedAt: string;
  completedAt: string | null;
  cancelledAt: string | null;
  /** The rating I gave for this ride, if any. */
  myRating: number | null;
}

// ---------------------------------------------------------------- earnings

export interface EarningsDay {
  /** YYYY-MM-DD in Nepal time */
  date: string;
  rides: number;
  /** total fares of completed rides */
  earnings: Paisa;
  /** AutoRide's commission on those rides */
  commission: Paisa;
}

export interface EarningsSummary {
  days: EarningsDay[];
  totalRides: number;
  totalEarnings: Paisa;
  totalCommission: Paisa;
  today: { rides: number; earnings: Paisa; commission: Paisa };
}

// ---------------------------------------------------------------- cancellation

/** Why a PASSENGER cancels. */
export const PASSENGER_CANCEL_REASONS = ['rider_too_far', 'changed_plans', 'rider_asked_to_cancel', 'waited_too_long', 'other'] as const;
/** Why a RIDER cancels. `passenger_no_show` is only allowed after waiting at the pickup. */
export const RIDER_CANCEL_REASONS = ['passenger_no_show', 'passenger_asked_to_cancel', 'vehicle_problem', 'other'] as const;
export type PassengerCancelReason = (typeof PASSENGER_CANCEL_REASONS)[number];
export type RiderCancelReason = (typeof RIDER_CANCEL_REASONS)[number];
export type CancelReason = PassengerCancelReason | RiderCancelReason;

/** Cancellation rules (also shown to users, so kept in one shared place). */
export const CANCEL_POLICY = {
  /** A passenger cancel this long after a rider accepted counts as "late". */
  freeCancelSeconds: 120,
  /** A rider must wait at the pickup this long before cancelling as "passenger didn't come". */
  noShowWaitSeconds: 300,
  /** This many late cancels in 24 hours... */
  maxLateCancelsPerDay: 3,
  /** ...means a break from booking / taking rides for this long. */
  cooldownMinutes: 30,
} as const;
