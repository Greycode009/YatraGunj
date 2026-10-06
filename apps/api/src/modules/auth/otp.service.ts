/**
 * Phone OTP, stored only in Redis (so any API server can verify it).
 *
 * Protection:
 *  - code stored as an HMAC hash, never in plain text
 *  - resend cooldown (default 30s) and max codes per hour per phone
 *  - max wrong attempts, then the code is destroyed
 *  - single use: a correct code is deleted immediately
 */
import { createHmac, randomInt } from 'node:crypto';
import type Redis from 'ioredis';
import { translate } from '@autoride/i18n';
import { ErrorCode, type Language } from '@autoride/types';
import { AppError, RateLimitedError } from '../../common/errors';
import { maskPhone } from '../../common/utils/phone';
import type { AppConfig } from '../../config/env';
import { logger } from '../../infrastructure/logger';
import { RedisKeys } from '../../infrastructure/redis-keys';
import type { SmsProvider } from '../../infrastructure/sms/sms';

/**
 * Checks a code atomically inside Redis (two simultaneous guesses can't both
 * slip past the attempt limit). Returns:
 *   -1 no code (expired / never sent)   -2 too many attempts
 *    0 wrong code                         1 correct
 */
const VERIFY_SCRIPT = `
if redis.call("EXISTS", KEYS[1]) == 0 then return -1 end
local attempts = redis.call("HINCRBY", KEYS[1], "attempts", 1)
if attempts > tonumber(ARGV[2]) then
  redis.call("DEL", KEYS[1])
  return -2
end
if redis.call("HGET", KEYS[1], "hash") == ARGV[1] then
  redis.call("DEL", KEYS[1])
  return 1
end
return 0`;

export class OtpService {
  constructor(
    private readonly redis: Redis,
    private readonly sms: SmsProvider,
    private readonly otpConfig: AppConfig['otp'],
    private readonly hashSecret: string,
  ) {}

  async request(phone: string, language: Language = 'ne'): Promise<{ expiresInSeconds: number; resendAfterSeconds: number }> {
    const { ttlSeconds, resendCooldownSeconds, maxPerHour, length, devFixedCode } = this.otpConfig;

    // 1) Cooldown: SET NX only succeeds if no code was sent in the last N seconds.
    if (resendCooldownSeconds > 0) {
      const ok = await this.redis.set(RedisKeys.otpCooldown(phone), '1', 'EX', resendCooldownSeconds, 'NX');
      if (ok !== 'OK') {
        const wait = await this.redis.ttl(RedisKeys.otpCooldown(phone));
        throw new RateLimitedError(ErrorCode.OTP_RESEND_TOO_SOON, 'Please wait before requesting another code', Math.max(wait, 1));
      }
    }

    // 2) Hourly cap per phone (protects our SMS bill and stops SMS-bombing a number).
    const hourlyKey = RedisKeys.otpHourly(phone);
    const sentThisHour = await this.redis.incr(hourlyKey);
    if (sentThisHour === 1) await this.redis.expire(hourlyKey, 3600);
    if (sentThisHour > maxPerHour) {
      const wait = await this.redis.ttl(hourlyKey);
      throw new RateLimitedError(ErrorCode.RATE_LIMITED, 'Too many codes requested for this number', Math.max(wait, 1));
    }

    // 3) App-wide budget: someone rotating through many numbers can't run up the SMS bill.
    const globalKey = RedisKeys.otpGlobalHourly(new Date().toISOString().slice(0, 13));
    const sentByApp = await this.redis.incr(globalKey);
    if (sentByApp === 1) await this.redis.expire(globalKey, 3600);
    if (sentByApp > this.otpConfig.globalMaxPerHour) {
      logger.error({ sentByApp }, '🚨 OTP SMS hourly budget reached — possible abuse');
      throw new RateLimitedError(ErrorCode.RATE_LIMITED, 'Please try again in a few minutes', 300);
    }

    // 4) Store the hashed code with an attempts counter.
    const code = devFixedCode ?? randomInt(0, 10 ** length).toString().padStart(length, '0');
    const key = RedisKeys.otp(phone);
    await this.redis.multi().del(key).hset(key, { hash: this.hash(phone, code), attempts: '0' }).expire(key, ttlSeconds).exec();

    // 5) Send the SMS in the user's language.
    const text = translate(language, 'sms.otp', { code, minutes: Math.round(ttlSeconds / 60) });
    try {
      await this.sms.send(phone, text);
    } catch (err: unknown) {
      await this.redis.del(RedisKeys.otpCooldown(phone), key); // let them retry right away
      logger.error({ err, phone: maskPhone(phone) }, 'OTP SMS failed');
      throw new AppError(ErrorCode.SERVICE_UNAVAILABLE, 'Could not send SMS, please try again', 503);
    }

    return { expiresInSeconds: ttlSeconds, resendAfterSeconds: resendCooldownSeconds };
  }

  /** Resolves if the code is correct, otherwise throws a specific error. */
  async verify(phone: string, code: string): Promise<void> {
    const result = Number(
      await this.redis.eval(VERIFY_SCRIPT, 1, RedisKeys.otp(phone), this.hash(phone, code), String(this.otpConfig.maxAttempts)),
    );
    if (result === 1) return;
    if (result === -1) throw new AppError(ErrorCode.OTP_EXPIRED, 'Code expired or not requested');
    if (result === -2) throw new AppError(ErrorCode.OTP_TOO_MANY_ATTEMPTS, 'Too many wrong attempts', 429);
    throw new AppError(ErrorCode.OTP_INVALID, 'Invalid code');
  }

  private hash(phone: string, code: string): string {
    return createHmac('sha256', this.hashSecret).update(`${phone}:${code}`).digest('hex');
  }
}
