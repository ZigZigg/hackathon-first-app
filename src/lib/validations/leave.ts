import { z } from 'zod';

export const createLeaveSchema = z
  .object({
    leaveTypeId: z.string().min(1, 'Leave type is required'),
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
    reason: z.string().optional(),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: 'End date must be after start date',
    path: ['endDate'],
  });

export type CreateLeaveInput = z.infer<typeof createLeaveSchema>;

export const approveLeaveSchema = z.object({
  id: z.string().min(1, 'Leave ID is required'),
  managerNote: z.string().optional(),
});

export type ApproveLeaveInput = z.infer<typeof approveLeaveSchema>;

export const rejectLeaveSchema = z.object({
  id: z.string().min(1, 'Leave ID is required'),
  managerNote: z
    .string()
    .min(1, 'Manager note is required when rejecting')
    .max(2000, 'Manager note must be 2000 characters or less'),
});

export type RejectLeaveInput = z.infer<typeof rejectLeaveSchema>;

export const checkConflictSchema = z.object({
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  userId: z.string().min(1, 'User ID is required'),
});

export type CheckConflictInput = z.infer<typeof checkConflictSchema>;
