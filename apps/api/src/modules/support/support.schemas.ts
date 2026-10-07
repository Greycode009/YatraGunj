import { z } from 'zod';
import { COMPLAINT_LIMITS, PASSENGER_COMPLAINT_CATEGORIES, RIDER_COMPLAINT_CATEGORIES } from '@autoride/types';

export const createComplaintSchema = z
  .object({
    rideId: z.string().uuid(),
    category: z.enum([...PASSENGER_COMPLAINT_CATEGORIES, ...RIDER_COMPLAINT_CATEGORIES]),
    description: z.string().trim().min(COMPLAINT_LIMITS.descriptionMin).max(COMPLAINT_LIMITS.descriptionMax),
  })
  .strict();

export const complaintIdParamSchema = z.object({ id: z.string().uuid() });

export const adminComplaintsQuerySchema = z.object({
  status: z.enum(['OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED']).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

export const adminReplySchema = z
  .object({
    message: z.string().trim().min(3).max(1000),
    status: z.enum(['RESOLVED', 'IN_REVIEW']).default('RESOLVED'),
  })
  .strict();
