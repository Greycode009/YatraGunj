import { z } from 'zod';

export const registerDeviceSchema = z
  .object({
    token: z.string().trim().min(10).max(200),
    platform: z.enum(['ANDROID', 'IOS', 'WEB']),
    /** RIDER = passenger app, DRIVER = rider app */
    app: z.enum(['RIDER', 'DRIVER']),
  })
  .strict();

export const unregisterDeviceSchema = z.object({ token: z.string().trim().min(10).max(200) }).strict();
