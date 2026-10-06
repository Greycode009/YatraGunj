/**
 * Simple Redis lock: "only one server may do X at a time" (e.g. assign ride 123).
 * The DB still enforces correctness with unique constraints/transactions —
 * the lock just stops servers from wasting work fighting over the same thing.
 */
import { randomUUID } from 'node:crypto';
import type Redis from 'ioredis';
import { ConflictError } from '../common/errors';
import { RedisKeys } from './redis-keys';

// Delete the lock only if we still own it (compare token, then delete — atomically in Lua).
const RELEASE_SCRIPT = `
if redis.call("GET", KEYS[1]) == ARGV[1] then
  return redis.call("DEL", KEYS[1])
end
return 0`;

export class RedisLock {
  constructor(private readonly redis: Redis) {}

  /** Runs `fn` while holding the lock; throws ConflictError if someone else holds it. */
  async withLock<T>(name: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
    const key = RedisKeys.lock(name);
    const token = randomUUID();
    const acquired = await this.redis.set(key, token, 'PX', ttlMs, 'NX');
    if (acquired !== 'OK') {
      throw new ConflictError(`Resource is busy: ${name}`);
    }
    try {
      return await fn();
    } finally {
      await this.redis.eval(RELEASE_SCRIPT, 1, key, token);
    }
  }
}
