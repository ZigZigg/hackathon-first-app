import { router } from './trpc'
import { leaveRouter } from './routers/leave'

export const appRouter = router({
  leave: leaveRouter,
})

export type AppRouter = typeof appRouter
