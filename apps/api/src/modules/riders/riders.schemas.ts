import { z } from 'zod';
import { normalizeNepalPhone } from '../../common/utils/phone';

export const emergencyContactSchema = z
  .object({
    name: z.string().trim().min(2).max(60),
    phone: z
      .string()
      .transform((v, ctx) => {
        const phone = normalizeNepalPhone(v);
        if (!phone) ctx.addIssue({ code: 'custom', message: 'Enter a Nepali mobile number (98XXXXXXXX)' });
        return phone ?? '';
      }),
  })
  .strict();

export const emergencyContactResponseSchema = z.object({
  contact: z.object({ name: z.string(), phone: z.string() }).nullable(),
});

export const savedPlaceKindParamSchema = z.object({ kind: z.enum(['HOME', 'WORK']) });

export const savedPlaceSchema = z
  .object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    landmark: z.string().trim().max(120).nullable().optional(),
  })
  .strict();
