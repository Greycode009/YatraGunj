/** Request/response shapes. zod both validates input and gives us TS types. */
import { Language, Role, UserStatus } from '@autoride/types';
import { z } from 'zod';

export const userResponseSchema = z.object({
  id: z.string().uuid(),
  phone: z.string(),
  name: z.string().nullable(),
  roles: z.array(z.nativeEnum(Role)),
  status: z.nativeEnum(UserStatus),
  language: z.nativeEnum(Language),
});

export const updateMeSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    language: z.nativeEnum(Language).optional(),
  })
  .strict();
export type UpdateMeInput = z.infer<typeof updateMeSchema>;
