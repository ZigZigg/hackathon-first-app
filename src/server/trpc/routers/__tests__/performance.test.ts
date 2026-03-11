import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { PrismaClient } from '@prisma/client'

// Mock @/server/db before importing anything that uses it
vi.mock('@/server/db', () => ({
  db: {} as PrismaClient,
}))

// Mock the AI service so tests don't call Anthropic
vi.mock('@/server/services/ai.service', () => ({
  queryWithContext: vi.fn().mockResolvedValue(
    'This employee demonstrated strong performance across all metrics.'
  ),
}))

// Helper to build a mock db for performance procedures
function buildMockDb(overrides: Record<string, unknown> = {}): PrismaClient {
  return {
    reviewCycle: {
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn(),
    },
    reviewEntry: {
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn(),
      upsert: vi.fn(),
      update: vi.fn(),
    },
    ...overrides,
  } as unknown as PrismaClient
}

// Sessions for each role
const viewerSession = { user: { id: 'viewer-1', role: 'VIEWER' as const, email: 'viewer@test.com' } }
const memberSession = { user: { id: 'member-1', role: 'MEMBER' as const, email: 'member@test.com' } }
const adminSession = { user: { id: 'admin-1', role: 'ADMIN' as const, email: 'admin@test.com' } }

async function getPerformanceRouter() {
  const { performanceRouter } = await import('../performance')
  return performanceRouter
}

describe('performance tRPC router', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  describe('listCycles', () => {
    it('returns array when called as VIEWER (accessible to all roles)', async () => {
      const performanceRouter = await getPerformanceRouter()
      const mockDb = buildMockDb()
      ;(mockDb.reviewCycle.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([])

      const caller = performanceRouter.createCaller({ session: viewerSession, db: mockDb })
      const result = await caller.listCycles()

      expect(Array.isArray(result)).toBe(true)
    })

    it('throws UNAUTHORIZED when no session', async () => {
      const performanceRouter = await getPerformanceRouter()
      const mockDb = buildMockDb()
      const caller = performanceRouter.createCaller({ session: null, db: mockDb })

      await expect(caller.listCycles()).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
    })
  })

  describe('createCycle', () => {
    it('throws FORBIDDEN when called as VIEWER', async () => {
      const performanceRouter = await getPerformanceRouter()
      const mockDb = buildMockDb()
      const caller = performanceRouter.createCaller({ session: viewerSession, db: mockDb })

      await expect(
        caller.createCycle({
          title: 'Q1 2026 Review',
          startDate: new Date('2026-01-01'),
          endDate: new Date('2026-03-31'),
        })
      ).rejects.toMatchObject({ code: 'FORBIDDEN' })
    })

    it('throws FORBIDDEN when called as MEMBER', async () => {
      const performanceRouter = await getPerformanceRouter()
      const mockDb = buildMockDb()
      const caller = performanceRouter.createCaller({ session: memberSession, db: mockDb })

      await expect(
        caller.createCycle({
          title: 'Q1 2026 Review',
          startDate: new Date('2026-01-01'),
          endDate: new Date('2026-03-31'),
        })
      ).rejects.toMatchObject({ code: 'FORBIDDEN' })
    })
  })

  describe('submitReview', () => {
    it('throws FORBIDDEN when called as VIEWER', async () => {
      const performanceRouter = await getPerformanceRouter()
      const mockDb = buildMockDb()
      const caller = performanceRouter.createCaller({ session: viewerSession, db: mockDb })

      await expect(
        caller.submitReview({
          cycleId: 'cycle-1',
          revieweeId: 'user-2',
          ratings: { performance: 4, collaboration: 3, growth: 5 },
        })
      ).rejects.toMatchObject({ code: 'FORBIDDEN' })
    })

    it('happy path: MEMBER can submit a review (upsert works)', async () => {
      const performanceRouter = await getPerformanceRouter()
      const mockDb = buildMockDb()
      const mockEntry = {
        id: 'entry-1',
        cycleId: 'cycle-1',
        revieweeId: 'user-2',
        reviewerId: memberSession.user.id,
        ratings: { performance: 4, collaboration: 3, growth: 5 },
        status: 'SUBMITTED',
        createdAt: new Date(),
        updatedAt: new Date(),
      }
      ;(mockDb.reviewEntry.upsert as ReturnType<typeof vi.fn>).mockResolvedValue(mockEntry)

      const caller = performanceRouter.createCaller({ session: memberSession, db: mockDb })
      const result = await caller.submitReview({
        cycleId: 'cycle-1',
        revieweeId: 'user-2',
        ratings: { performance: 4, collaboration: 3, growth: 5 },
      })

      expect(result).toMatchObject({ id: 'entry-1', status: 'SUBMITTED' })
    })
  })

  describe('generateSummary', () => {
    it('throws FORBIDDEN when called as VIEWER', async () => {
      const performanceRouter = await getPerformanceRouter()
      const mockDb = buildMockDb()
      const caller = performanceRouter.createCaller({ session: viewerSession, db: mockDb })

      await expect(
        caller.generateSummary({ entryId: 'entry-1' })
      ).rejects.toMatchObject({ code: 'FORBIDDEN' })
    })

    it('throws FORBIDDEN when called as MEMBER', async () => {
      const performanceRouter = await getPerformanceRouter()
      const mockDb = buildMockDb()
      const caller = performanceRouter.createCaller({ session: memberSession, db: mockDb })

      await expect(
        caller.generateSummary({ entryId: 'entry-1' })
      ).rejects.toMatchObject({ code: 'FORBIDDEN' })
    })
  })

  describe('myReviews', () => {
    it('returns array when authenticated as VIEWER', async () => {
      const performanceRouter = await getPerformanceRouter()
      const mockDb = buildMockDb()
      ;(mockDb.reviewEntry.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([])

      const caller = performanceRouter.createCaller({ session: viewerSession, db: mockDb })
      const result = await caller.myReviews()

      expect(Array.isArray(result)).toBe(true)
    })
  })
})
