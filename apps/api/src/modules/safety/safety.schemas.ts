import { z } from 'zod';

export const raiseSosSchema = z
  .object({
    rideId: z.string().uuid().optional(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
  })
  .strict();

export const shareRideParamSchema = z.object({ rideId: z.string().uuid() });
/** Share tokens are 22 url-safe characters. */
export const shareTokenParamSchema = z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/) });
export const sharePageQuerySchema = z.object({ lang: z.enum(['ne', 'en']).default('ne') });

export const adminSosQuerySchema = z.object({ status: z.enum(['OPEN', 'ACKNOWLEDGED', 'RESOLVED']).optional() });
export const sosIdParamSchema = z.object({ id: z.string().uuid() });
export const resolveSosSchema = z.object({ note: z.string().trim().min(3).max(500) }).strict();

export const sosResultSchema = z.object({
  id: z.string(),
  status: z.enum(['OPEN', 'ACKNOWLEDGED', 'RESOLVED']),
  contactNotified: z.boolean(),
  policePhone: z.string(),
});
export const shareLinkSchema = z.object({ url: z.string(), expiresAt: z.string() });
