/**
 * Distance / ETA between two points.
 * Business code only uses the `MapsProvider` interface, so switching OSRM to
 * Google Maps later means writing one new class here — nothing else changes.
 */
import type { LatLng } from '@autoride/types';
import { config } from '../../config/env';
import { logger } from '../logger';

export interface RouteResult {
  distanceMeters: number;
  durationSeconds: number;
  /** Encoded polyline for drawing the route, when available. */
  polyline?: string;
  /** Which provider answered ('osrm' or 'haversine' fallback). */
  source: string;
}

export interface MapsProvider {
  route(from: LatLng, to: LatLng): Promise<RouteResult>;
}

/** Straight-line distance in metres between two GPS points. */
export function haversineMeters(a: LatLng, b: LatLng): number {
  const toRad = (deg: number): number => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

/** Offline estimate: road ≈ 1.3 × straight line; e-rickshaw ≈ 15 km/h in town. */
export class HaversineMapsProvider implements MapsProvider {
  async route(from: LatLng, to: LatLng): Promise<RouteResult> {
    const distanceMeters = Math.round(haversineMeters(from, to) * 1.3);
    const speedMetersPerSecond = 15_000 / 3600;
    return { distanceMeters, durationSeconds: Math.round(distanceMeters / speedMetersPerSecond), source: 'haversine' };
  }
}

/** OpenStreetMap routing (OSRM). Falls back to the haversine estimate if OSRM is down/slow. */
export class OsrmMapsProvider implements MapsProvider {
  constructor(
    private readonly baseUrl: string,
    private readonly timeoutMs: number,
    private readonly fallback: MapsProvider,
  ) {}

  async route(from: LatLng, to: LatLng): Promise<RouteResult> {
    // OSRM wants "lng,lat" (longitude first!)
    const coords = `${from.lng},${from.lat};${to.lng},${to.lat}`;
    const url = `${this.baseUrl.replace(/\/$/, '')}/route/v1/driving/${coords}?overview=simplified&geometries=polyline`;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(this.timeoutMs) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = (await res.json()) as {
        code: string;
        routes?: Array<{ distance: number; duration: number; geometry?: string }>;
      };
      const route = body.routes?.[0];
      if (body.code !== 'Ok' || !route) throw new Error(`OSRM code ${body.code}`);
      return {
        distanceMeters: Math.round(route.distance),
        durationSeconds: Math.round(route.duration),
        ...(route.geometry ? { polyline: route.geometry } : {}),
        source: 'osrm',
      };
    } catch (err: unknown) {
      logger.warn({ err }, 'OSRM failed, using haversine estimate');
      return this.fallback.route(from, to);
    }
  }
}

export function createMapsProvider(): MapsProvider {
  const haversine = new HaversineMapsProvider();
  return config.maps.provider === 'osrm'
    ? new OsrmMapsProvider(config.maps.osrmBaseUrl, config.maps.timeoutMs, haversine)
    : haversine;
}
