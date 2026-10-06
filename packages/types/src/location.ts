/** One GPS reading sent by the driver app. */
export interface LocationPoint {
  lat: number;
  lng: number;
  /** Direction of travel, 0-360 degrees (optional — not all phones report it). */
  heading?: number;
  /** Metres per second. */
  speed?: number;
  /** GPS accuracy radius in metres (lower is better). */
  accuracy?: number;
  /** When the phone took the reading (ISO string). */
  recordedAt: string;
}

/** Driver app sends points in batches (several at once after a network gap). */
export interface LocationPingRequest {
  points: LocationPoint[];
}

export interface DriverOnlineStatus {
  online: boolean;
  /** Last time the server received GPS from this driver (ISO), if online. */
  lastPingAt: string | null;
}

/** A nearby online driver, nearest first (used by matching and admin map). */
export interface NearbyDriver {
  userId: string;
  distanceMeters: number;
  lat: number;
  lng: number;
  heading: number | null;
  updatedAt: string;
}

/** How long without GPS before a driver is automatically set offline. */
export const DRIVER_STALE_AFTER_SECONDS = 90;
