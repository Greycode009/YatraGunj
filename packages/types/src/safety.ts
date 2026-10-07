import type { RideStatus } from './enums';
import type { AdminPerson } from './admin';

/** Nepal Police emergency number (shown on the SOS screen). */
export const POLICE_PHONE = '100';

// ---------------------------------------------------------------- SOS

export type SosStatus = 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';

export interface RaiseSosRequest {
  /** The ride it's about (the server finds your active ride if omitted). */
  rideId?: string;
  /** Phone GPS when the button was pressed, if available. */
  lat?: number;
  lng?: number;
}

/** What the app gets back after pressing SOS. */
export interface SosResult {
  id: string;
  status: SosStatus;
  /** true if an SMS with a live tracking link went to the emergency contact */
  contactNotified: boolean;
  policePhone: string;
}

/** One SOS in the admin panel. */
export interface AdminSosAlert {
  id: string;
  status: SosStatus;
  createdAt: string;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  note: string | null;
  /** who pressed it; raisedAs RIDER = passenger, DRIVER = rider */
  person: AdminPerson;
  raisedAs: 'RIDER' | 'DRIVER' | null;
  lat: number | null;
  lng: number | null;
  contactNotified: boolean;
  ride: {
    id: string;
    status: RideStatus;
    pickupLandmark: string | null;
    dropLandmark: string | null;
    passenger: AdminPerson;
    rider: (AdminPerson & { plateNumber: string | null }) | null;
    /** the rider's live GPS right now, if online */
    riderLocation: { lat: number; lng: number } | null;
  } | null;
}

// ---------------------------------------------------------------- emergency contact

export interface EmergencyContact {
  name: string;
  /** +977… */
  phone: string;
}

// ---------------------------------------------------------------- trip sharing

export interface TripShareLinkView {
  url: string;
  expiresAt: string;
}

/** What the public tracking page shows (no phone numbers, first names only). */
export interface SharedTripView {
  status: RideStatus;
  /** false once the ride is over (the page stops refreshing) */
  live: boolean;
  passengerFirstName: string | null;
  pickup: { lat: number; lng: number; landmark: string | null };
  drop: { lat: number; lng: number; landmark: string | null };
  rider: { firstName: string | null; plateNumber: string | null; vehicleColor: string | null } | null;
  riderLocation: { lat: number; lng: number } | null;
  updatedAt: string;
}

// ---------------------------------------------------------------- push notifications

export type DevicePlatform = 'ANDROID' | 'IOS' | 'WEB';

export interface RegisterDeviceRequest {
  /** Expo push token, e.g. "ExponentPushToken[xxxx]" */
  token: string;
  platform: DevicePlatform;
  /** Which app: RIDER = passenger app, DRIVER = rider app */
  app: 'RIDER' | 'DRIVER';
}

/** Extra data inside a push, so tapping it opens the right screen. */
export interface PushData {
  type: 'ride' | 'request' | 'account' | 'support';
  rideId?: string;
  complaintId?: string;
}
