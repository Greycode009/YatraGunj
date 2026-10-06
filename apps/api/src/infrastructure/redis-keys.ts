/**
 * Every Redis key name used in the app, in one place, so two modules never
 * accidentally use the same key. (Separate from redis.ts so importing key names
 * doesn't open a Redis connection — keeps unit tests simple.)
 */
export const RedisKeys = {
  otp: (phone: string) => `otp:code:${phone}`,
  otpCooldown: (phone: string) => `otp:cooldown:${phone}`,
  otpHourly: (phone: string) => `otp:hourly:${phone}`,
  /** all OTP texts sent this hour, app-wide (hour = 'YYYY-MM-DDTHH') */
  otpGlobalHourly: (hour: string) => `otp:global:${hour}`,
  blockedUser: (userId: string) => `auth:blocked:${userId}`,
  revokedSession: (sessionId: string) => `auth:revoked-session:${sessionId}`,
  idempotency: (scope: string, key: string) => `idem:${scope}:${key}`,
  lock: (name: string) => `lock:${name}`,
  rateLimitPrefix: 'rl:',

  // ----- location (the hot path) -----
  /** GEO sorted set of all online drivers: member = userId, position = last GPS. */
  onlineDriversGeo: 'location:online-drivers',
  /** Driver pressed "go online" (cleared on offline or when GPS goes stale). */
  driverOnline: (userId: string) => `location:online:${userId}`,
  /** Latest GPS reading (hash). Has a TTL: if it expires, the driver is stale. */
  driverLive: (userId: string) => `location:live:${userId}`,
  /** Throttle: at most one history sample per driver every N seconds. */
  driverSampleThrottle: (userId: string) => `location:sample-throttle:${userId}`,
  /** The ride a driver is currently doing (so their GPS goes to that ride's room). */
  /** SET of ride ids a driver is on (several when carrying shared passengers) */
  driverRides: (userId: string) => `location:driver-rides:${userId}`,
  /** Queue of history samples waiting to be bulk-inserted into Postgres. */
  locationSamples: 'location:samples',
};
