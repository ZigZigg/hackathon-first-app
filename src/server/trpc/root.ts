import { router } from './trpc'
import { leaveRouter } from './routers/leave'
import { onboardingRouter } from './routers/onboarding'

export const appRouter = router({
  leave: leaveRouter,
  onboarding: onboardingRouter,
})

export type AppRouter = typeof appRouter
