/**
 * Tokens:
 *  - Access token  = short-lived JWT (15 min). Checked on every request.
 *  - Refresh token = random secret "<sessionId>.<secret>", valid 30 days, stored
 *    hashed in the DB and replaced ("rotated") every time it's used.
 */
import { createHash, randomBytes } from 'node:crypto';
import type Redis from 'ioredis';
import jwt from 'jsonwebtoken';
import { type AccessTokenClaims, ErrorCode, Role } from '@autoride/types';
import { UnauthorizedError } from '../../common/errors';
import type { AuthUser } from '../../common/types';
import type { AppConfig } from '../../config/env';
import { RedisKeys } from '../../infrastructure/redis-keys';

const VALID_ROLES = new Set<string>(Object.values(Role));
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class TokenService {
  constructor(
    private readonly redis: Redis,
    private readonly authConfig: AppConfig['auth'],
  ) {}

  get accessTtlSeconds(): number {
    return this.authConfig.accessTtlSeconds;
  }

  get refreshTtlSeconds(): number {
    return this.authConfig.refreshTtlSeconds;
  }

  signAccessToken(userId: string, roles: Role[], sessionId: string): string {
    const claims: AccessTokenClaims = { sub: userId, roles, sid: sessionId };
    return jwt.sign(claims, this.authConfig.accessSecret, {
      algorithm: 'HS256',
      expiresIn: this.authConfig.accessTtlSeconds,
    });
  }

  /**
   * Used by requireAuth and by Socket.IO. Besides the JWT signature it checks two
   * Redis flags, so blocking a user or logging out takes effect immediately
   * (not after the 15-minute token expires).
   */
  verifyAccessToken = async (token: string): Promise<AuthUser> => {
    let claims: AccessTokenClaims;
    try {
      claims = jwt.verify(token, this.authConfig.accessSecret, { algorithms: ['HS256'] }) as AccessTokenClaims;
    } catch (err: unknown) {
      if (err instanceof jwt.TokenExpiredError) {
        throw new UnauthorizedError(ErrorCode.TOKEN_EXPIRED, 'Access token expired');
      }
      throw new UnauthorizedError(ErrorCode.TOKEN_INVALID, 'Invalid access token');
    }

    const valid =
      typeof claims.sub === 'string' &&
      typeof claims.sid === 'string' &&
      Array.isArray(claims.roles) &&
      claims.roles.every((r) => VALID_ROLES.has(r));
    if (!valid) throw new UnauthorizedError(ErrorCode.TOKEN_INVALID, 'Malformed access token');

    const [blocked, revoked] = await Promise.all([
      this.redis.exists(RedisKeys.blockedUser(claims.sub)),
      this.redis.exists(RedisKeys.revokedSession(claims.sid)),
    ]);
    if (blocked) throw new UnauthorizedError(ErrorCode.USER_BLOCKED, 'User is blocked');
    if (revoked) throw new UnauthorizedError(ErrorCode.TOKEN_INVALID, 'Session has ended');

    return { id: claims.sub, roles: claims.roles, sessionId: claims.sid };
  };

  /** Blocked users' tokens stop working on the very next request (checked in verifyAccessToken). */
  async setUserBlocked(userId: string, blocked: boolean): Promise<void> {
    if (blocked) await this.redis.set(RedisKeys.blockedUser(userId), '1');
    else await this.redis.del(RedisKeys.blockedUser(userId));
  }

  /** Mark a session's access tokens as dead until they would have expired anyway. */
  async revokeSessionAccess(sessionId: string): Promise<void> {
    await this.redis.set(RedisKeys.revokedSession(sessionId), '1', 'EX', Math.max(this.accessTtlSeconds, 1));
  }

  generateRefreshSecret(): string {
    return randomBytes(32).toString('base64url');
  }

  formatRefreshToken(sessionId: string, secret: string): string {
    return `${sessionId}.${secret}`;
  }

  parseRefreshToken(token: string): { sessionId: string; secret: string } {
    const dot = token.indexOf('.');
    const sessionId = token.slice(0, dot);
    const secret = token.slice(dot + 1);
    if (dot <= 0 || !secret || !UUID_RE.test(sessionId)) {
      throw new UnauthorizedError(ErrorCode.TOKEN_INVALID, 'Malformed refresh token');
    }
    return { sessionId, secret };
  }

  /** The secret is long and random, so plain SHA-256 is enough (no bcrypt needed). */
  hashRefreshSecret(secret: string): string {
    return createHash('sha256').update(secret).digest('hex');
  }
}
