/** Request validation for the admin pages added in phase 7 (rides, people, fares, insights). */
import { z } from 'zod';
import { paginationQuerySchema } from '../../common/utils/pagination';

/** Ride list tabs: each maps to a group of statuses. */
export const RIDE_STATUS_GROUPS = {
  active: ['REQUESTED', 'BIDDING', 'DRIVER_ASSIGNED', 'DRIVER_ARRIVING', 'ARRIVED', 'IN_PROGRESS'],
  completed: ['COMPLETED'],
  cancelled: ['CANCELLED_BY_RIDER', 'CANCELLED_BY_DRIVER', 'CANCELLED_BY_ADMIN'],
  unmatched: ['NO_DRIVER_FOUND', 'EXPIRED'],
} as const;

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');

export const adminRidesQuerySchema = paginationQuerySchema.extend({
  group: z.enum(['active', 'completed', 'cancelled', 'unmatched']).optional(),
  /** Nepal date, inclusive */
  from: dateOnly.optional(),
  /** Nepal date, inclusive */
  to: dateOnly.optional(),
  /** only rides of this person (as passenger or rider) */
  userId: z.string().uuid().optional(),
});

export const adminUsersQuerySchema = paginationQuerySchema.extend({
  q: z.string().trim().max(60).optional(),
  role: z.enum(['RIDER', 'DRIVER', 'ADMIN']).optional(),
  status: z.enum(['ACTIVE', 'BLOCKED']).optional(),
});

export const rideIdParamSchema = z.object({ rideId: z.string().uuid() });
export const fareRuleIdParamSchema = z.object({ id: z.string().uuid() });
export const adminReasonSchema = z.object({ reason: z.string().trim().min(3).max(300) }).strict();

const paisa = z.number().int().min(0).max(1_000_000);
export const updateFareRuleSchema = z
  .object({
    name: z.string().trim().min(2).max(60),
    baseFare: paisa,
    minimumFare: paisa,
    perKmRate: paisa,
    perMinuteRate: paisa,
    bidMinPercent: z.number().int().min(30).max(100),
    bidMaxPercent: z.number().int().min(100).max(300),
    commissionPercent: z.number().int().min(0).max(50),
    isActive: z.boolean(),
  })
  .partial()
  .strict();

export const insightsQuerySchema = z.object({ days: z.coerce.number().int().min(1).max(90).default(7) });

/** Nepal calendar date "YYYY-MM-DD" -> the UTC instant that day starts in Nepal. */
export function nepalDayStart(date: string): Date {
  return new Date(Date.parse(`${date}T00:00:00Z`) - (5 * 60 + 45) * 60_000);
}
