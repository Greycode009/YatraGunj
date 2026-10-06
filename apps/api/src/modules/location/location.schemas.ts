import { z } from 'zod';

const lat = z.number().min(-90).max(90);
const lng = z.number().min(-180).max(180);

export const goOnlineSchema = z
  .object({ lat, lng, accuracy: z.number().min(0).max(10_000).optional() })
  .strict();

export const locationPointSchema = z.object({
  lat,
  lng,
  heading: z.number().min(0).max(360).optional(),
  speed: z.number().min(0).max(100).optional(),
  accuracy: z.number().min(0).max(10_000).optional(),
  recordedAt: z.string().datetime({ offset: true }),
});

/** Up to 50 points per request (phone buffers while it has no signal). */
export const locationPingSchema = z.object({ points: z.array(locationPointSchema).min(1).max(50) }).strict();

export const onlineStatusSchema = z.object({ online: z.boolean(), lastPingAt: z.string().nullable() });

export const nearbyQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radiusMeters: z.coerce.number().int().min(100).max(20_000).default(3000),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const nearbyResponseSchema = z.object({
  onlineTotal: z.number(),
  drivers: z.array(
    z.object({
      userId: z.string(),
      distanceMeters: z.number(),
      lat: z.number(),
      lng: z.number(),
      heading: z.number().nullable(),
      updatedAt: z.string(),
    }),
  ),
});
