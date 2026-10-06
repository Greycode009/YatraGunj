import type Redis from 'ioredis';
import jwt from 'jsonwebtoken';
import { ErrorCode } from '@autoride/types';
import { TokenService } from '../token.service';

const SESSION_ID = '6f1c7a52-2c4e-4b8f-9d7e-0a1b2c3d4e5f';
const SECRET = 's'.repeat(48);

function build(opts: { blocked?: number; revoked?: number; ttl?: number } = {}): TokenService {
  const redis = {
    exists: jest.fn((key: string) =>
      Promise.resolve(key.startsWith('auth:blocked') ? (opts.blocked ?? 0) : (opts.revoked ?? 0)),
    ),
    set: jest.fn(),
  };
  return new TokenService(redis as unknown as Redis, {
    accessSecret: SECRET,
    accessTtlSeconds: opts.ttl ?? 900,
    refreshTtlSeconds: 2_592_000,
  });
}

describe('TokenService', () => {
  it('round-trips an access token', async () => {
    const service = build();
    const token = service.signAccessToken('user-1', ['RIDER'], SESSION_ID);
    await expect(service.verifyAccessToken(token)).resolves.toEqual({ id: 'user-1', roles: ['RIDER'], sessionId: SESSION_ID });
  });

  it('rejects tampered tokens and tokens signed with another secret', async () => {
    const service = build();
    const token = service.signAccessToken('user-1', ['RIDER'], SESSION_ID);
    await expect(service.verifyAccessToken(`${token}x`)).rejects.toMatchObject({ code: ErrorCode.TOKEN_INVALID });

    const forged = jwt.sign({ sub: 'user-1', roles: ['ADMIN'], sid: SESSION_ID }, 'z'.repeat(48));
    await expect(service.verifyAccessToken(forged)).rejects.toMatchObject({ code: ErrorCode.TOKEN_INVALID });
  });

  it('reports expiry separately so the app knows to refresh', async () => {
    const service = build({ ttl: -10 });
    const token = service.signAccessToken('user-1', ['RIDER'], SESSION_ID);
    await expect(service.verifyAccessToken(token)).rejects.toMatchObject({ code: ErrorCode.TOKEN_EXPIRED });
  });

  it('rejects blocked users and ended sessions immediately', async () => {
    const blocked = build({ blocked: 1 });
    await expect(blocked.verifyAccessToken(blocked.signAccessToken('u', ['DRIVER'], SESSION_ID))).rejects.toMatchObject({
      code: ErrorCode.USER_BLOCKED,
    });
    const revoked = build({ revoked: 1 });
    await expect(revoked.verifyAccessToken(revoked.signAccessToken('u', ['DRIVER'], SESSION_ID))).rejects.toMatchObject({
      code: ErrorCode.TOKEN_INVALID,
    });
  });

  it('formats and parses refresh tokens', () => {
    const service = build();
    const secret = service.generateRefreshSecret();
    expect(service.parseRefreshToken(service.formatRefreshToken(SESSION_ID, secret))).toEqual({ sessionId: SESSION_ID, secret });
    expect(() => service.parseRefreshToken('garbage')).toThrow();
  });
});
