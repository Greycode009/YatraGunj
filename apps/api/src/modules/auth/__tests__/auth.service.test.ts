import type { Session } from '@prisma/client';
import { ErrorCode } from '@autoride/types';
import type { UsersService } from '../../users/users.service';
import type { UserRecord } from '../../users/users.types';
import { AuthService } from '../auth.service';
import type { OtpService } from '../otp.service';
import type { SessionsRepository } from '../sessions.repository';
import type { TokenService } from '../token.service';

const PHONE = '+9779812345678';
const SESSION_ID = '6f1c7a52-2c4e-4b8f-9d7e-0a1b2c3d4e5f';

const user = (overrides: Partial<UserRecord> = {}): UserRecord => ({
  id: 'user-1',
  phone: PHONE,
  name: null,
  roles: ['RIDER'],
  status: 'ACTIVE',
  blockedReason: null,
  language: 'ne',
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

const session = (overrides: Partial<Session> = {}): Session => ({
  id: SESSION_ID,
  userId: 'user-1',
  role: 'RIDER',
  refreshTokenHash: 'hash:old-secret',
  deviceName: null,
  expiresAt: new Date(Date.now() + 86_400_000),
  revokedAt: null,
  lastUsedAt: new Date(),
  createdAt: new Date(),
  ...overrides,
});

function setup() {
  const otp = { request: jest.fn(), verify: jest.fn().mockResolvedValue(undefined) };
  const tokens = {
    accessTtlSeconds: 900,
    refreshTtlSeconds: 2_592_000,
    signAccessToken: jest.fn().mockReturnValue('access.jwt'),
    generateRefreshSecret: jest.fn().mockReturnValue('new-secret'),
    formatRefreshToken: (sid: string, secret: string) => `${sid}.${secret}`,
    parseRefreshToken: (t: string) => ({ sessionId: t.split('.')[0], secret: t.split('.')[1] }),
    hashRefreshSecret: (s: string) => `hash:${s}`,
    revokeSessionAccess: jest.fn(),
  };
  const sessions = {
    create: jest.fn(),
    findById: jest.fn(),
    rotate: jest.fn().mockResolvedValue(true),
    revoke: jest.fn(),
    revokeAllForUser: jest.fn().mockResolvedValue([]),
  };
  const users = { findByPhone: jest.fn(), findOrCreateForLogin: jest.fn(), getById: jest.fn() };
  const service = new AuthService(
    otp as unknown as OtpService,
    tokens as unknown as TokenService,
    sessions as unknown as SessionsRepository,
    users as unknown as UsersService,
  );
  return { service, otp, tokens, sessions, users };
}

describe('AuthService.verifyOtp', () => {
  it('creates a rider on first login and opens a session', async () => {
    const { service, otp, sessions, users } = setup();
    users.findOrCreateForLogin.mockResolvedValue({ user: user(), isNewUser: true });

    const res = await service.verifyOtp({ phone: '9812345678', code: '123456', role: 'RIDER' });

    expect(otp.verify).toHaveBeenCalledWith(PHONE, '123456');
    expect(res.isNewUser).toBe(true);
    expect(res.tokens.refreshToken).toMatch(/\.new-secret$/);
    expect(sessions.create).toHaveBeenCalledWith(expect.objectContaining({ role: 'RIDER', refreshTokenHash: 'hash:new-secret' }));
  });

  it('rejects invalid phones before checking the code', async () => {
    const { service, otp } = setup();
    await expect(service.verifyOtp({ phone: '123', code: '123456', role: 'RIDER' })).rejects.toMatchObject({
      code: ErrorCode.INVALID_PHONE,
    });
    expect(otp.verify).not.toHaveBeenCalled();
  });

  it('never self-registers admins', async () => {
    const { service, users, sessions } = setup();
    users.findByPhone.mockResolvedValue(user({ roles: ['RIDER'] }));
    await expect(service.verifyOtp({ phone: PHONE, code: '123456', role: 'ADMIN' })).rejects.toMatchObject({
      code: ErrorCode.ROLE_NOT_ALLOWED,
    });
    expect(sessions.create).not.toHaveBeenCalled();
  });

  it('blocks blocked users', async () => {
    const { service, users } = setup();
    users.findOrCreateForLogin.mockResolvedValue({ user: user({ status: 'BLOCKED' }), isNewUser: false });
    await expect(service.verifyOtp({ phone: PHONE, code: '123456', role: 'DRIVER' })).rejects.toMatchObject({
      code: ErrorCode.USER_BLOCKED,
    });
  });
});

describe('AuthService.refresh', () => {
  it('rotates the refresh token', async () => {
    const { service, sessions, users } = setup();
    sessions.findById.mockResolvedValue(session());
    users.getById.mockResolvedValue(user());
    const res = await service.refresh(`${SESSION_ID}.old-secret`);
    expect(sessions.rotate).toHaveBeenCalledWith(SESSION_ID, 'hash:old-secret', 'hash:new-secret', expect.any(Date));
    expect(res.refreshToken).toBe(`${SESSION_ID}.new-secret`);
  });

  it('kills the session when an old refresh token is reused', async () => {
    const { service, sessions, tokens } = setup();
    sessions.findById.mockResolvedValue(session({ refreshTokenHash: 'hash:newer-secret' }));
    await expect(service.refresh(`${SESSION_ID}.old-secret`)).rejects.toMatchObject({ code: ErrorCode.REFRESH_TOKEN_REUSED });
    expect(sessions.revoke).toHaveBeenCalledWith(SESSION_ID);
    expect(tokens.revokeSessionAccess).toHaveBeenCalledWith(SESSION_ID);
  });

  it('treats a lost race (two refreshes at once) as reuse', async () => {
    const { service, sessions, users } = setup();
    sessions.findById.mockResolvedValue(session());
    users.getById.mockResolvedValue(user());
    sessions.rotate.mockResolvedValue(false);
    await expect(service.refresh(`${SESSION_ID}.old-secret`)).rejects.toMatchObject({ code: ErrorCode.REFRESH_TOKEN_REUSED });
  });

  it('rejects revoked and expired sessions', async () => {
    const { service, sessions } = setup();
    sessions.findById.mockResolvedValueOnce(session({ revokedAt: new Date() }));
    await expect(service.refresh(`${SESSION_ID}.x`)).rejects.toMatchObject({ code: ErrorCode.TOKEN_INVALID });
    sessions.findById.mockResolvedValueOnce(session({ expiresAt: new Date(Date.now() - 1000) }));
    await expect(service.refresh(`${SESSION_ID}.x`)).rejects.toMatchObject({ code: ErrorCode.TOKEN_EXPIRED });
  });
});
