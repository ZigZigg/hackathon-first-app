import { router } from './trpc'
import { leaveRouter } from './routers/leave'
import { onboardingRouter } from './routers/onboarding'
import { performanceRouter } from './routers/performance'

export const appRouter = router({
  leave: leaveRouter,
  onboarding: onboardingRouter,
  performance: performanceRouter,
})

export type AppRouter = typeof appRouter
