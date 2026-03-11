'use client'

import { memo, useMemo } from 'react'
import Link from 'next/link'
import { CalendarIcon, PlusCircle } from 'lucide-react'
import { api } from '@/lib/trpc/client'
import { Button } from '@/components/ui/button'

// Status badge colors — constant, hoisted outside render (rendering-hoist-jsx)
const STATUS_STYLES: Record<string, string> = {
  PENDING: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  APPROVED: 'bg-green-100 text-green-800 border-green-200',
  REJECTED: 'bg-red-100 text-red-800 border-red-200',
}

const StatusBadge = memo(function StatusBadge({ status }: { status: string }) {
  const classes = STATUS_STYLES[status] ?? 'bg-gray-100 text-gray-800 border-gray-200'
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${classes}`}
    >
      {status}
    </span>
  )
})

function formatDateRange(start: Date, end: Date): string {
  const fmt = (d: Date) =>
    new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  return `${fmt(start)} – ${fmt(end)}`
}

// Skeleton rows — hoisted static JSX (rendering-hoist-jsx)
const SKELETON_ROWS = Array.from({ length: 4 }, (_, i) => i)

function SkeletonRow() {
  return (
    <tr className="animate-pulse">
      <td className="px-4 py-3">
        <div className="h-4 w-24 rounded bg-muted" />
      </td>
      <td className="px-4 py-3">
        <div className="h-4 w-40 rounded bg-muted" />
      </td>
      <td className="px-4 py-3">
        <div className="h-4 w-8 rounded bg-muted" />
      </td>
      <td className="px-4 py-3">
        <div className="h-5 w-20 rounded-full bg-muted" />
      </td>
    </tr>
  )
}

// Balance summary card — memoized because it only changes when balanceData changes (rerender-memo)
const BalanceSummaryCard = memo(function BalanceSummaryCard({
  balance,
  totalAllowance,
  isLoading,
}: {
  balance: number
  totalAllowance: number
  isLoading: boolean
}) {
  const used = totalAllowance - balance
  const usedPercent = totalAllowance > 0 ? Math.round((used / totalAllowance) * 100) : 0

  if (isLoading) {
    return (
      <div className="rounded-xl border bg-card shadow-sm p-6 animate-pulse">
        <div className="h-5 w-32 rounded bg-muted mb-4" />
        <div className="h-10 w-20 rounded bg-muted mb-2" />
        <div className="h-2 w-full rounded-full bg-muted mt-4" />
      </div>
    )
  }

  return (
    <div className="rounded-xl border bg-card shadow-sm p-6">
      <div className="flex items-start justify-between mb-4">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Leave Balance</p>
          <p className="mt-1 text-4xl font-bold tracking-tight text-foreground">{balance}</p>
          <p className="text-sm text-muted-foreground mt-1">
            days remaining &mdash; {used} used of {totalAllowance}
          </p>
        </div>
        <div className="p-3 rounded-lg bg-blue-100">
          <CalendarIcon className="h-6 w-6 text-blue-600" />
        </div>
      </div>
      <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
        <div
          className="h-2 rounded-full bg-primary transition-all duration-500"
          style={{ width: `${usedPercent}%` }}
        />
      </div>
      <div className="flex justify-between mt-1">
        <span className="text-xs text-muted-foreground">{used} used</span>
        <span className="text-xs text-muted-foreground">{totalAllowance} total</span>
      </div>
    </div>
  )
})

export default function MyLeavesPage() {
  const { data: requests, isLoading: requestsLoading } = api.leave.list.useQuery()
  const { data: balanceData, isLoading: balanceLoading } = api.leave.getBalance.useQuery()

  const balance = balanceData?.balance ?? 0
  // Derive total allowance — if we have requests, compute from balance + used days
  const usedDays = useMemo(
    () =>
      requests
        ?.filter((r) => r.status === 'APPROVED')
        .reduce((acc, r) => acc + r.days, 0) ?? 0,
    [requests]
  )
  const totalAllowance = balance + usedDays

  // Early return for loading (rerender-memo pattern: early return before expensive work)
  const isLoading = requestsLoading || balanceLoading

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">My Leaves</h1>
          <p className="mt-1 text-sm text-muted-foreground">Track and manage your leave requests</p>
        </div>
        <Link href="/leave/request">
          <Button className="gap-2">
            <PlusCircle className="h-4 w-4" />
            Request Leave
          </Button>
        </Link>
      </div>

      {/* Balance summary */}
      <BalanceSummaryCard
        balance={balance}
        totalAllowance={totalAllowance}
        isLoading={balanceLoading}
      />

      {/* Requests table */}
      <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-border">
          <h2 className="text-lg font-semibold text-foreground">Leave History</h2>
        </div>

        {isLoading ? (
          <table className="min-w-full divide-y divide-border">
            <thead className="bg-muted/50">
              <tr>
                {['Type', 'Date Range', 'Days', 'Status'].map((col) => (
                  <th
                    key={col}
                    className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground"
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-background">
              {SKELETON_ROWS.map((i) => (
                <SkeletonRow key={i} />
              ))}
            </tbody>
          </table>
        ) : requests && requests.length > 0 ? (
          <table className="min-w-full divide-y divide-border">
            <thead className="bg-muted/50">
              <tr>
                {['Type', 'Date Range', 'Days', 'Status'].map((col) => (
                  <th
                    key={col}
                    className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground"
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-background">
              {requests.map((request) => (
                <tr key={request.id} className="hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3 text-sm font-medium text-foreground">
                    {request.leaveType.name}
                  </td>
                  <td className="px-4 py-3 text-sm text-muted-foreground">
                    {formatDateRange(request.startDate, request.endDate)}
                  </td>
                  <td className="px-4 py-3 text-sm text-muted-foreground">{request.days}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={request.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="flex flex-col items-center justify-center py-16 text-center px-6">
            <div className="p-4 rounded-full bg-muted mb-4">
              <CalendarIcon className="h-8 w-8 text-muted-foreground" />
            </div>
            <p className="text-base font-medium text-foreground">No leave requests yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Submit your first leave request to get started.
            </p>
            <Link href="/leave/request" className="mt-4">
              <Button variant="outline" className="gap-2">
                <PlusCircle className="h-4 w-4" />
                Request Leave
              </Button>
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}
