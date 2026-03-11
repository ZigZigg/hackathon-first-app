import { describe, it, expect, vi, beforeAll } from 'vitest'
import { TRPCError } from '@trpc/server'
import type { PrismaClient } from '@prisma/client'

// Mock the db module so PrismaClient never tries to connect
vi.mock('@/server/db', () => ({
  db: {} as PrismaClient,
}))

// Mock NextAuth so context.ts can be imported in test environment
vi.mock('@/server/auth', () => ({
  auth: vi.fn().mockResolvedValue(null),
}))

describe('tRPC infrastructure', () => {
  describe('trpc.ts exports', () => {
    it('exports router, publicProcedure, protectedProcedure, adminProcedure, memberProcedure', async () => {
      const trpc = await import('../trpc')
      expect(trpc.router).toBeDefined()
      expect(trpc.publicProcedure).toBeDefined()
      expect(trpc.protectedProcedure).toBeDefined()
      expect(trpc.adminProcedure).toBeDefined()
      expect(trpc.memberProcedure).toBeDefined()
    })
  })

  describe('root.ts exports', () => {
    it('exports appRouter and AppRouter type', async () => {
      const root = await import('../root')
      expect(root.appRouter).toBeDefined()
      expect(typeof root.appRouter).toBe('object')
    })
  })

  describe('context.ts exports', () => {
    it('exports createContext function', async () => {
      const ctx = await import('../context')
      expect(ctx.createContext).toBeDefined()
      expect(typeof ctx.createContext).toBe('function')
    })

    it('createContext returns an object with db property', async () => {
      const { createContext } = await import('../context')
      const context = await createContext()
      expect(context).toHaveProperty('db')
    })

    it('createContext returns session as null when no auth', async () => {
      const { createContext } = await import('../context')
      const context = await createContext()
      expect(context).toHaveProperty('session')
      expect(context.session).toBeNull()
    })
  })

  describe('protectedProcedure guard', () => {
    it('throws UNAUTHORIZED when session is null', async () => {
      const { router, protectedProcedure } = await import('../trpc')
      const mockDb = {} as PrismaClient

      const testRouter = router({
        testProtected: protectedProcedure.query(() => 'ok'),
      })

      const caller = testRouter.createCaller({ session: null, db: mockDb })

      await expect(caller.testProtected()).rejects.toThrow(TRPCError)
      await expect(caller.testProtected()).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
    })
  })

  describe('adminProcedure guard', () => {
    it('throws FORBIDDEN when user role is MEMBER', async () => {
      const { router, adminProcedure } = await import('../trpc')
      const mockDb = {} as PrismaClient

      const testRouter = router({
        testAdmin: adminProcedure.query(() => 'ok'),
      })

      const caller = testRouter.createCaller({
        session: { user: { id: 'user1', role: 'MEMBER', email: 'test@test.com' } },
        db: mockDb,
      })

      await expect(caller.testAdmin()).rejects.toThrow(TRPCError)
      await expect(caller.testAdmin()).rejects.toMatchObject({ code: 'FORBIDDEN' })
    })

    it('throws FORBIDDEN when user role is VIEWER', async () => {
      const { router, adminProcedure } = await import('../trpc')
      const mockDb = {} as PrismaClient

      const testRouter = router({
        testAdmin: adminProcedure.query(() => 'ok'),
      })

      const caller = testRouter.createCaller({
        session: { user: { id: 'user1', role: 'VIEWER', email: 'test@test.com' } },
        db: mockDb,
      })

      await expect(caller.testAdmin()).rejects.toMatchObject({ code: 'FORBIDDEN' })
    })

    it('allows access when user role is ADMIN', async () => {
      const { router, adminProcedure } = await import('../trpc')
      const mockDb = {} as PrismaClient

      const testRouter = router({
        testAdmin: adminProcedure.query(() => 'admin-ok'),
      })

      const caller = testRouter.createCaller({
        session: { user: { id: 'admin1', role: 'ADMIN', email: 'admin@test.com' } },
        db: mockDb,
      })

      await expect(caller.testAdmin()).resolves.toBe('admin-ok')
    })
  })

  describe('memberProcedure guard', () => {
    it('throws FORBIDDEN when user role is VIEWER', async () => {
      const { router, memberProcedure } = await import('../trpc')
      const mockDb = {} as PrismaClient

      const testRouter = router({
        testMember: memberProcedure.query(() => 'ok'),
      })

      const caller = testRouter.createCaller({
        session: { user: { id: 'user1', role: 'VIEWER', email: 'viewer@test.com' } },
        db: mockDb,
      })

      await expect(caller.testMember()).rejects.toMatchObject({ code: 'FORBIDDEN' })
    })

    it('allows access when user role is MEMBER', async () => {
      const { router, memberProcedure } = await import('../trpc')
      const mockDb = {} as PrismaClient

      const testRouter = router({
        testMember: memberProcedure.query(() => 'member-ok'),
      })

      const caller = testRouter.createCaller({
        session: { user: { id: 'user1', role: 'MEMBER', email: 'member@test.com' } },
        db: mockDb,
      })

      await expect(caller.testMember()).resolves.toBe('member-ok')
    })

    it('allows access when user role is ADMIN', async () => {
      const { router, memberProcedure } = await import('../trpc')
      const mockDb = {} as PrismaClient

      const testRouter = router({
        testMember: memberProcedure.query(() => 'admin-as-member-ok'),
      })

      const caller = testRouter.createCaller({
        session: { user: { id: 'admin1', role: 'ADMIN', email: 'admin@test.com' } },
        db: mockDb,
      })

      await expect(caller.testMember()).resolves.toBe('admin-as-member-ok')
    })
  })
})
