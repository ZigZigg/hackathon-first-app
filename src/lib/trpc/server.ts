import { createCallerFactory } from '@/server/trpc/trpc'
import { appRouter } from '@/server/trpc/root'
import { createContext } from '@/server/trpc/context'

export const createCaller = createCallerFactory(appRouter)

/**
 * Use this in Server Components and Server Actions.
 * Example: const caller = await createServerCaller()
 *          const data = await caller.leave.list()
 */
export async function createServerCaller() {
  const ctx = await createContext()
  return createCaller(ctx)
}
