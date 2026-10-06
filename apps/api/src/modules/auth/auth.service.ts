/**
 * Login flow:
 *   1. requestOtp(phone)            -> SMS with a code
 *   2. verifyOtp(phone, code, role) -> user (created on first login) + tokens
 *   3. refresh(refreshToken)        -> new tokens (old refresh token stops working)
 *   4. logout / logoutAll
 */
import { randomUUID } from 'node:crypto';
import {
  type AuthTokens,
  ErrorCode,
  type LoginRole,
  type RequestOtpResponse,
  type VerifyOtpResponse,
} from '@autoride/types';
import { AppError, ForbiddenError, UnauthorizedError } from '../../common/errors';
import { maskPhone, normalizeNepalPhone } from '../../common/utils/phone';
import { logger } from '../../infrastructure/logger';
import type { UsersService } from '../users/users.service';
import { toPublicUser, type UserRecord } from '../users/users.types';
import type { OtpService } from './otp.service';
import type { SessionsRepository } from './sessions.repository';
import type { TokenService } from './token.service';

export class AuthService {
  constructor(
    private readonly otp: OtpService,
    private readonly tokens: TokenService,
    private readonly sessions: SessionsRepository,
    private readonly users: UsersService,
  ) {}

  async requestOtp(rawPhone: string): Promise<RequestOtpResponse> {
    const phone = this.normalizePhone(rawPhone);
    const existing = await this.users.findByPhone(phone);
    const result = await this.otp.request(phone, existing?.language ?? 'ne');
    logger.info({ phone: maskPhone(phone) }, 'OTP requested');
    return { phone, ...result };
  }

  async verifyOtp(input: { phone: string; code: string; role: LoginRole; deviceName?: string }): Promise<VerifyOtpResponse> {
    const phone = this.normalizePhone(input.phone);
    await this.otp.verify(phone, input.code);

    let user: UserRecord;
    let isNewUser = false;

    if (input.role === 'ADMIN') {
      // Admins are created by the seed or by other admins — never by logging in.
      const existing = await this.users.findByPhone(phone);
      if (!existing || !existing.roles.includes('ADMIN')) {
        throw new ForbiddenError(ErrorCode.ROLE_NOT_ALLOWED, 'This account is not an admin');
      }
      user = existing;
    } else {
      ({ user, isNewUser } = await this.users.findOrCreateForLogin(phone, input.role));
    }

    this.assertNotBlocked(user);
    const tokens = await this.openSession(user, input.role, input.deviceName ?? null);
    return { user: toPublicUser(user), tokens, isNewUser };
  }

  /**
   * Refresh-token rotation with reuse detection: each refresh token works ONCE.
   * If an old one is used again, someone may have stolen it — so we end the
   * whole session and both the thief and the real user must log in again.
   */
  async refresh(refreshToken: string): Promise<AuthTokens> {
    const { sessionId, secret } = this.tokens.parseRefreshToken(refreshToken);
    const session = await this.sessions.findById(sessionId);
    if (!session || session.revokedAt) {
      throw new UnauthorizedError(ErrorCode.TOKEN_INVALID, 'Session not found or ended');
    }
    if (session.expiresAt.getTime() <= Date.now()) {
      await this.sessions.revoke(session.id);
      throw new UnauthorizedError(ErrorCode.TOKEN_EXPIRED, 'Session expired');
    }

    const presentedHash = this.tokens.hashRefreshSecret(secret);
    if (presentedHash !== session.refreshTokenHash) {
      await this.endSession(session.id);
      logger.warn({ sessionId, userId: session.userId }, 'refresh token reuse detected');
      throw new UnauthorizedError(ErrorCode.REFRESH_TOKEN_REUSED, 'Refresh token was already used');
    }

    const user = await this.users.getById(session.userId);
    if (user.status === 'BLOCKED') await this.endSession(session.id);
    this.assertNotBlocked(user);

    const newSecret = this.tokens.generateRefreshSecret();
    const rotated = await this.sessions.rotate(
      session.id,
      presentedHash,
      this.tokens.hashRefreshSecret(newSecret),
      new Date(Date.now() + this.tokens.refreshTtlSeconds * 1000),
    );
    if (!rotated) {
      // Another request used this same token a moment ago -> treat as reuse.
      await this.endSession(session.id);
      throw new UnauthorizedError(ErrorCode.REFRESH_TOKEN_REUSED, 'Refresh token was already used');
    }
    return this.buildTokens(user, session.id, newSecret);
  }

  async logout(sessionId: string): Promise<void> {
    await this.endSession(sessionId);
  }

  async logoutAll(userId: string): Promise<void> {
    const ids = await this.sessions.revokeAllForUser(userId);
    await Promise.all(ids.map((id) => this.tokens.revokeSessionAccess(id)));
  }

  private async openSession(user: UserRecord, role: LoginRole, deviceName: string | null): Promise<AuthTokens> {
    const sessionId = randomUUID();
    const secret = this.tokens.generateRefreshSecret();
    await this.sessions.create({
      id: sessionId,
      userId: user.id,
      role,
      refreshTokenHash: this.tokens.hashRefreshSecret(secret),
      deviceName: deviceName?.slice(0, 120) ?? null,
      expiresAt: new Date(Date.now() + this.tokens.refreshTtlSeconds * 1000),
    });
    return this.buildTokens(user, sessionId, secret);
  }

  private buildTokens(user: UserRecord, sessionId: string, secret: string): AuthTokens {
    return {
      accessToken: this.tokens.signAccessToken(user.id, user.roles, sessionId),
      accessTokenExpiresIn: this.tokens.accessTtlSeconds,
      refreshToken: this.tokens.formatRefreshToken(sessionId, secret),
      refreshTokenExpiresIn: this.tokens.refreshTtlSeconds,
    };
  }

  private async endSession(sessionId: string): Promise<void> {
    await this.sessions.revoke(sessionId);
    await this.tokens.revokeSessionAccess(sessionId);
  }

  private assertNotBlocked(user: UserRecord): void {
    if (user.status === 'BLOCKED') throw new ForbiddenError(ErrorCode.USER_BLOCKED, 'Account is blocked');
  }

  private normalizePhone(raw: string): string {
    const phone = normalizeNepalPhone(raw);
    if (!phone) throw new AppError(ErrorCode.INVALID_PHONE, 'Enter a valid Nepali mobile number');
    return phone;
  }
}
