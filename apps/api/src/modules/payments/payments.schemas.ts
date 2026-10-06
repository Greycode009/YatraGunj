import { z } from 'zod';

const online = z.enum(['ESEWA', 'KHALTI']);
export const rideIdParamSchema = z.object({ rideId: z.string().uuid() });
export const paymentIdParamSchema = z.object({ paymentId: z.string().uuid() });
export const setMethodSchema = z.object({ method: z.enum(['CASH', 'ESEWA', 'KHALTI']) }).strict();
export const payWithSchema = z.object({ method: online }).strict();
export const walletQuerySchema = z.object({ cursor: z.string().optional() });
export const adminWalletSchema = z
  .object({
    type: z.enum(['SETTLEMENT', 'PAYOUT', 'ADJUSTMENT']),
    amount: z.number().int().min(100).max(10_000_000), // paisa: Rs 1 – Rs 100,000
    negative: z.boolean().optional(),
    note: z.string().trim().min(3).max(300),
  })
  .strict();
export const userIdParamSchema = z.object({ userId: z.string().uuid() });
export const langQuerySchema = z.object({ lang: z.enum(['ne', 'en']).optional() });

export const startPaymentResponseSchema = z.object({ paymentId: z.string(), checkoutUrl: z.string(), amount: z.number(), expiresAt: z.string() });
