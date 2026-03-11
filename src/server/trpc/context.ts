import { type PrismaClient } from '@prisma/client'
import { db } from '@/server/db'
import { auth } from '@/server/auth'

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

export async function createContext(_opts?: { req: Request }): Promise<Context> {
  const nextAuthSession = await auth()
  const rawUser = nextAuthSession?.user
  const session =
    rawUser
      ? ({
          user: {
            id: (rawUser as { id?: string }).id ?? '',
            role: ((rawUser as { role?: string }).role ?? 'VIEWER') as UserRole,
            email: rawUser.email ?? '',
            name: rawUser.name ?? null,
          },
        } satisfies Session)
      : null

  return { session, db }
}
