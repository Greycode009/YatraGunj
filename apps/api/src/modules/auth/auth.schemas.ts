import { Role } from '@autoride/types';
import { z } from 'zod';
import { userResponseSchema } from '../users/users.schemas';

export const requestOtpSchema = z.object({
  phone: z.string().max(20).describe('Nepali mobile, e.g. 9812345678'),
});

export const requestOtpResponseSchema = z.object({
  phone: z.string(),
  expiresInSeconds: z.number(),
  resendAfterSeconds: z.number(),
});

export const verifyOtpSchema = z.object({
  phone: z.string().max(20),
  code: z.string().regex(/^\d{4,8}$/, 'code must be 4-8 digits'),
  role: z.nativeEnum(Role).describe('App being logged into: RIDER, DRIVER or ADMIN'),
  deviceName: z.string().max(120).optional(),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(40).max(200),
});

export const authTokensSchema = z.object({
  accessToken: z.string(),
  accessTokenExpiresIn: z.number(),
  refreshToken: z.string(),
  refreshTokenExpiresIn: z.number(),
});

export const verifyOtpResponseSchema = z.object({
  user: userResponseSchema,
  tokens: authTokensSchema,
  isNewUser: z.boolean(),
});
