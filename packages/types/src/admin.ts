import type { Paisa } from './common';
import type { BidStatus, DriverVerificationStatus, RideStatus, RideType, Role, UserStatus, VehicleType } from './enums';
import type { RiderWalletView } from './payments';
import type { RideView } from './rides';

/** One day on the admin dashboard chart. */
export interface AdminDayStats {
  /** YYYY-MM-DD, Nepal time */
  date: string;
  requested: number;
  completed: number;
  /** cancelled by passenger, rider or admin */
  cancelled: number;
  /** no auto found / nobody chosen in time */
  unmatched: number;
  /** total fares of completed rides */
  fares: Paisa;
  /** AutoRide's commission on completed rides */
  commission: Paisa;
  /** fares paid online (eSewa / Khalti) */
  onlinePaid: Paisa;
}

/** Numbers for the admin dashboard cards. */
export interface AdminOverview {
  drivers: Record<DriverVerificationStatus, number>;
  driversTotal: number;
  ridersTotal: number;
  onlineNow: number;
  /** SOS alerts not yet resolved */
  openSos: number;
  /** rides happening right now (searching, coming, on trip) */
  activeRides: number;
  today: AdminDayStats;
  /** oldest first, today last */
  last7Days: AdminDayStats[];
}

// ---------------------------------------------------------------- rides

export interface AdminPerson {
  userId: string;
  name: string | null;
  phone: string;
}

export interface AdminRideListItem {
  id: string;
  status: RideStatus;
  rideType: RideType;
  seats: number;
  requestedAt: string;
  pickupLandmark: string | null;
  dropLandmark: string | null;
  distanceMeters: number;
  /** final > agreed > offered */
  fare: Paisa | null;
  passenger: AdminPerson;
  rider: AdminPerson | null;
  cancelReason: string | null;
  /** who the cancellation counts against (RIDER = passenger, DRIVER = rider) */
  cancelPenaltyFor: Role | null;
}

export interface AdminRideDetail {
  /** everything, including the trip code */
  ride: RideView;
  cancelPenaltyFor: Role | null;
  timeline: Array<{ from: RideStatus | null; to: RideStatus; actorRole: Role | null; reason: string | null; at: string }>;
  offers: Array<{
    id: string;
    rider: AdminPerson;
    amount: Paisa;
    isCounterOffer: boolean;
    status: BidStatus;
    distanceMeters: number | null;
    createdAt: string;
  }>;
  ratings: Array<{ raterRole: Role; score: number; tags: string[]; comment: string | null; createdAt: string }>;
}

// ---------------------------------------------------------------- people

export interface AdminUserListItem {
  userId: string;
  name: string | null;
  phone: string;
  roles: Role[];
  status: UserStatus;
  createdAt: string;
  /** as a passenger (null if never used the passenger app) */
  passenger: { ratingAvg: number; ratingCount: number; totalRides: number } | null;
  /** as a rider (null if never registered as a rider) */
  rider: { verificationStatus: DriverVerificationStatus; ratingAvg: number; ratingCount: number; totalRides: number } | null;
}

export interface AdminRatingRow {
  rideId: string;
  score: number;
  tags: string[];
  comment: string | null;
  createdAt: string;
  /** who gave it: RIDER = a passenger, DRIVER = a rider */
  raterRole: Role;
  rater: AdminPerson;
  ratee: AdminPerson;
}

export interface AdminUserDetail extends AdminUserListItem {
  blockedReason: string | null;
  language: string;
  /** counted (late) cancellations in the last 24 h, and any active break */
  cancels: {
    asPassenger: { last24h: number; breakUntil: string | null };
    asRider: { last24h: number; breakUntil: string | null };
  };
  recentRides: AdminRideListItem[];
  ratingsReceived: AdminRatingRow[];
  /** riders only */
  wallet: RiderWalletView | null;
}

// ---------------------------------------------------------------- fares

export interface AdminFareRule {
  id: string;
  name: string;
  vehicleType: VehicleType;
  rideType: RideType;
  baseFare: Paisa;
  minimumFare: Paisa;
  perKmRate: Paisa;
  perMinuteRate: Paisa;
  bidMinPercent: number;
  bidMaxPercent: number;
  /** AutoRide's commission, % of the fare */
  commissionPercent: number;
  isActive: boolean;
  updatedAt: string;
}

export type UpdateFareRuleRequest = Partial<
  Pick<AdminFareRule, 'name' | 'baseFare' | 'minimumFare' | 'perKmRate' | 'perMinuteRate' | 'bidMinPercent' | 'bidMaxPercent' | 'commissionPercent' | 'isActive'>
>;

// ---------------------------------------------------------------- insights

export interface AdminCancellationInsights {
  days: number;
  totals: { byPassenger: number; byRider: number; byAdmin: number; counted: number };
  byReason: Array<{ reason: string; side: 'RIDER' | 'DRIVER'; count: number }>;
  /** people with the most counted cancellations in the period */
  top: Array<AdminPerson & { side: 'RIDER' | 'DRIVER'; counted: number }>;
  /** people on a cancellation break right now */
  onBreak: Array<AdminPerson & { side: 'RIDER' | 'DRIVER'; until: string }>;
}

export interface AdminRatingInsights {
  /** lowest average first (at least 3 ratings) */
  lowestRiders: Array<AdminPerson & { ratingAvg: number; ratingCount: number }>;
  lowestPassengers: Array<AdminPerson & { ratingAvg: number; ratingCount: number }>;
  /** 1–2 star ratings, newest first */
  recentLow: AdminRatingRow[];
}

/** One row of the admin driver list. */
export interface AdminDriverListItem {
  userId: string;
  name: string | null;
  phone: string;
  verificationStatus: DriverVerificationStatus;
  submittedAt: string | null;
  createdAt: string;
  plateNumber: string | null;
  documents: { pending: number; approved: number; rejected: number };
}

/** An online auto on the admin live map. */
export interface AdminOnlineDriver {
  userId: string;
  name: string | null;
  phone: string;
  plateNumber: string | null;
  lat: number;
  lng: number;
  heading: number | null;
  updatedAt: string;
  distanceMeters: number;
}

/** Nepalgunj city centre (Dhamboji Chowk area) — default map centre. */
export const NEPALGUNJ_CENTER = { lat: 28.0515, lng: 81.6195 } as const;
