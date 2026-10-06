import type { Language, Role, UserStatus } from './enums';

/**
 * The app the user is logging in from. RIDER/DRIVER are self-assigned on first
 * login; ADMIN is only accepted if the account already has the ADMIN role.
 */
export type LoginRole = Role;

export interface RequestOtpRequest {
  phone: string;
}

export interface RequestOtpResponse {
  /** Normalized E.164 phone, e.g. +9779812345678 */
  phone: string;
  expiresInSeconds: number;
  resendAfterSeconds: number;
}

export interface VerifyOtpRequest {
  phone: string;
  code: string;
  role: LoginRole;
  deviceName?: string;
}

export interface AuthTokens {
  accessToken: string;
  accessTokenExpiresIn: number;
  refreshToken: string;
  refreshTokenExpiresIn: number;
}

export interface AuthUser {
  id: string;
  phone: string;
  name: string | null;
  roles: Role[];
  status: UserStatus;
  language: Language;
}

export interface VerifyOtpResponse {
  user: AuthUser;
  tokens: AuthTokens;
  isNewUser: boolean;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

/** Claims inside the access token JWT. */
export interface AccessTokenClaims {
  sub: string;
  roles: Role[];
  sid: string;
}
