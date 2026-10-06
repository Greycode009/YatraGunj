import type { BidStatus, RideStatus, RideType, VehicleType } from './enums';
import type { Paisa } from './common';
import type { RidePaymentView } from './payments';

/** A place on a ride: GPS point + the rider's own words ("near Dhamboji chowk"). */
export interface RidePlace {
  lat: number;
  lng: number;
  landmark?: string | null;
}

/** Price suggestion shown before booking. All money in paisa. */
export interface FareEstimate {
  distanceMeters: number;
  durationSeconds: number;
  suggestedFare: Paisa;
  /** The rider may offer anything between minFare and maxFare. */
  minFare: Paisa;
  maxFare: Paisa;
  currency: 'NPR';
  /** Shared ride: fixed price per seat (null if shared rides are switched off). */
  shared: { perSeatFare: Paisa; maxSeats: number } | null;
}

/** Rules for shared rides (also shown in the apps). */
export const SHARED_RIDE = {
  /** One booking can take up to this many seats. */
  maxSeatsPerBooking: 3,
  /** A rider already carrying shared passengers is only offered pickups this close… */
  joinRadiusMeters: 1500,
  /** …that go roughly the same way (difference in direction, degrees). */
  maxDirectionDiffDegrees: 50,
} as const;

/** Other shared passengers in the same auto. */
export interface RidePool {
  /** passengers in the auto now, including this one */
  passengers: number;
  seatsTaken: number;
  seatsTotal: number;
}

export interface RideDriverInfo {
  userId: string;
  name: string | null;
  phone: string;
  rating: number;
  plateNumber: string | null;
  vehicleType: VehicleType | null;
  vehicleColor: string | null;
  verified: boolean;
}

export interface RideRiderInfo {
  userId: string;
  name: string | null;
  /** Only shown to the driver after they are assigned. */
  phone: string | null;
  rating: number;
}

/** Everything an app needs to show a ride. */
export interface RideView {
  id: string;
  status: RideStatus;
  rideType: RideType;
  /** seats booked (always 1 for private rides) */
  seats: number;
  /** shared rides with a rider assigned: who else is in the auto */
  pool: RidePool | null;
  payment: RidePaymentView;
  /** AutoRide's commission on this ride — only shown to the rider, once completed */
  commission: Paisa | null;
  pickup: RidePlace;
  drop: RidePlace;
  distanceMeters: number;
  durationSeconds: number;
  suggestedFare: Paisa;
  offeredFare: Paisa | null;
  agreedFare: Paisa | null;
  minFare: Paisa;
  maxFare: Paisa;
  /** 4-digit start code — only included for the RIDER, after a driver is assigned. */
  tripOtp: string | null;
  rider: RideRiderInfo | null;
  driver: RideDriverInfo | null;
  requestedAt: string;
  expiresAt: string | null;
  assignedAt: string | null;
  arrivedAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
}

/** An offer from a driver, as the rider sees it. */
export interface RideBidView {
  id: string;
  rideId: string;
  amount: Paisa;
  isCounterOffer: boolean;
  status: BidStatus;
  /** Driver's distance to the pickup when they made the offer. */
  distanceMeters: number | null;
  etaSeconds: number | null;
  expiresAt: string;
  driver: RideDriverInfo;
}

/** A new ride request as a DRIVER sees it (they have ~15 s to respond). */
export interface RideRequestForDriver {
  rideId: string;
  /** SHARED = fixed price per seat; accept only (no counter-offers) */
  rideType: RideType;
  seats: number;
  pickup: RidePlace;
  drop: RidePlace;
  distanceMeters: number;
  durationSeconds: number;
  pickupDistanceMeters: number | null;
  offeredFare: Paisa;
  suggestedFare: Paisa;
  minFare: Paisa;
  maxFare: Paisa;
  riderName: string | null;
  riderRating: number;
  respondBy: string;
  /** Set once this driver has sent an offer. */
  myBid: { amount: Paisa; status: BidStatus } | null;
}

export interface DriverLocationUpdate {
  rideId: string;
  lat: number;
  lng: number;
  heading: number | null;
  updatedAt: string;
}

export interface DriverTodayStats {
  rides: number;
  earnings: Paisa;
}

/** States where a ride is still "live" (not finished or cancelled). */
export const ACTIVE_RIDE_STATUSES: readonly RideStatus[] = [
  'REQUESTED',
  'BIDDING',
  'DRIVER_ASSIGNED',
  'DRIVER_ARRIVING',
  'ARRIVED',
  'IN_PROGRESS',
];

/** States where a ride is over (finished, cancelled or never matched). */
export const TERMINAL_RIDE_STATUSES: readonly RideStatus[] = [
  'COMPLETED',
  'CANCELLED_BY_RIDER',
  'CANCELLED_BY_DRIVER',
  'CANCELLED_BY_ADMIN',
  'NO_DRIVER_FOUND',
  'EXPIRED',
];

/** Socket.IO event names — shared so the server and apps can't drift. */
export const SocketEvents = {
  /** -> driver: a new ride request (payload RideRequestForDriver) */
  RIDE_REQUEST: 'ride:request',
  /** -> driver: a request is no longer available ({ rideId }) */
  RIDE_REQUEST_CLOSED: 'ride:request-closed',
  /** -> rider: a new or updated offer (payload RideBidView) */
  RIDE_BID: 'ride:bid',
  /** -> rider + driver: ride changed (payload RideView, role-filtered) */
  RIDE_UPDATED: 'ride:updated',
  /** -> rider: assigned driver moved (payload DriverLocationUpdate) */
  DRIVER_LOCATION: 'ride:driver-location',
} as const;
