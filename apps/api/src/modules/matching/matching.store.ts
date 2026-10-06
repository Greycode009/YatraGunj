/**
 * Redis data for matching (this module's "repository"):
 *
 *   matching:dispatch:<rideId>         hash  driverId -> { respondBy, pickupDistanceMeters }
 *                                      "which drivers were offered this ride, until when"
 *   matching:driver-requests:<driver>  sorted set  rideId (score = ride expiry time)
 *                                      "open requests on this driver's screen"
 *   matching:offers:<rideId>           counter of offers received
 */
import type Redis from 'ioredis';

const KEY_TTL_SECONDS = 30 * 60;
const dispatchKey = (rideId: string) => `matching:dispatch:${rideId}`;
const driverKey = (driverId: string) => `matching:driver-requests:${driverId}`;
const offersKey = (rideId: string) => `matching:offers:${rideId}`;

export interface DispatchInfo {
  respondBy: number; // epoch ms
  pickupDistanceMeters: number;
}

export class MatchingStore {
  constructor(private readonly redis: Redis) {}

  async recordDispatch(
    rideId: string,
    rideExpiresAt: number,
    entries: Array<{ driverId: string } & DispatchInfo>,
  ): Promise<void> {
    if (entries.length === 0) return;
    const multi = this.redis.multi();
    for (const e of entries) {
      multi.hset(dispatchKey(rideId), e.driverId, JSON.stringify({ respondBy: e.respondBy, pickupDistanceMeters: e.pickupDistanceMeters }));
      multi.zadd(driverKey(e.driverId), rideExpiresAt, rideId);
      multi.expire(driverKey(e.driverId), KEY_TTL_SECONDS);
    }
    multi.expire(dispatchKey(rideId), KEY_TTL_SECONDS);
    await multi.exec();
  }

  async getDispatch(rideId: string, driverId: string): Promise<DispatchInfo | null> {
    const raw = await this.redis.hget(dispatchKey(rideId), driverId);
    return raw ? (JSON.parse(raw) as DispatchInfo) : null;
  }

  async dispatchedDriverIds(rideId: string): Promise<string[]> {
    return this.redis.hkeys(dispatchKey(rideId));
  }

  /** Ride ids still open on this driver's screen (not yet expired). */
  async openRideIdsForDriver(driverId: string): Promise<string[]> {
    await this.redis.zremrangebyscore(driverKey(driverId), '-inf', Date.now());
    return this.redis.zrange(driverKey(driverId), 0, -1);
  }

  async removeRequest(driverId: string, rideId: string): Promise<void> {
    await this.redis.zrem(driverKey(driverId), rideId);
  }

  /** Ride closed: remove it from every driver's screen. */
  async removeRequestFromAll(rideId: string, driverIds: string[]): Promise<void> {
    if (driverIds.length === 0) return;
    const multi = this.redis.multi();
    for (const driverId of driverIds) multi.zrem(driverKey(driverId), rideId);
    await multi.exec();
  }

  async incrementOffers(rideId: string): Promise<void> {
    await this.redis.multi().incr(offersKey(rideId)).expire(offersKey(rideId), KEY_TTL_SECONDS).exec();
  }

  async offerCount(rideId: string): Promise<number> {
    return Number((await this.redis.get(offersKey(rideId))) ?? 0);
  }
}
