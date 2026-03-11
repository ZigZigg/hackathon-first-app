import { TRPCError } from '@trpc/server'
import { router, protectedProcedure, adminProcedure, memberProcedure } from '../trpc'
import { createCycleSchema, submitReviewSchema, generateSummarySchema } from '@/lib/validations/performance'
import { queryWithContext } from '@/server/services/ai.service'

export const performanceRouter = router({
  listCycles: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.reviewCycle.findMany({
      orderBy: { startDate: 'desc' },
      take: 50,
    })
  }),

  createCycle: adminProcedure.input(createCycleSchema).mutation(async ({ ctx, input }) => {
    return ctx.db.reviewCycle.create({
      data: {
        title: input.title,
        startDate: input.startDate,
        endDate: input.endDate,
        status: 'ACTIVE',
      },
    })
  }),

  submitReview: memberProcedure.input(submitReviewSchema).mutation(async ({ ctx, input }) => {
    if (input.revieweeId === ctx.session.user.id) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'You cannot submit a review for yourself' })
    }
    return ctx.db.reviewEntry.upsert({
      where: {
        cycleId_revieweeId_reviewerId: {
          cycleId: input.cycleId,
          revieweeId: input.revieweeId,
          reviewerId: ctx.session.user.id,
        },
      },
      create: {
        cycleId: input.cycleId,
        revieweeId: input.revieweeId,
        reviewerId: ctx.session.user.id,
        ratings: input.ratings,
        status: 'SUBMITTED',
      },
      update: {
        ratings: input.ratings,
        status: 'SUBMITTED',
      },
    })
  }),

  generateSummary: adminProcedure.input(generateSummarySchema).mutation(async ({ ctx, input }) => {
    const entry = await ctx.db.reviewEntry.findUnique({
      where: { id: input.entryId },
      include: {
        reviewee: { select: { name: true, email: true } },
      },
    })

    if (!entry) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Review entry not found' })
    }

    const summary = await queryWithContext(
      { revieweeName: entry.reviewee.name, ratings: entry.ratings },
      'Write a 3-sentence professional performance review summary for this employee based on their ratings.',
      'You are an HR assistant. Write professional, concise performance review summaries.'
    )

    return ctx.db.reviewEntry.update({
      where: { id: entry.id },
      data: { aiSummary: summary },
    })
  }),

  myReviews: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.reviewEntry.findMany({
      where: { revieweeId: ctx.session.user.id },
      include: {
        cycle: true,
        reviewer: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    })
  }),
})
