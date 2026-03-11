import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { PrismaClient } from '@prisma/client'

// Mock @/server/db before importing anything that uses it
vi.mock('@/server/db', () => ({
  db: {} as PrismaClient,
}))

// Helper to build a mock db for onboarding procedures
function buildMockDb(overrides: Record<string, unknown> = {}): PrismaClient {
  return {
    onboardingTask: {
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn(),
      create: vi.fn(),
      createMany: vi.fn(),
      update: vi.fn(),
    },
    onboardingTemplate: {
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn(),
      create: vi.fn(),
    },
    ...overrides,
  } as unknown as PrismaClient
}

// Sessions for each role
const viewerSession = { user: { id: 'viewer-1', role: 'VIEWER' as const, email: 'viewer@test.com' } }
const memberSession = { user: { id: 'member-1', role: 'MEMBER' as const, email: 'member@test.com' } }
const adminSession = { user: { id: 'admin-1', role: 'ADMIN' as const, email: 'admin@test.com' } }

async function getOnboardingRouter() {
  const { onboardingRouter } = await import('../onboarding')
  return onboardingRouter
}

describe('onboarding tRPC router', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  describe('listTasks', () => {
    it('returns empty array when authenticated as VIEWER', async () => {
      const onboardingRouter = await getOnboardingRouter()
      const mockDb = buildMockDb()
      ;(mockDb.onboardingTask.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([])

      const caller = onboardingRouter.createCaller({ session: viewerSession, db: mockDb })
      const result = await caller.listTasks()

      expect(Array.isArray(result)).toBe(true)
      expect(result).toHaveLength(0)
    })

    it('throws UNAUTHORIZED when no session', async () => {
      const onboardingRouter = await getOnboardingRouter()
      const mockDb = buildMockDb()
      const caller = onboardingRouter.createCaller({ session: null, db: mockDb })

      await expect(caller.listTasks()).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
    })
  })

  describe('completeTask', () => {
    it('throws FORBIDDEN when task.assigneeId !== caller id', async () => {
      const onboardingRouter = await getOnboardingRouter()
      const mockDb = buildMockDb()
      ;(mockDb.onboardingTask.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: 'task-1',
        assigneeId: 'different-user-id',
        status: 'PENDING',
      })

      const caller = onboardingRouter.createCaller({ session: memberSession, db: mockDb })

      await expect(
        caller.completeTask({ taskId: 'task-1' })
      ).rejects.toMatchObject({ code: 'FORBIDDEN', message: 'You can only complete your own tasks' })
    })
  })

  describe('createTemplate', () => {
    it('throws FORBIDDEN when called as VIEWER', async () => {
      const onboardingRouter = await getOnboardingRouter()
      const mockDb = buildMockDb()
      const caller = onboardingRouter.createCaller({ session: viewerSession, db: mockDb })

      await expect(
        caller.createTemplate({
          role: 'Engineer',
          title: 'Engineering Onboarding',
          tasks: [{ title: 'Setup laptop', dueDaysFromStart: 0 }],
        })
      ).rejects.toMatchObject({ code: 'FORBIDDEN' })
    })

    it('throws FORBIDDEN when called as MEMBER', async () => {
      const onboardingRouter = await getOnboardingRouter()
      const mockDb = buildMockDb()
      const caller = onboardingRouter.createCaller({ session: memberSession, db: mockDb })

      await expect(
        caller.createTemplate({
          role: 'Engineer',
          title: 'Engineering Onboarding',
          tasks: [{ title: 'Setup laptop', dueDaysFromStart: 0 }],
        })
      ).rejects.toMatchObject({ code: 'FORBIDDEN' })
    })
  })

  describe('assignTemplate', () => {
    it('throws FORBIDDEN when called as VIEWER', async () => {
      const onboardingRouter = await getOnboardingRouter()
      const mockDb = buildMockDb()
      const caller = onboardingRouter.createCaller({ session: viewerSession, db: mockDb })

      await expect(
        caller.assignTemplate({
          templateId: 'template-1',
          assigneeId: 'user-1',
          startDate: new Date('2026-04-01'),
        })
      ).rejects.toMatchObject({ code: 'FORBIDDEN' })
    })
  })

  describe('listTemplates', () => {
    it('throws FORBIDDEN when called as VIEWER', async () => {
      const onboardingRouter = await getOnboardingRouter()
      const mockDb = buildMockDb()
      const caller = onboardingRouter.createCaller({ session: viewerSession, db: mockDb })

      await expect(caller.listTemplates()).rejects.toMatchObject({ code: 'FORBIDDEN' })
    })

    it('ADMIN gets templates list', async () => {
      const onboardingRouter = await getOnboardingRouter()
      const mockDb = buildMockDb()
      const mockTemplates = [
        { id: 'tmpl-1', role: 'Engineer', title: 'Engineering Onboarding', taskPatterns: [], createdAt: new Date() },
        { id: 'tmpl-2', role: 'Designer', title: 'Design Onboarding', taskPatterns: [], createdAt: new Date() },
      ]
      ;(mockDb.onboardingTemplate.findMany as ReturnType<typeof vi.fn>).mockResolvedValue(mockTemplates)

      const caller = onboardingRouter.createCaller({ session: adminSession, db: mockDb })
      const result = await caller.listTemplates()

      expect(Array.isArray(result)).toBe(true)
      expect(result).toHaveLength(2)
      expect(result[0]).toMatchObject({ role: 'Engineer', title: 'Engineering Onboarding' })
    })
  })

  describe('createTemplate happy path', () => {
    it('ADMIN creates template successfully and returns template with id', async () => {
      const onboardingRouter = await getOnboardingRouter()
      const mockDb = buildMockDb()
      const mockTemplate = {
        id: 'tmpl-new-1',
        role: 'Engineer',
        title: 'Engineering Onboarding',
        taskPatterns: [{ title: 'Setup laptop', dueDaysFromStart: 0 }],
        createdAt: new Date(),
      }
      ;(mockDb.onboardingTemplate.create as ReturnType<typeof vi.fn>).mockResolvedValue(mockTemplate)

      const caller = onboardingRouter.createCaller({ session: adminSession, db: mockDb })
      const result = await caller.createTemplate({
        role: 'Engineer',
        title: 'Engineering Onboarding',
        tasks: [{ title: 'Setup laptop', dueDaysFromStart: 0 }],
      })

      expect(result).toMatchObject({ id: 'tmpl-new-1', role: 'Engineer' })
      expect(mockDb.onboardingTemplate.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            taskPatterns: [{ title: 'Setup laptop', dueDaysFromStart: 0 }],
          }),
        })
      )
    })
  })

  describe('assignTemplate happy path', () => {
    it('ADMIN assigns template with patterns → creates OnboardingTask records', async () => {
      const onboardingRouter = await getOnboardingRouter()
      const mockDb = buildMockDb()

      const taskPatterns = [
        { title: 'Setup laptop', dueDaysFromStart: 0 },
        { title: 'Meet the team', dueDaysFromStart: 3 },
      ]
      const mockTemplate = {
        id: 'tmpl-1',
        role: 'Engineer',
        title: 'Engineering Onboarding',
        taskPatterns,
        createdAt: new Date(),
      }
      const mockAssignee = { id: 'user-2', name: 'New Hire', email: 'newhire@test.com' }

      ;(mockDb.onboardingTemplate.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(mockTemplate)
      ;(mockDb as unknown as { user: { findUnique: ReturnType<typeof vi.fn> } }).user = { findUnique: vi.fn().mockResolvedValue(mockAssignee) }
      ;(mockDb.onboardingTask.createMany as ReturnType<typeof vi.fn>).mockResolvedValue({ count: 2 })

      const caller = onboardingRouter.createCaller({ session: adminSession, db: mockDb })
      const result = await caller.assignTemplate({
        templateId: 'tmpl-1',
        assigneeId: 'user-2',
        startDate: new Date('2026-04-01'),
      })

      expect(result).toMatchObject({ tasksCreated: 2 })
      expect(mockDb.onboardingTask.createMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.arrayContaining([
            expect.objectContaining({ title: 'Setup laptop', assigneeId: 'user-2' }),
            expect.objectContaining({ title: 'Meet the team', assigneeId: 'user-2' }),
          ]),
        })
      )
    })
  })

  describe('completeTask happy path', () => {
    it('owner completes task successfully', async () => {
      const onboardingRouter = await getOnboardingRouter()
      const mockDb = buildMockDb()
      const mockTask = {
        id: 'task-1',
        assigneeId: 'member-1',
        title: 'Setup laptop',
        status: 'PENDING',
      }
      const updatedTask = { ...mockTask, status: 'DONE' }
      ;(mockDb.onboardingTask.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(mockTask)
      ;(mockDb.onboardingTask.update as ReturnType<typeof vi.fn>).mockResolvedValue(updatedTask)

      const caller = onboardingRouter.createCaller({ session: memberSession, db: mockDb })
      const result = await caller.completeTask({ taskId: 'task-1' })

      expect(result).toMatchObject({ status: 'DONE' })
      expect(mockDb.onboardingTask.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { status: 'DONE' },
        })
      )
    })
  })
})
