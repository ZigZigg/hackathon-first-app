import { describe, it, expect, vi, beforeEach } from 'vitest'
import { TRPCError } from '@trpc/server'
import type { PrismaClient } from '@prisma/client'

vi.mock('@/server/db', () => ({
  db: {} as PrismaClient,
}))

function buildMockDb(overrides: Record<string, unknown> = {}): PrismaClient {
  return {
    user: {
      findMany: vi.fn().mockResolvedValue([]),
      update: vi.fn(),
    },
    ...overrides,
  } as unknown as PrismaClient
}

function makeCtx(role: 'ADMIN' | 'MEMBER' | 'VIEWER', id = 'user-1') {
  return {
    db: buildMockDb(),
    session: { user: { id, role, name: 'Test', email: 'test@example.com' } },
  }
}

const { db: mockDb } = await import('@/server/db')
const { usersRouter } = await import('../users')
const { createCallerFactory } = await import('../../trpc')

const createCaller = createCallerFactory(usersRouter)

describe('users.list', () => {
  it('returns users for ADMIN', async () => {
    const ctx = makeCtx('ADMIN')
    ;(ctx.db.user.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([
      { id: 'u1', name: 'Alice', email: 'alice@x.com', role: 'VIEWER', departmentId: null, managerId: null, leaveBalance: 20 },
    ])
    const caller = createCaller(ctx)
    const result = await caller.list()
    expect(result).toHaveLength(1)
    expect(result[0].name).toBe('Alice')
  })

  it('throws FORBIDDEN for non-ADMIN', async () => {
    const ctx = makeCtx('MEMBER')
    const caller = createCaller(ctx)
    await expect(caller.list()).rejects.toThrow(TRPCError)
  })

  it('throws UNAUTHORIZED when no session', async () => {
    const ctx = { db: buildMockDb(), session: null }
    const caller = createCaller(ctx as Parameters<typeof createCaller>[0])
    await expect(caller.list()).rejects.toThrow(TRPCError)
  })
})

describe('users.updateRole', () => {
  it('updates role for ADMIN', async () => {
    const ctx = makeCtx('ADMIN')
    ;(ctx.db.user.update as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'u2', name: 'Bob', role: 'MEMBER',
    })
    const caller = createCaller(ctx)
    const result = await caller.updateRole({ userId: 'u2', role: 'MEMBER' })
    expect(result.role).toBe('MEMBER')
  })

  it('throws FORBIDDEN for VIEWER', async () => {
    const ctx = makeCtx('VIEWER')
    const caller = createCaller(ctx)
    await expect(caller.updateRole({ userId: 'u2', role: 'MEMBER' })).rejects.toThrow(TRPCError)
  })
})

describe('users.listDirect', () => {
  it('returns direct reports for MEMBER', async () => {
    const ctx = makeCtx('MEMBER', 'mgr-1')
    ;(ctx.db.user.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([
      { id: 'u3', name: 'Carol', email: 'carol@x.com', role: 'VIEWER' },
    ])
    const caller = createCaller(ctx)
    const result = await caller.listDirect()
    expect(result).toHaveLength(1)
    expect(ctx.db.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { managerId: 'mgr-1' } })
    )
  })

  it('throws FORBIDDEN for VIEWER', async () => {
    const ctx = makeCtx('VIEWER')
    const caller = createCaller(ctx)
    await expect(caller.listDirect()).rejects.toThrow(TRPCError)
  })
})
