/** The shared Redis client (commands only). Key names live in redis-keys.ts. */
import Redis from 'ioredis';
import { config } from '../config/env';
import { logger } from './logger';

export const redis = new Redis(config.redisUrl, { maxRetriesPerRequest: 3 });
redis.on('error', (err: Error) => logger.error({ err }, 'redis error'));

export { RedisKeys } from './redis-keys';
