import { describe, it, expect, vi, beforeEach } from 'vitest'
import { TRPCError } from '@trpc/server'
import type { PrismaClient } from '@prisma/client'

// Mock @/server/db before importing anything that uses it
vi.mock('@/server/db', () => ({
  db: {} as PrismaClient,
}))

// Mock the AI service so tests don't call Anthropic
vi.mock('@/server/services/ai.service', () => ({
  queryWithContext: vi.fn().mockResolvedValue(
    JSON.stringify({
      approved: true,
      balanceRemaining: 18,
      conflicts: [],
    })
  ),
}))

// Helper to build a mock db for leave procedures
function buildMockDb(overrides: Record<string, unknown> = {}): PrismaClient {
  return {
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    leaveRequest: {
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    leaveType: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    $transaction: vi.fn(),
    ...overrides,
  } as unknown as PrismaClient
}

// Sessions for each role
const viewerSession = { user: { id: 'viewer-1', role: 'VIEWER' as const, email: 'viewer@test.com' } }
const memberSession = { user: { id: 'member-1', role: 'MEMBER' as const, email: 'member@test.com' } }
const adminSession = { user: { id: 'admin-1', role: 'ADMIN' as const, email: 'admin@test.com' } }

async function getLeaveRouter() {
  const { leaveRouter } = await import('../leave')
  return leaveRouter
}

describe('leave tRPC router', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  describe('list', () => {
    it('returns own requests when called as VIEWER (empty array initially)', async () => {
      const leaveRouter = await getLeaveRouter()
      const mockDb = buildMockDb()
      ;(mockDb.leaveRequest.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([])

      const caller = leaveRouter.createCaller({ session: viewerSession, db: mockDb })
      const result = await caller.list()

      expect(Array.isArray(result)).toBe(true)
      expect(result).toHaveLength(0)
    })

    it('throws UNAUTHORIZED when no session', async () => {
      const leaveRouter = await getLeaveRouter()
      const mockDb = buildMockDb()
      const caller = leaveRouter.createCaller({ session: null, db: mockDb })

      await expect(caller.list()).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
    })
  })

  describe('getBalance', () => {
    it('returns a number when authenticated', async () => {
      const leaveRouter = await getLeaveRouter()
      const mockDb = buildMockDb()
      ;(mockDb.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: memberSession.user.id,
        leaveBalance: 20,
      })

      const caller = leaveRouter.createCaller({ session: memberSession, db: mockDb })
      const result = await caller.getBalance()

      expect(typeof result.balance).toBe('number')
      expect(result.balance).toBe(20)
    })
  })

  describe('create', () => {
    it('throws UNAUTHORIZED when no session', async () => {
      const leaveRouter = await getLeaveRouter()
      const mockDb = buildMockDb()
      const caller = leaveRouter.createCaller({ session: null, db: mockDb })

      await expect(
        caller.create({
          leaveTypeId: 'type-1',
          startDate: new Date('2026-04-01'),
          endDate: new Date('2026-04-03'),
        })
      ).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
    })

    it('throws BAD_REQUEST when user has insufficient leave balance', async () => {
      const leaveRouter = await getLeaveRouter()
      const mockDb = buildMockDb()
      ;(mockDb.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: memberSession.user.id,
        leaveBalance: 0,
        managerId: 'manager-1',
      })

      const caller = leaveRouter.createCaller({ session: memberSession, db: mockDb })

      await expect(
        caller.create({
          leaveTypeId: 'type-1',
          startDate: new Date('2026-04-01'),
          endDate: new Date('2026-04-05'),
        })
      ).rejects.toMatchObject({ code: 'BAD_REQUEST', message: 'Insufficient leave balance' })
    })

    it('throws BAD_REQUEST when user has no manager assigned', async () => {
      const leaveRouter = await getLeaveRouter()
      const mockDb = buildMockDb()
      ;(mockDb.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: memberSession.user.id,
        leaveBalance: 20,
        managerId: null,
      })

      const caller = leaveRouter.createCaller({ session: memberSession, db: mockDb })

      await expect(
        caller.create({
          leaveTypeId: 'type-1',
          startDate: new Date('2026-04-01'),
          endDate: new Date('2026-04-03'),
        })
      ).rejects.toMatchObject({ code: 'BAD_REQUEST', message: 'No manager assigned to your account' })
    })
  })

  describe('approve', () => {
    it('throws FORBIDDEN when called as VIEWER', async () => {
      const leaveRouter = await getLeaveRouter()
      const mockDb = buildMockDb()
      const caller = leaveRouter.createCaller({ session: viewerSession, db: mockDb })

      await expect(
        caller.approve({ id: 'leave-1' })
      ).rejects.toMatchObject({ code: 'FORBIDDEN' })
    })

    it('throws FORBIDDEN when MEMBER is not the assigned manager', async () => {
      const leaveRouter = await getLeaveRouter()
      const mockDb = buildMockDb()
      ;(mockDb.leaveRequest.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: 'leave-1',
        status: 'PENDING',
        managerId: 'different-manager-id',
        userId: 'user-1',
        days: 3,
      })

      const caller = leaveRouter.createCaller({ session: memberSession, db: mockDb })

      await expect(
        caller.approve({ id: 'leave-1' })
      ).rejects.toMatchObject({ code: 'FORBIDDEN', message: 'You are not the assigned manager for this request' })
    })
  })

  describe('reject', () => {
    it('throws FORBIDDEN when called as VIEWER', async () => {
      const leaveRouter = await getLeaveRouter()
      const mockDb = buildMockDb()
      const caller = leaveRouter.createCaller({ session: viewerSession, db: mockDb })

      await expect(
        caller.reject({ id: 'leave-1', managerNote: 'Denied due to staffing' })
      ).rejects.toMatchObject({ code: 'FORBIDDEN' })
    })

    it('throws FORBIDDEN when MEMBER is not the assigned manager', async () => {
      const leaveRouter = await getLeaveRouter()
      const mockDb = buildMockDb()
      ;(mockDb.leaveRequest.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: 'leave-1',
        status: 'PENDING',
        managerId: 'different-manager-id',
        userId: 'user-1',
        days: 3,
      })

      const caller = leaveRouter.createCaller({ session: memberSession, db: mockDb })

      await expect(
        caller.reject({ id: 'leave-1', managerNote: 'Denied due to staffing' })
      ).rejects.toMatchObject({ code: 'FORBIDDEN', message: 'You are not the assigned manager for this request' })
    })
  })

  describe('checkConflict', () => {
    it('returns conflict shape when authenticated', async () => {
      const leaveRouter = await getLeaveRouter()
      const mockDb = buildMockDb()
      ;(mockDb.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: memberSession.user.id,
        leaveBalance: 18,
        departmentId: 'dept-1',
      })
      ;(mockDb.leaveRequest.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([])

      const caller = leaveRouter.createCaller({ session: memberSession, db: mockDb })
      const result = await caller.checkConflict({
        startDate: new Date('2026-04-01'),
        endDate: new Date('2026-04-03'),
      })

      expect(result).toHaveProperty('approved')
      expect(result).toHaveProperty('balanceRemaining')
      expect(result).toHaveProperty('conflicts')
      expect(Array.isArray(result.conflicts)).toBe(true)
    })
  })

  describe('listApprovals', () => {
    it('throws FORBIDDEN when called as VIEWER', async () => {
      const leaveRouter = await getLeaveRouter()
      const mockDb = buildMockDb()
      const caller = leaveRouter.createCaller({ session: viewerSession, db: mockDb })

      await expect(caller.listApprovals()).rejects.toMatchObject({ code: 'FORBIDDEN' })
    })
  })
})
