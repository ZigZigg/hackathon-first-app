'use client'

import { memo } from 'react'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { CalendarDays, Clock, ClipboardList, ChevronRight, TrendingUp } from 'lucide-react'
import { api } from '@/lib/trpc/client'
import { Button } from '@/components/ui/button'

// Hoisted static JSX to avoid recreating on every render (rendering-hoist-jsx)
const QUICK_ACTIONS = [
  { href: '/leave/request', label: 'Request Leave', icon: CalendarDays },
  { href: '/leave/my', label: 'My Leaves', icon: ClipboardList },
  { href: '/onboarding/tasks', label: 'My Tasks', icon: ClipboardList },
  { href: '/performance/reviews', label: 'My Reviews', icon: TrendingUp },
] as const

type KpiCardProps = {
  icon: React.ComponentType<{ className?: string }>
  value: string | number
  label: string
  sublabel?: string
  gradient: string
  iconBg: string
  iconColor: string
}

// Extracted to memoized component to allow early returns in parent (rerender-memo)
const KpiCard = memo(function KpiCard({
  icon: Icon,
  value,
  label,
  sublabel,
  gradient,
  iconBg,
  iconColor,
}: KpiCardProps) {
  return (
    <div className={`relative overflow-hidden rounded-xl border bg-card shadow-sm hover:shadow-md transition-shadow p-6 ${gradient}`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="mt-2 text-4xl font-bold tracking-tight text-foreground">{value}</p>
          {sublabel ? (
            <p className="mt-1 text-sm text-muted-foreground">{sublabel}</p>
          ) : null}
        </div>
        <div className={`p-3 rounded-lg ${iconBg}`}>
          <Icon className={`h-6 w-6 ${iconColor}`} />
        </div>
      </div>
    </div>
  )
})

function KpiSkeleton() {
  return (
    <div className="rounded-xl border bg-card shadow-sm p-6 animate-pulse">
      <div className="flex items-start justify-between">
        <div className="space-y-2 flex-1">
          <div className="h-4 w-24 rounded bg-muted" />
          <div className="h-10 w-16 rounded bg-muted" />
          <div className="h-3 w-32 rounded bg-muted" />
        </div>
        <div className="h-12 w-12 rounded-lg bg-muted" />
      </div>
    </div>
  )
}

export default function DashboardPage() {
  const { data: session } = useSession()
  const userName = (session?.user as { name?: string | null } | undefined)?.name
  const role = (session?.user as { role?: string } | undefined)?.role

  const balanceQuery = api.leave.getBalance.useQuery()
  const balance = balanceQuery.data?.balance

  const shouldFetchApprovals = role === 'MEMBER' || role === 'ADMIN'
  const approvalsQuery = api.leave.listApprovals.useQuery(undefined, {
    enabled: shouldFetchApprovals,
  })

  const isLoadingBalance = balanceQuery.isLoading
  const isLoadingApprovals = approvalsQuery.isLoading && shouldFetchApprovals

  return (
    <div className="space-y-8">
      {/* Hero header */}
      <div className="rounded-xl border bg-gradient-to-br from-blue-500 to-indigo-600 p-8 text-white shadow-sm">
        <p className="text-blue-100 text-sm font-medium uppercase tracking-wide">HR Portal</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">
          {userName ? `Welcome back, ${userName.split(' ')[0]}` : 'Welcome back'}
        </h1>
        <p className="mt-2 text-blue-100">
          Here&apos;s an overview of your HR activity today.
        </p>
      </div>

      {/* KPI Cards */}
      <div>
        <h2 className="text-lg font-semibold text-foreground mb-4">At a Glance</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {isLoadingBalance ? (
            <KpiSkeleton />
          ) : (
            <KpiCard
              icon={CalendarDays}
              value={balance ?? 0}
              label="Leave Balance"
              sublabel="days remaining this year"
              gradient=""
              iconBg="bg-blue-100"
              iconColor="text-blue-600"
            />
          )}

          {shouldFetchApprovals ? (
            isLoadingApprovals ? (
              <KpiSkeleton />
            ) : (
              <KpiCard
                icon={Clock}
                value={approvalsQuery.data?.length ?? 0}
                label="Pending Approvals"
                sublabel="requests awaiting action"
                gradient=""
                iconBg="bg-amber-100"
                iconColor="text-amber-600"
              />
            )
          ) : null}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="rounded-xl border bg-card shadow-sm p-6">
        <h2 className="text-lg font-semibold text-foreground mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {QUICK_ACTIONS.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href}>
              <div className="flex items-center justify-between rounded-lg border border-border bg-background px-4 py-3 hover:bg-muted/50 transition-colors group cursor-pointer">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-md bg-primary/10 text-primary">
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="text-sm font-medium text-foreground">{label}</span>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* CTA row */}
      <div className="flex flex-wrap gap-3">
        <Link href="/leave/request">
          <Button>Request Leave</Button>
        </Link>
        {shouldFetchApprovals ? (
          <Link href="/leave/approvals">
            <Button variant="outline">View Approvals</Button>
          </Link>
        ) : null}
      </div>
    </div>
  )
}
