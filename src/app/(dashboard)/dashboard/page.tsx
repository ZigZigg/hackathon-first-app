'use client'

import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { CalendarDays, Clock } from 'lucide-react'
import { api } from '@/lib/trpc/client'
import { Button } from '@/components/ui/button'

function KpiCard({
  icon: Icon,
  value,
  label,
}: {
  icon: React.ComponentType<{ className?: string }>
  value: string | number
  label: string
}) {
  return (
    <div className="bg-white rounded-lg shadow p-6 flex items-center gap-4">
      <Icon className="h-8 w-8 text-blue-600" />
      <div>
        <div className="text-3xl font-bold">{value}</div>
        <div className="text-sm text-gray-500">{label}</div>
      </div>
    </div>
  )
}

export default function DashboardPage() {
  const { data: session } = useSession()
  const role = (session?.user as { role?: string } | undefined)?.role

  // Query leave balance
  const balanceQuery = api.leave.getBalance.useQuery()
  const balance = balanceQuery.data?.balance ?? (balanceQuery.isLoading ? '—' : '0')

  // Query pending approvals (only for MEMBER/ADMIN)
  const shouldFetchApprovals = role === 'MEMBER' || role === 'ADMIN'
  const approvalsQuery = api.leave.listApprovals.useQuery(undefined, {
    enabled: shouldFetchApprovals,
  })
  const approvalsCount = approvalsQuery.data?.length ?? (approvalsQuery.isLoading ? '—' : '0')

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-gray-900">Dashboard</h1>
        <p className="mt-2 text-gray-600">Welcome to HR Portal</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Leave Balance Card */}
        <KpiCard icon={CalendarDays} value={balance} label="Days Remaining" />

        {/* Pending Approvals Card (MEMBER/ADMIN only) */}
        {shouldFetchApprovals && (
          <KpiCard icon={Clock} value={approvalsCount} label="Pending Approvals" />
        )}
      </div>

      {/* Quick Links */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h2>
        <div className="flex gap-4 flex-wrap">
          <Link href="/leave/request">
            <Button variant="outline">Request Leave</Button>
          </Link>
          <Link href="/onboarding/tasks">
            <Button variant="outline">My Tasks</Button>
          </Link>
        </div>
      </div>
    </div>
  )
}
