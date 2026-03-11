import { type PrismaClient } from '@prisma/client'
import { db } from '@/server/db'

type UserRole = 'ADMIN' | 'MEMBER' | 'VIEWER'

export interface Session {
  user: {
    id: string
    role: UserRole
    email: string
    name?: string | null
  }
}

export interface Context {
  session: Session | null
  db: PrismaClient
}

/**
 * Creates the tRPC context for each request.
 * Auth is resolved by individual procedures via NextAuth.
 * For now, session is always null — auth integration is added per-router.
 */
export async function createContext(): Promise<Context> {
  return {
    session: null,
    db,
  }
}
