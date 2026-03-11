import { z } from 'zod';

export const createTemplateSchema = z.object({
  role: z.string().min(1, 'Role is required').max(255),
  title: z.string().min(1, 'Title is required').max(500),
  tasks: z
    .array(
      z.object({
        title: z.string().min(1, 'Task title is required').max(500),
        dueDaysFromStart: z.number().int().min(0, 'Due days must be 0 or greater'),
      }),
    )
    .min(1, 'At least one task is required'),
});

export type CreateTemplateInput = z.infer<typeof createTemplateSchema>;

export const assignTemplateSchema = z.object({
  templateId: z.string().min(1, 'Template ID is required'),
  assigneeId: z.string().min(1, 'Assignee ID is required'),
  startDate: z.coerce.date(),
});

export type AssignTemplateInput = z.infer<typeof assignTemplateSchema>;

export const completeTaskSchema = z.object({
  taskId: z.string().min(1, 'Task ID is required'),
});

export type CompleteTaskInput = z.infer<typeof completeTaskSchema>;
