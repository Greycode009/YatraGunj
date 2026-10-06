/**
 * All Redis access for live driver locations (this module's "repository").
 *
 * Data in Redis:
 *   location:online-drivers       GEO set: userId -> last position (for "nearest autos")
 *   location:online:<userId>      "1" while the driver is online
 *   location:live:<userId>        hash with the latest reading; EXPIRES after 90s,
 *                                 so a phone that stops sending GPS becomes "stale"
 *   location:samples              list of history samples waiting for Postgres
 *
 * Every write uses MULTI (one round trip) — this code runs for every GPS ping.
 */
import type Redis from 'ioredis';
import { RedisKeys } from '../../infrastructure/redis-keys';

export interface LiveLocation {
  lat: number;
  lng: number;
  heading: number | null;
  speed: number | null;
  accuracy: number | null;
  /** ISO time the phone recorded it */
  recordedAt: string;
}

export interface LocationSample extends LiveLocation {
  userId: string;
  rideId: string | null;
}

export interface GeoHit {
  userId: string;
  distanceMeters: number;
  lng: number;
  lat: number;
}

export class LocationStore {
  constructor(
    private readonly redis: Redis,
    private readonly staleAfterSeconds: number,
    private readonly sampleEverySeconds: number,
  ) {}

  async setOnline(userId: string, live: LiveLocation): Promise<void> {
    await this.redis
      .multi()
      .set(RedisKeys.driverOnline(userId), '1')
      .hset(RedisKeys.driverLive(userId), this.toHash(live))
      .expire(RedisKeys.driverLive(userId), this.staleAfterSeconds)
      .geoadd(RedisKeys.onlineDriversGeo, live.lng, live.lat, userId)
      .exec();
  }

  async setOffline(userIds: string[]): Promise<void> {
    if (userIds.length === 0) return;
    const multi = this.redis.multi();
    for (const userId of userIds) {
      multi.del(RedisKeys.driverOnline(userId), RedisKeys.driverLive(userId));
    }
    multi.zrem(RedisKeys.onlineDriversGeo, ...userIds);
    await multi.exec();
  }

  async isOnline(userId: string): Promise<boolean> {
    return (await this.redis.exists(RedisKeys.driverOnline(userId))) === 1;
  }

  /** New position: move the driver on the map and keep them "fresh". */
  async updateLive(userId: string, live: LiveLocation): Promise<void> {
    await this.redis
      .multi()
      .hset(RedisKeys.driverLive(userId), this.toHash(live))
      .expire(RedisKeys.driverLive(userId), this.staleAfterSeconds)
      .geoadd(RedisKeys.onlineDriversGeo, live.lng, live.lat, userId)
      .exec();
  }

  /** Phone is alive but the GPS reading was poor: keep them online, don't move them. */
  async touch(userId: string): Promise<void> {
    await this.redis.expire(RedisKeys.driverLive(userId), this.staleAfterSeconds);
  }

  async getLive(userId: string): Promise<LiveLocation | null> {
    const hash = await this.redis.hgetall(RedisKeys.driverLive(userId));
    return hash.lat ? this.fromHash(hash) : null;
  }

  async getLiveMany(userIds: string[]): Promise<Map<string, LiveLocation>> {
    const result = new Map<string, LiveLocation>();
    if (userIds.length === 0) return result;
    const pipeline = this.redis.pipeline();
    for (const id of userIds) pipeline.hgetall(RedisKeys.driverLive(id));
    const replies = (await pipeline.exec()) ?? [];
    replies.forEach(([, hash], i) => {
      const h = hash as Record<string, string>;
      const id = userIds[i];
      if (id && h.lat) result.set(id, this.fromHash(h));
    });
    return result;
  }

  /** Online drivers within `radiusMeters`, nearest first (Redis GEOSEARCH). */
  async searchNearby(lat: number, lng: number, radiusMeters: number, limit: number): Promise<GeoHit[]> {
    const rows = (await this.redis.geosearch(
      RedisKeys.onlineDriversGeo,
      'FROMLONLAT', lng, lat,
      'BYRADIUS', radiusMeters, 'm',
      'ASC',
      'COUNT', limit,
      'WITHDIST',
      'WITHCOORD',
    )) as Array<[string, string, [string, string]]>;
    return rows.map(([userId, dist, [lon, la]]) => ({
      userId,
      distanceMeters: Math.round(Number(dist)),
      lng: Number(lon),
      lat: Number(la),
    }));
  }

  async listOnlineDriverIds(): Promise<string[]> {
    return this.redis.zrange(RedisKeys.onlineDriversGeo, 0, -1);
  }

  async countOnline(): Promise<number> {
    return this.redis.zcard(RedisKeys.onlineDriversGeo);
  }

  /** Drivers in the GEO set whose live hash has expired (phone stopped sending GPS). */
  async findStale(userIds: string[]): Promise<string[]> {
    if (userIds.length === 0) return [];
    const pipeline = this.redis.pipeline();
    for (const id of userIds) pipeline.exists(RedisKeys.driverLive(id));
    const replies = (await pipeline.exec()) ?? [];
    return userIds.filter((_, i) => replies[i]?.[1] === 0);
  }

  // ----- which rides a driver is on (for live tracking; several when shared) -----

  async addDriverRide(userId: string, rideId: string): Promise<void> {
    const key = RedisKeys.driverRides(userId);
    await this.redis.multi().sadd(key, rideId).expire(key, 6 * 3600).exec();
  }

  async removeDriverRide(userId: string, rideId: string): Promise<void> {
    await this.redis.srem(RedisKeys.driverRides(userId), rideId);
  }

  getDriverRides(userId: string): Promise<string[]> {
    return this.redis.smembers(RedisKeys.driverRides(userId));
  }

  /** Queue a history sample, at most once every `sampleEverySeconds` per driver. */
  async pushSampleThrottled(sample: LocationSample): Promise<boolean> {
    const allowed = await this.redis.set(
      RedisKeys.driverSampleThrottle(sample.userId), '1', 'EX', this.sampleEverySeconds, 'NX',
    );
    if (allowed !== 'OK') return false;
    await this.redis.rpush(RedisKeys.locationSamples, JSON.stringify(sample));
    return true;
  }

  /** Take up to `max` queued samples (atomic, so two servers never get the same ones). */
  async popSamples(max: number): Promise<LocationSample[]> {
    const raw = await this.redis.lpop(RedisKeys.locationSamples, max);
    return (raw ?? []).map((s) => JSON.parse(s) as LocationSample);
  }

  /** Put samples back (e.g. Postgres was briefly down) so they're retried. */
  async requeueSamples(samples: LocationSample[]): Promise<void> {
    if (samples.length === 0) return;
    await this.redis.rpush(RedisKeys.locationSamples, ...samples.map((s) => JSON.stringify(s)));
  }

  private toHash(live: LiveLocation): Record<string, string> {
    return {
      lat: String(live.lat),
      lng: String(live.lng),
      heading: live.heading === null ? '' : String(live.heading),
      speed: live.speed === null ? '' : String(live.speed),
      accuracy: live.accuracy === null ? '' : String(live.accuracy),
      recordedAt: live.recordedAt,
    };
  }

  private fromHash(h: Record<string, string>): LiveLocation {
    const num = (v: string | undefined): number | null => (v ? Number(v) : null);
    return {
      lat: Number(h.lat),
      lng: Number(h.lng),
      heading: num(h.heading),
      speed: num(h.speed),
      accuracy: num(h.accuracy),
      recordedAt: h.recordedAt ?? new Date(0).toISOString(),
    };
  }
}
