'use client'

import { BarChart2, CalendarRange } from 'lucide-react'
import { api } from '@/lib/trpc/client'

// Status styling — hoisted constant (rendering-hoist-jsx)
const STATUS_STYLES: Record<string, { wrapper: string; dot: string; text: string }> = {
  ACTIVE: {
    wrapper: 'bg-green-100 border-green-200',
    dot: 'bg-green-500',
    text: 'text-green-800',
  },
  OPEN: {
    wrapper: 'bg-green-100 border-green-200',
    dot: 'bg-green-500',
    text: 'text-green-800',
  },
  CLOSED: {
    wrapper: 'bg-gray-100 border-gray-200',
    dot: 'bg-gray-400',
    text: 'text-gray-700',
  },
  DRAFT: {
    wrapper: 'bg-yellow-100 border-yellow-200',
    dot: 'bg-yellow-500',
    text: 'text-yellow-800',
  },
}

function StatusChip({ status }: { status: string }) {
  const style = STATUS_STYLES[status] ?? STATUS_STYLES.CLOSED
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${style.wrapper} ${style.text}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {status}
    </span>
  )
}

function formatDate(date: Date | string): string {
  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

// Skeleton card — hoisted outside render (rendering-hoist-jsx)
function SkeletonCycleCard() {
  return (
    <div className="rounded-xl border bg-card shadow-sm p-5 animate-pulse">
      <div className="flex items-start justify-between">
        <div className="space-y-2 flex-1">
          <div className="h-5 w-48 rounded bg-muted" />
          <div className="h-3 w-64 rounded bg-muted" />
        </div>
        <div className="h-6 w-20 rounded-full bg-muted" />
      </div>
    </div>
  )
}

const SKELETON_COUNT = [1, 2, 3]

export default function ReviewCyclesPage() {
  const { data: cycles, isLoading } = api.performance.listCycles.useQuery()

  // Early return for loading state (rerender-memo pattern)
  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Review Cycles</h1>
          <p className="mt-1 text-sm text-muted-foreground">Manage performance review cycles</p>
        </div>
        <div className="space-y-3">
          {SKELETON_COUNT.map((i) => (
            <SkeletonCycleCard key={i} />
          ))}
        </div>
      </div>
    )
  }

  const hasCycles = cycles && cycles.length > 0

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Review Cycles</h1>
          <p className="mt-1 text-sm text-muted-foreground">Manage performance review cycles</p>
        </div>
        {hasCycles ? (
          <div className="flex items-center gap-2 rounded-lg border bg-muted/30 px-4 py-2">
            <BarChart2 className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium text-muted-foreground">
              {cycles.length} {cycles.length === 1 ? 'cycle' : 'cycles'}
            </span>
          </div>
        ) : null}
      </div>

      {/* Empty state */}
      {!hasCycles ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-20 text-center bg-card">
          <div className="p-4 rounded-full bg-muted mb-4">
            <BarChart2 className="h-8 w-8 text-muted-foreground" />
          </div>
          <p className="text-base font-medium text-foreground">No review cycles yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Review cycles will appear here once created by an administrator.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {cycles.map((cycle) => (
            <div
              key={cycle.id}
              className="rounded-xl border bg-card shadow-sm hover:shadow-md transition-shadow p-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-4 min-w-0">
                  <div className="p-2 rounded-lg bg-indigo-100 flex-shrink-0">
                    <CalendarRange className="h-5 w-5 text-indigo-600" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground">{cycle.title}</p>
                    <p className="text-sm text-muted-foreground mt-0.5">
                      {formatDate(cycle.startDate)} &ndash; {formatDate(cycle.endDate)}
                    </p>
                  </div>
                </div>
                <StatusChip status={cycle.status} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
