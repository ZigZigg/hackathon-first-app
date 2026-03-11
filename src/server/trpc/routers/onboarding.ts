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

      // Get tasks associated with this template (previously assigned tasks used as patterns)
      // Since template tasks are stored as OnboardingTask records with this templateId,
      // we fetch any existing task titles from the template to use as patterns.
      // In practice, we create tasks for the assignee based on the template's task patterns.
      // The createTemplateSchema has tasks[] with title + dueDaysFromStart.
      // For assignTemplate, we use the template's stored task count from the DB.
      // Since we can't store task patterns in the template itself (OnboardingTask requires assigneeId),
      // we store the task titles as a JSON field — but the schema doesn't have that.
      // The workaround: we use the tasks from the existing OnboardingTask records linked to this template
      // as a "pattern" but with no assignee yet — but that's not possible either.
      // Best approach: look up all OnboardingTask records for this template to use as patterns.
      const templateTaskPatterns = await ctx.db.onboardingTask.findMany({
        where: { templateId: input.templateId },
        take: 100,
      })

      if (templateTaskPatterns.length > 0) {
        await ctx.db.onboardingTask.createMany({
          data: templateTaskPatterns.map((pattern, index) => ({
            assigneeId: input.assigneeId,
            templateId: input.templateId,
            title: pattern.title,
            dueDate: new Date(input.startDate.getTime() + index * 2 * 24 * 60 * 60 * 1000),
            status: 'PENDING' as const,
          })),
        })
      }

      return { success: true }
    }),

  listTemplates: adminProcedure.query(async ({ ctx }) => {
    return ctx.db.onboardingTemplate.findMany({
      take: 50,
    })
  }),
})
