/**
 * Driver GPS tracking.
 *
 * Two modes:
 *  - 'background': Android foreground service (a "You're online" notification) keeps
 *     sending GPS even when the screen is off. Needs a development/production build.
 *  - 'foreground': GPS only while the app is open. Used in Expo Go, where
 *     background tasks don't exist on Android.
 *
 * Every ~10s a point is sent to POST /drivers/me/location. If the network is down,
 * points are kept (max 50) and sent together later. If the server answers
 * DRIVER_OFFLINE (e.g. admin suspended us, or GPS was silent > 90s) we stop.
 *
 * IMPORTANT: this file must be imported when the app starts (see app/_layout.tsx),
 * because the background task must be defined at the top level of the JS bundle.
 */
import { useSyncExternalStore } from 'react';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { ApiError } from '@autoride/api-client';
import type { LocationPoint } from '@autoride/types';
import { api } from './api';
import i18n from './i18n';
import { colors } from '@autoride/mobile-ui';

export const LOCATION_TASK = 'autoride-driver-location';
const SEND_EVERY_MS = 10_000;
const MAX_BUFFER = 50;

// ---------- tiny state store the UI can subscribe to ----------

export type TrackingMode = 'off' | 'foreground' | 'background';
export interface TrackerState {
  mode: TrackingMode;
  lastSentAt: Date | null;
  /** Server said we're offline (stale GPS / suspended). UI shows a banner. */
  forcedOffline: boolean;
  /** Latest GPS position of this phone (shown as "me" on the ride map). */
  lastPosition: { lat: number; lng: number } | null;
}

let state: TrackerState = { mode: 'off', lastSentAt: null, forcedOffline: false, lastPosition: null };
const listeners = new Set<() => void>();

function setState(patch: Partial<TrackerState>): void {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

/** React hook: re-renders when tracking state changes. */
export function useTracker(): TrackerState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );
}

// ---------- sending ----------

let buffer: LocationPoint[] = [];
let sending = false;

function toPoint(loc: Location.LocationObject): LocationPoint {
  const { latitude, longitude, heading, speed, accuracy } = loc.coords;
  return {
    lat: latitude,
    lng: longitude,
    ...(heading !== null && heading >= 0 ? { heading } : {}),
    ...(speed !== null && speed >= 0 ? { speed } : {}),
    // The API rejects accuracy over 10 km; such a fix is useless anyway, so leave the field out.
    ...(accuracy !== null && accuracy <= 10_000 ? { accuracy } : {}),
    recordedAt: new Date(loc.timestamp).toISOString(),
  };
}

async function send(points: LocationPoint[]): Promise<void> {
  const latest = points[points.length - 1];
  if (latest) setState({ lastPosition: { lat: latest.lat, lng: latest.lng } });
  buffer = [...buffer, ...points].slice(-MAX_BUFFER);
  if (sending || buffer.length === 0) return;
  sending = true;
  const batch = buffer;
  buffer = [];
  try {
    await api.location.sendPoints(batch);
    setState({ lastSentAt: new Date() });
  } catch (err: unknown) {
    if (err instanceof ApiError && err.code === 'DRIVER_OFFLINE') {
      await stopTracking();
      setState({ forcedOffline: true });
    } else if (err instanceof ApiError && err.status >= 400 && err.status < 500 && ![401, 408, 429].includes(err.status)) {
      // The server refused these points (e.g. invalid): resending them would fail every time
      // and block newer points, so drop this batch.
    } else {
      // Network problem: keep the points and try again with the next update.
      buffer = [...batch, ...buffer].slice(-MAX_BUFFER);
    }
  } finally {
    sending = false;
  }
}

// ---------- background task (must be defined at top level) ----------

try {
  TaskManager.defineTask<{ locations: Location.LocationObject[] }>(LOCATION_TASK, async ({ data, error }) => {
    if (error || !data?.locations?.length) return;
    await send(data.locations.map(toPoint));
  });
} catch {
  // Expo Go on Android: background tasks are not available — foreground mode is used.
}

async function backgroundSupported(): Promise<boolean> {
  try {
    return await TaskManager.isAvailableAsync();
  } catch {
    return false;
  }
}

// ---------- public API used by screens ----------

/** Ask for "while using the app" location permission. */
export async function requestLocationPermission(): Promise<boolean> {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  return granted;
}

export async function getCurrentPosition(): Promise<{ lat: number; lng: number; accuracy?: number }> {
  const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  return {
    lat: loc.coords.latitude,
    lng: loc.coords.longitude,
    ...(loc.coords.accuracy !== null ? { accuracy: loc.coords.accuracy } : {}),
  };
}

let foregroundSubscription: Location.LocationSubscription | null = null;

/** Start sending GPS. Uses background mode when possible, else foreground. */
export async function startTracking(): Promise<TrackingMode> {
  setState({ forcedOffline: false });

  if (await backgroundSupported()) {
    const background = await Location.requestBackgroundPermissionsAsync();
    if (background.granted) {
      if (!(await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK))) {
        await Location.startLocationUpdatesAsync(LOCATION_TASK, {
          accuracy: Location.Accuracy.High,
          timeInterval: SEND_EVERY_MS,
          distanceInterval: 0, // send even when parked, so we don't look "stale"
          foregroundService: {
            notificationTitle: 'Yatragunj',
            notificationBody: i18n.t('driverApp.home.online'),
            notificationColor: colors.primary,
            killServiceOnDestroy: false,
          },
        });
      }
      setState({ mode: 'background' });
      return 'background';
    }
  }

  foregroundSubscription ??= await Location.watchPositionAsync(
    { accuracy: Location.Accuracy.High, timeInterval: SEND_EVERY_MS, distanceInterval: 0 },
    (loc) => void send([toPoint(loc)]),
  );
  setState({ mode: 'foreground' });
  return 'foreground';
}

export async function stopTracking(): Promise<void> {
  try {
    if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK)) {
      await Location.stopLocationUpdatesAsync(LOCATION_TASK);
    }
  } catch {
    // task not available (Expo Go) — nothing to stop
  }
  foregroundSubscription?.remove();
  foregroundSubscription = null;
  buffer = [];
  setState({ mode: 'off' });
}

/** After an app restart: is tracking already running in the background? */
export async function isBackgroundTrackingRunning(): Promise<boolean> {
  try {
    return await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK);
  } catch {
    return false;
  }
}

export function clearForcedOffline(): void {
  setState({ forcedOffline: false });
}
