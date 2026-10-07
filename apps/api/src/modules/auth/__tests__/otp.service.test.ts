import type Redis from 'ioredis';
import { ErrorCode } from '@autoride/types';
import type { SmsProvider } from '../../../infrastructure/sms/sms';
import { OtpService } from '../otp.service';

function fakeRedis() {
  const multi = {
    del: jest.fn().mockReturnThis(),
    hset: jest.fn().mockReturnThis(),
    expire: jest.fn().mockReturnThis(),
    exec: jest.fn().mockResolvedValue([]),
  };
  return {
    set: jest.fn().mockResolvedValue('OK'),
    ttl: jest.fn().mockResolvedValue(20),
    incr: jest.fn().mockResolvedValue(1),
    expire: jest.fn().mockResolvedValue(1),
    del: jest.fn().mockResolvedValue(1),
    eval: jest.fn(),
    multi: jest.fn(() => multi),
    multiCalls: multi,
  };
}

const otpConfig = {
  length: 6,
  ttlSeconds: 300,
  maxAttempts: 5,
  resendCooldownSeconds: 30,
  maxPerHour: 5,
  globalMaxPerHour: 1000,
  devFixedCode: undefined,
};

describe('OtpService', () => {
  let redis: ReturnType<typeof fakeRedis>;
  let sms: { send: jest.Mock };
  let service: OtpService;

  beforeEach(() => {
    redis = fakeRedis();
    sms = { send: jest.fn().mockResolvedValue(undefined) };
    service = new OtpService(redis as unknown as Redis, sms as SmsProvider, otpConfig, 'x'.repeat(40));
  });

  it('stores only a hash and sends a localized SMS', async () => {
    const result = await service.request('+9779812345678', 'en');
    expect(result).toEqual({ expiresInSeconds: 300, resendAfterSeconds: 30 });

    const stored = redis.multiCalls.hset.mock.calls[0]?.[1] as { hash: string };
    expect(stored.hash).toMatch(/^[0-9a-f]{64}$/);
    const [to, text] = sms.send.mock.calls[0] as [string, string];
    expect(to).toBe('+9779812345678');
    expect(text).toMatch(/^\d{6} is your Yatragunj code/);
  });

  it('enforces the resend cooldown', async () => {
    redis.set.mockResolvedValueOnce(null);
    await expect(service.request('+9779812345678')).rejects.toMatchObject({ code: ErrorCode.OTP_RESEND_TOO_SOON });
    expect(sms.send).not.toHaveBeenCalled();
  });

  it('enforces the hourly cap', async () => {
    redis.incr.mockResolvedValueOnce(6);
    await expect(service.request('+9779812345678')).rejects.toMatchObject({ code: ErrorCode.RATE_LIMITED });
  });

  it('lets the user retry immediately if the SMS gateway fails', async () => {
    sms.send.mockRejectedValueOnce(new Error('gateway down'));
    await expect(service.request('+9779812345678')).rejects.toMatchObject({ code: ErrorCode.SERVICE_UNAVAILABLE });
    expect(redis.del).toHaveBeenCalledWith('otp:cooldown:+9779812345678', 'otp:code:+9779812345678');
  });

  it.each([
    [1, null],
    [-1, ErrorCode.OTP_EXPIRED],
    [-2, ErrorCode.OTP_TOO_MANY_ATTEMPTS],
    [0, ErrorCode.OTP_INVALID],
  ])('maps verify result %d', async (scriptResult, expectedCode) => {
    redis.eval.mockResolvedValueOnce(scriptResult);
    const promise = service.verify('+9779812345678', '123456');
    if (expectedCode) await expect(promise).rejects.toMatchObject({ code: expectedCode });
    else await expect(promise).resolves.toBeUndefined();
  });
});
