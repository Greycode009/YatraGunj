/**
 * Counts attempts in Redis and says when to stop — e.g. "5 wrong trip codes
 * per ride per 10 minutes" or "3 SOS text messages per person per day".
 *
 *   const r = await limiter.hit('trip-otp:<rideId>', 5, 600);
 *   if (r.blocked) throw … (r.retryAfterSeconds)
 */
import type Redis from 'ioredis';

export class AttemptLimiter {
  constructor(private readonly redis: Redis) {}

  /** Count one attempt. `blocked` once more than `max` happened inside the window. */
  async hit(key: string, max: number, windowSeconds: number): Promise<{ blocked: boolean; count: number; retryAfterSeconds: number }> {
    const k = `limit:${key}`;
    const [[, count], [, ttl]] = (await this.redis.multi().incr(k).ttl(k).exec()) as [[null, number], [null, number]];
    if (ttl < 0) await this.redis.expire(k, windowSeconds);
    return { blocked: count > max, count, retryAfterSeconds: ttl > 0 ? ttl : windowSeconds };
  }

  /** Is this key already over the limit? (doesn't count an attempt) */
  async isBlocked(key: string, max: number): Promise<{ blocked: boolean; retryAfterSeconds: number }> {
    const k = `limit:${key}`;
    const [[, count], [, ttl]] = (await this.redis.multi().get(k).ttl(k).exec()) as [[null, string | null], [null, number]];
    return { blocked: Number(count ?? 0) >= max, retryAfterSeconds: Math.max(ttl, 1) };
  }

  async reset(key: string): Promise<void> {
    await this.redis.del(`limit:${key}`);
  }
}
