import { TRPCError } from '@trpc/server'
import { router, protectedProcedure, adminProcedure } from '../trpc'
import {
  createTemplateSchema,
  assignTemplateSchema,
  completeTaskSchema,
} from '@/lib/validations/onboarding'

export const onboardingRouter = router({
  listTasks: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.onboardingTask.findMany({
      where: { assigneeId: ctx.session.user.id },
      include: { template: true },
      orderBy: [{ dueDate: 'asc' }, { createdAt: 'asc' }],
      take: 100,
    })
  }),

  completeTask: protectedProcedure
    .input(completeTaskSchema)
    .mutation(async ({ ctx, input }) => {
      const task = await ctx.db.onboardingTask.findUnique({
        where: { id: input.taskId },
      })

      if (!task) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Task not found' })
      }

      if (task.assigneeId !== ctx.session.user.id) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'You can only complete your own tasks',
        })
      }

      if (task.status === 'DONE') {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Task is already completed',
        })
      }

      return ctx.db.onboardingTask.update({
        where: { id: input.taskId },
        data: { status: 'DONE' },
      })
    }),

  createTemplate: adminProcedure
    .input(createTemplateSchema)
    .mutation(async ({ ctx, input }) => {
      return ctx.db.onboardingTemplate.create({
        data: {
          role: input.role,
          title: input.title,
          taskPatterns: input.tasks,
        },
      })
    }),

  assignTemplate: adminProcedure
    .input(assignTemplateSchema)
    .mutation(async ({ ctx, input }) => {
      const template = await ctx.db.onboardingTemplate.findUnique({
        where: { id: input.templateId },
      })

      if (!template) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Template not found' })
      }

      const assignee = await ctx.db.user.findUnique({ where: { id: input.assigneeId } })
      if (!assignee) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Assignee not found' })
      }

      const patterns = template.taskPatterns as Array<{ title: string; dueDaysFromStart: number }>

      if (patterns.length === 0) return { tasksCreated: 0 }

      await ctx.db.onboardingTask.createMany({
        data: patterns.map((pattern) => ({
          assigneeId: input.assigneeId,
          templateId: input.templateId,
          title: pattern.title,
          dueDate: new Date(input.startDate.getTime() + pattern.dueDaysFromStart * 24 * 60 * 60 * 1000),
          status: 'PENDING' as const,
        })),
      })

      return { tasksCreated: patterns.length }
    }),

  listTemplates: adminProcedure.query(async ({ ctx }) => {
    return ctx.db.onboardingTemplate.findMany({
      take: 50,
    })
  }),
})
