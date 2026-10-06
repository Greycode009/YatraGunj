import { VehicleType } from '@autoride/types';
import { z } from 'zod';

export const upsertVehicleSchema = z
  .object({
    type: z.nativeEnum(VehicleType).default('E_RICKSHAW'),
    plateNumber: z.string().min(4).max(40).describe('e.g. "LU 05-001 PA 1234" or Devanagari'),
    make: z.string().trim().max(40).optional(),
    model: z.string().trim().max(40).optional(),
    color: z.string().trim().max(30).optional(),
    /** Passenger seats. Autos in Nepalgunj carry up to 4 (shared rides use this). */
    seats: z.number().int().min(1).max(6).default(4),
  })
  .strict();
export type UpsertVehicleInput = z.infer<typeof upsertVehicleSchema>;

export const vehicleResponseSchema = z.object({
  id: z.string().uuid(),
  type: z.nativeEnum(VehicleType),
  plateNumber: z.string(),
  make: z.string().nullable(),
  model: z.string().nullable(),
  color: z.string().nullable(),
  seats: z.number(),
});
