import { z } from 'zod';

export const createCycleSchema = z
  .object({
    title: z.string().min(1, 'Title is required').max(500),
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
  })
  .refine((data) => data.endDate > data.startDate, {
    message: 'End date must be after start date',
    path: ['endDate'],
  });

export type CreateCycleInput = z.infer<typeof createCycleSchema>;

export const submitReviewSchema = z.object({
  cycleId: z.string().min(1, 'Cycle ID is required'),
  revieweeId: z.string().min(1, 'Reviewee ID is required'),
  ratings: z.object({
    performance: z.number().int().min(1, 'Performance must be between 1 and 5').max(5),
    collaboration: z.number().int().min(1, 'Collaboration must be between 1 and 5').max(5),
    growth: z.number().int().min(1, 'Growth must be between 1 and 5').max(5),
  }),
  comments: z.string().optional().default(''),
});

export type SubmitReviewInput = z.infer<typeof submitReviewSchema>;

export const generateSummarySchema = z.object({
  entryId: z.string().min(1, 'Entry ID is required'),
});

export type GenerateSummaryInput = z.infer<typeof generateSummarySchema>;
