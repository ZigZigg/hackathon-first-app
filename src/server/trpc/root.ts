import { router } from './trpc'
import { leaveRouter } from './routers/leave'
import { onboardingRouter } from './routers/onboarding'
import { performanceRouter } from './routers/performance'
import { usersRouter } from './routers/users'

export const appRouter = router({
  leave: leaveRouter,
  onboarding: onboardingRouter,
  performance: performanceRouter,
  users: usersRouter,
})

export type AppRouter = typeof appRouter
