import { router, adminProcedure, memberProcedure } from '../trpc'
import { updateRoleSchema } from '@/lib/validations/users'

export const usersRouter = router({
  /**
   * List all users — ADMIN only
   */
  list: adminProcedure.query(async ({ ctx }) => {
    return ctx.db.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        departmentId: true,
        managerId: true,
        leaveBalance: true,
      },
      orderBy: { name: 'asc' },
      take: 100,
    })
  }),

  /**
   * Update a user's role — ADMIN only
   */
  updateRole: adminProcedure
    .input(updateRoleSchema)
    .mutation(async ({ ctx, input }) => {
      return ctx.db.user.update({
        where: { id: input.userId },
        data: { role: input.role },
        select: { id: true, name: true, email: true, role: true },
      })
    }),

  /**
   * List direct reports — MEMBER/ADMIN only
   */
  listDirect: memberProcedure.query(async ({ ctx }) => {
    return ctx.db.user.findMany({
      where: { managerId: ctx.session.user.id },
      select: { id: true, name: true, email: true, role: true },
      orderBy: { name: 'asc' },
      take: 100,
    })
  }),
})
