import { TRPCError } from '@trpc/server'
import { router, protectedProcedure, memberProcedure } from '../trpc'
import {
  createLeaveSchema,
  approveLeaveSchema,
  rejectLeaveSchema,
  checkConflictSchema,
} from '@/lib/validations/leave'
import { queryWithContext } from '@/server/services/ai.service'

export const leaveRouter = router({
  /**
   * List leave requests.
   * VIEWER: own requests only.
   * MEMBER/ADMIN: all requests.
   */
  list: protectedProcedure.query(async ({ ctx }) => {
    const { db, session } = ctx
    const isViewer = session.user.role === 'VIEWER'

    return db.leaveRequest.findMany({
      where: isViewer ? { userId: session.user.id } : undefined,
      include: {
        user: { select: { name: true, email: true } },
        leaveType: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    })
  }),

  /**
   * Get leave balance for the authenticated user.
   */
  getBalance: protectedProcedure.query(async ({ ctx }) => {
    const { db, session } = ctx
    const user = await db.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, leaveBalance: true },
    })
    if (!user) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'User not found' })
    }
    return { balance: user.leaveBalance, userId: user.id }
  }),

  /**
   * List all leave types.
   */
  listTypes: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.leaveType.findMany()
  }),

  /**
   * Create a leave request.
   */
  create: protectedProcedure.input(createLeaveSchema).mutation(async ({ ctx, input }) => {
    const { db, session } = ctx
    const { leaveTypeId, startDate, endDate, reason } = input

    const user = await db.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, leaveBalance: true, managerId: true },
    })

    if (!user) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'User not found' })
    }

    if (!user.managerId) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'No manager assigned to your account',
      })
    }

    const days =
      Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1

    if (user.leaveBalance < days) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'Insufficient leave balance',
      })
    }

    return db.leaveRequest.create({
      data: {
        userId: session.user.id,
        leaveTypeId,
        startDate,
        endDate,
        days,
        reason,
        status: 'PENDING',
        managerId: user.managerId,
      },
    })
  }),

  /**
   * Approve a leave request (MEMBER or ADMIN only).
   */
  approve: memberProcedure.input(approveLeaveSchema).mutation(async ({ ctx, input }) => {
    const { db } = ctx
    const { id, managerNote } = input

    const request = await db.leaveRequest.findUnique({
      where: { id },
    })

    if (!request) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Leave request not found' })
    }

    if (request.managerId !== ctx.session.user.id && ctx.session.user.role !== 'ADMIN') {
      throw new TRPCError({ code: 'FORBIDDEN', message: 'You are not the assigned manager for this request' })
    }

    if (request.status !== 'PENDING') {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'Leave request has already been approved or rejected',
      })
    }

    return db.$transaction(async (tx) => {
      const currentUser = await tx.user.findUnique({
        where: { id: request.userId },
        select: { leaveBalance: true },
      })

      if (!currentUser || currentUser.leaveBalance < request.days) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Employee has insufficient leave balance to approve this request',
        })
      }

      const updated = await tx.leaveRequest.update({
        where: { id },
        data: { status: 'APPROVED', managerNote: managerNote ?? null },
      })

      await tx.user.update({
        where: { id: request.userId },
        data: { leaveBalance: { decrement: request.days } },
      })

      return updated
    })
  }),

  /**
   * Reject a leave request (MEMBER or ADMIN only).
   */
  reject: memberProcedure.input(rejectLeaveSchema).mutation(async ({ ctx, input }) => {
    const { db } = ctx
    const { id, managerNote } = input

    const request = await db.leaveRequest.findUnique({
      where: { id },
    })

    if (!request) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Leave request not found' })
    }

    if (request.managerId !== ctx.session.user.id && ctx.session.user.role !== 'ADMIN') {
      throw new TRPCError({ code: 'FORBIDDEN', message: 'You are not the assigned manager for this request' })
    }

    if (request.status !== 'PENDING') {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'Leave request has already been approved or rejected',
      })
    }

    return db.leaveRequest.update({
      where: { id },
      data: { status: 'REJECTED', managerNote },
    })
  }),

  /**
   * Check for leave conflicts using AI analysis.
   */
  checkConflict: protectedProcedure.input(checkConflictSchema).query(async ({ ctx, input }) => {
    const { db, session } = ctx
    const { startDate, endDate } = input

    const user = await db.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, leaveBalance: true, departmentId: true },
    })

    if (!user) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'User not found' })
    }

    // Fetch approved leaves in the same department overlapping the date range
    const departmentLeaves =
      user.departmentId
        ? await db.leaveRequest.findMany({
            where: {
              status: 'APPROVED',
              user: { departmentId: user.departmentId },
              startDate: { lte: endDate },
              endDate: { gte: startDate },
            },
            include: {
              user: { select: { name: true, email: true } },
            },
          })
        : []

    const context = {
      requestingUser: {
        id: user.id,
        leaveBalance: user.leaveBalance,
        departmentId: user.departmentId,
      },
      requestedLeave: { startDate, endDate },
      departmentLeaves: departmentLeaves.map((l) => ({
        userName: l.user.name ?? l.user.email,
        startDate: l.startDate,
        endDate: l.endDate,
      })),
    }

    const question =
      'Given this context, return JSON: { approved: boolean, balanceRemaining: number, conflicts: [{userName: string, dates: string}], suggestion?: string, warning?: string }'

    const systemPrompt =
      'You are an HR assistant. Analyze leave conflicts and respond ONLY with valid JSON.'

    let parsed: {
      approved: boolean
      balanceRemaining: number
      conflicts: { userName: string; dates: string }[]
      suggestion?: string
      warning?: string
    }

    try {
      const raw = await queryWithContext(context, question, systemPrompt)
      parsed = JSON.parse(raw) as typeof parsed
    } catch {
      parsed = {
        approved: true,
        balanceRemaining: user.leaveBalance,
        conflicts: [],
      }
    }

    return parsed
  }),

  /**
   * List pending approvals (MEMBER or ADMIN only).
   */
  listApprovals: memberProcedure.query(async ({ ctx }) => {
    const isMember = ctx.session.user.role === 'MEMBER'
    return ctx.db.leaveRequest.findMany({
      where: {
        status: 'PENDING',
        ...(isMember ? { managerId: ctx.session.user.id } : {}),
      },
      include: {
        user: { select: { name: true, email: true, departmentId: true } },
        leaveType: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    })
  }),
})
