import { z } from 'zod'

export const updateRoleSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(['ADMIN', 'MEMBER', 'VIEWER']),
})

export type UpdateRoleInput = z.infer<typeof updateRoleSchema>
