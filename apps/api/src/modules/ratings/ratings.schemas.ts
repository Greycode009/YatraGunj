import { z } from 'zod';

export const submitRatingSchema = z
  .object({
    score: z.number().int().min(1).max(5),
    tags: z.array(z.string().max(40)).max(9).default([]),
    comment: z.string().trim().max(300).optional(),
  })
  .strict();
export type SubmitRatingInput = z.infer<typeof submitRatingSchema>;

export const ratingViewSchema = z.object({
  rideId: z.string(),
  score: z.number(),
  tags: z.array(z.string()),
  comment: z.string().nullable(),
  createdAt: z.string(),
});
