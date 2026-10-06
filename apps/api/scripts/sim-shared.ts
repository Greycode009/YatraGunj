/**
 * Shared setup for the dev simulators.
 *
 * The simulators run the SAME services as the API (in-process, no HTTP), and
 * get a Socket.IO server that is connected to Redis but not to the network:
 * whatever they emit (offers, ride updates, live GPS) travels through Redis to
 * the real API server, which delivers it to the phones — exactly like a second
 * API instance would. The API server must be running.
 */
import { createAdapter } from '@socket.io/redis-adapter';
import Redis from 'ioredis';
import { Server } from 'socket.io';
import { config } from '../src/config/env';
import { createContainer, type Container } from '../src/container';
import type { Viewer } from '../src/modules/rides/rides.service';

export interface SimContext {
  container: Container;
  /** Cancel a leftover test ride WITHOUT it counting as a late cancel (no cooldowns while testing). */
  cancelTestRide(viewer: Viewer, rideId: string): Promise<void>;
  close(): Promise<void>;
}

export async function createSimContext(): Promise<SimContext> {
  const container = createContainer();
  const pub = new Redis(config.redisUrl);
  const sub = pub.duplicate();
  const io = new Server({ adapter: createAdapter(pub, sub, { key: 'sio' }) });
  container.infra.realtime.attach(io);

  return {
    container,
    async cancelTestRide(viewer, rideId) {
      await container.services.ridesService.cancel(viewer, rideId, 'other').catch(() => undefined);
      await container.infra.db.ride.updateMany({ where: { id: rideId }, data: { cancelPenaltyFor: null } });
    },
    async close() {
      io.close();
      await container.infra.scheduler.close();
      await Promise.allSettled([pub.quit(), sub.quit(), container.infra.redis.quit(), container.infra.db.$disconnect()]);
    },
  };
}

/** Move `from` toward `to` by at most `stepMeters`. Returns the new point and whether we arrived. */
export function stepToward(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
  stepMeters: number,
): { lat: number; lng: number; heading: number; arrived: boolean } {
  const mPerDegLat = 111_320;
  const mPerDegLng = 111_320 * Math.cos((from.lat * Math.PI) / 180);
  const dy = (to.lat - from.lat) * mPerDegLat;
  const dx = (to.lng - from.lng) * mPerDegLng;
  const dist = Math.hypot(dx, dy);
  const heading = ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
  if (dist <= stepMeters) return { ...to, heading, arrived: true };
  const f = stepMeters / dist;
  return { lat: from.lat + (dy * f) / mPerDegLat, lng: from.lng + (dx * f) / mPerDegLng, heading, arrived: false };
}

export const rs = (paisa: number): string => `Rs ${Math.round(paisa / 100)}`;
export const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
