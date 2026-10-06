import {
  BidStatus,
  PASSENGER_CANCEL_REASONS,
  RIDER_CANCEL_REASONS,
  SHARED_RIDE,
  RideStatus,
  RideType,
  VehicleType,
} from '@autoride/types';
import { z } from 'zod';

const point = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

const place = point.extend({
  landmark: z.string().trim().max(120).optional().describe('e.g. "near Dhamboji chowk, opposite the bank"'),
});

export const estimateSchema = z.object({ pickup: point, drop: point }).strict();

export const requestRideSchema = z
  .object({
    pickup: place,
    drop: place,
    /** PRIVATE (default): bargain the price. SHARED: fixed price per seat. */
    rideType: z.enum(['PRIVATE', 'SHARED']).default('PRIVATE'),
    /** Shared rides only: 1–3 seats. */
    seats: z.number().int().min(1).max(SHARED_RIDE.maxSeatsPerBooking).default(1),
    /** Private rides: paisa (Rs 1 = 100), within the estimate's minFare..maxFare. Ignored for shared. */
    offeredFare: z.number().int().positive().optional(),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.rideType === 'PRIVATE' && v.offeredFare === undefined) {
      ctx.addIssue({ code: 'custom', path: ['offeredFare'], message: 'Required for private rides' });
    }
    if (v.rideType === 'PRIVATE' && v.seats !== 1) {
      ctx.addIssue({ code: 'custom', path: ['seats'], message: 'Private rides take the whole auto' });
    }
  });
export type RequestRideInput = z.infer<typeof requestRideSchema>;

export const rideIdParamSchema = z.object({ rideId: z.string().uuid() });
export const activeQuerySchema = z.object({ as: z.enum(['rider', 'driver']).default('rider') });
/** Passenger and rider have different reason lists; the service checks which side may use which. */
export const cancelSchema = z
  .object({ reason: z.enum([...PASSENGER_CANCEL_REASONS, ...RIDER_CANCEL_REASONS]) })
  .strict();
export const historyQuerySchema = z.object({
  as: z.enum(['rider', 'driver']).default('rider'),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.string().uuid().optional(),
});
export const earningsQuerySchema = z.object({ days: z.coerce.number().int().min(1).max(31).default(7) });
export const startTripSchema = z.object({ otp: z.string().regex(/^\d{4}$/, 'The code has 4 digits') }).strict();
export const placeBidSchema = z.object({ amount: z.number().int().positive().describe('Paisa') }).strict();
export const acceptBidSchema = z.object({ bidId: z.string().uuid() }).strict();

// ---------- responses (for API docs) ----------

const placeView = point.extend({ landmark: z.string().nullable().optional() });
const driverInfo = z.object({
  userId: z.string(),
  name: z.string().nullable(),
  phone: z.string(),
  rating: z.number(),
  plateNumber: z.string().nullable(),
  vehicleType: z.nativeEnum(VehicleType).nullable(),
  vehicleColor: z.string().nullable(),
  verified: z.boolean(),
});

export const estimateResponseSchema = z.object({
  distanceMeters: z.number(),
  durationSeconds: z.number(),
  suggestedFare: z.number(),
  minFare: z.number(),
  maxFare: z.number(),
  currency: z.literal('NPR'),
  shared: z.object({ perSeatFare: z.number(), maxSeats: z.number() }).nullable(),
});

export const rideViewSchema = z.object({
  id: z.string(),
  status: z.nativeEnum(RideStatus),
  rideType: z.nativeEnum(RideType),
  seats: z.number(),
  pool: z.object({ passengers: z.number(), seatsTaken: z.number(), seatsTotal: z.number() }).nullable(),
  pickup: placeView,
  drop: placeView,
  distanceMeters: z.number(),
  durationSeconds: z.number(),
  suggestedFare: z.number(),
  offeredFare: z.number().nullable(),
  agreedFare: z.number().nullable(),
  minFare: z.number(),
  maxFare: z.number(),
  tripOtp: z.string().nullable(),
  rider: z.object({ userId: z.string(), name: z.string().nullable(), phone: z.string().nullable(), rating: z.number() }).nullable(),
  driver: driverInfo.nullable(),
  requestedAt: z.string(),
  expiresAt: z.string().nullable(),
  assignedAt: z.string().nullable(),
  arrivedAt: z.string().nullable(),
  startedAt: z.string().nullable(),
  completedAt: z.string().nullable(),
  cancelledAt: z.string().nullable(),
  cancelReason: z.string().nullable(),
});

export const rideHistoryItemSchema = z.object({
  id: z.string(),
  status: z.nativeEnum(RideStatus),
  pickupLandmark: z.string().nullable(),
  dropLandmark: z.string().nullable(),
  pickup: point,
  drop: point,
  distanceMeters: z.number(),
  fare: z.number().nullable(),
  otherName: z.string().nullable(),
  requestedAt: z.string(),
  completedAt: z.string().nullable(),
  cancelledAt: z.string().nullable(),
  myRating: z.number().nullable(),
});

const earningsDaySchema = z.object({ date: z.string(), rides: z.number(), earnings: z.number() });
export const earningsSummarySchema = z.object({
  days: z.array(earningsDaySchema),
  totalRides: z.number(),
  totalEarnings: z.number(),
  today: z.object({ rides: z.number(), earnings: z.number() }),
});

export const bidViewSchema = z.object({
  id: z.string(),
  rideId: z.string(),
  amount: z.number(),
  isCounterOffer: z.boolean(),
  status: z.nativeEnum(BidStatus),
  distanceMeters: z.number().nullable(),
  etaSeconds: z.number().nullable(),
  expiresAt: z.string(),
  driver: driverInfo,
});

export const rideRequestForDriverSchema = z.object({
  rideId: z.string(),
  rideType: z.nativeEnum(RideType),
  seats: z.number(),
  pickup: placeView,
  drop: placeView,
  distanceMeters: z.number(),
  durationSeconds: z.number(),
  pickupDistanceMeters: z.number().nullable(),
  offeredFare: z.number(),
  suggestedFare: z.number(),
  minFare: z.number(),
  maxFare: z.number(),
  riderName: z.string().nullable(),
  riderRating: z.number(),
  respondBy: z.string(),
  myBid: z.object({ amount: z.number(), status: z.nativeEnum(BidStatus) }).nullable(),
});
