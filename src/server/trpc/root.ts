import { router } from './trpc'

export const appRouter = router({
  // routers added here as features are built
})

export type AppRouter = typeof appRouter
