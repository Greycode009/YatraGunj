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
