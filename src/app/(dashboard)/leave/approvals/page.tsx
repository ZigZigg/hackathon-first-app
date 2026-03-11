'use client'

import { useState, memo, useMemo } from 'react'
import { CheckCircle, XCircle, Clock, UserCircle2 } from 'lucide-react'
import { api } from '@/lib/trpc/client'
import { Button } from '@/components/ui/button'

function formatDateRange(start: Date, end: Date): string {
  const fmt = (d: Date) =>
    new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  return `${fmt(start)} – ${fmt(end)}`
}

function getInitials(name: string | null | undefined, email: string): string {
  if (name) {
    return name
      .split(' ')
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase()
  }
  return email[0].toUpperCase()
}

// Skeleton card — hoisted outside render (rendering-hoist-jsx)
function SkeletonCard() {
  return (
    <div className="rounded-xl border bg-card shadow-sm p-6 animate-pulse">
      <div className="flex items-start gap-4 mb-4">
        <div className="h-10 w-10 rounded-full bg-muted flex-shrink-0" />
        <div className="space-y-2 flex-1">
          <div className="h-4 w-32 rounded bg-muted" />
          <div className="h-3 w-48 rounded bg-muted" />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-4 mb-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="space-y-1">
            <div className="h-3 w-16 rounded bg-muted" />
            <div className="h-4 w-24 rounded bg-muted" />
          </div>
        ))}
      </div>
      <div className="h-20 w-full rounded-md bg-muted mb-4" />
      <div className="flex gap-3">
        <div className="h-9 flex-1 rounded-md bg-muted" />
        <div className="h-9 flex-1 rounded-md bg-muted" />
      </div>
    </div>
  )
}

type Request = {
  id: string
  user: { name: string | null; email: string }
  leaveType: { name: string }
  startDate: Date
  endDate: Date
  days: number
  reason?: string | null
}

type RequestCardProps = {
  request: Request
  note: string
  error: string | undefined
  isProcessing: boolean
  onNoteChange: (id: string, value: string) => void
  onApprove: (id: string) => void
  onReject: (id: string) => void
}

// Extracted to memoized component (rerender-memo) — only re-renders when its own props change
const RequestCard = memo(function RequestCard({
  request,
  note,
  error,
  isProcessing,
  onNoteChange,
  onApprove,
  onReject,
}: RequestCardProps) {
  const initials = useMemo(
    () => getInitials(request.user.name, request.user.email),
    [request.user.name, request.user.email]
  )
  const displayName = request.user.name || request.user.email

  return (
    <div className="rounded-xl border bg-card shadow-sm hover:shadow-md transition-shadow p-6">
      {/* Employee info */}
      <div className="flex items-start gap-4 mb-5">
        <div className="w-10 h-10 rounded-full bg-primary/10 text-primary font-medium flex items-center justify-center flex-shrink-0 text-sm">
          {initials}
        </div>
        <div>
          <p className="font-semibold text-foreground">{displayName}</p>
          <p className="text-sm text-muted-foreground">{request.user.email}</p>
        </div>
      </div>

      {/* Details grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-5 p-4 rounded-lg bg-muted/30">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Type</p>
          <p className="mt-1 text-sm font-medium text-foreground">{request.leaveType.name}</p>
        </div>
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Date Range</p>
          <p className="mt-1 text-sm font-medium text-foreground">
            {formatDateRange(request.startDate, request.endDate)}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Days</p>
          <p className="mt-1 text-sm font-medium text-foreground">{request.days}</p>
        </div>
        {request.reason ? (
          <div className="col-span-2 md:col-span-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Reason</p>
            <p className="mt-1 text-sm text-foreground">{request.reason}</p>
          </div>
        ) : null}
      </div>

      {/* Manager note */}
      <div className="mb-4 space-y-1.5">
        <label
          htmlFor={`note-${request.id}`}
          className="block text-sm font-medium text-foreground"
        >
          Manager Note{' '}
          <span className="text-muted-foreground font-normal">(required for rejection)</span>
        </label>
        <textarea
          id={`note-${request.id}`}
          value={note}
          onChange={(e) => onNoteChange(request.id, e.target.value)}
          placeholder="Add a note for the employee…"
          className="block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
          rows={3}
        />
      </div>

      {/* Action buttons */}
      <div className="flex gap-3">
        <Button
          onClick={() => onApprove(request.id)}
          disabled={isProcessing}
          className="flex-1 gap-2 bg-green-600 hover:bg-green-700 text-white"
        >
          <CheckCircle className="h-4 w-4" />
          Approve
        </Button>
        <Button
          onClick={() => onReject(request.id)}
          disabled={isProcessing || !note.trim()}
          variant="destructive"
          className="flex-1 gap-2"
        >
          <XCircle className="h-4 w-4" />
          Reject
        </Button>
      </div>

      {/* Per-card error */}
      {error ? (
        <p className="mt-2 text-sm text-red-600">{error}</p>
      ) : null}
    </div>
  )
})

const SKELETON_COUNT = [1, 2, 3]

export default function ApprovalsPage() {
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})

  const { data: requests, isLoading } = api.leave.listApprovals.useQuery()
  const { mutate: approve, isPending: isApproving } = api.leave.approve.useMutation()
  const { mutate: reject, isPending: isRejecting } = api.leave.reject.useMutation()
  const utils = api.useUtils()

  const handleApprove = (id: string) => {
    approve(
      { id, managerNote: notes[id] ?? undefined },
      {
        onSuccess: () => {
          setNotes((prev) => {
            const next = { ...prev }
            delete next[id]
            return next
          })
          void utils.leave.listApprovals.invalidate()
        },
        onError: (error) => {
          console.error('Approve failed:', error.message)
          setErrors((prev) => ({ ...prev, [id]: error.message }))
        },
      }
    )
  }

  const handleReject = (id: string) => {
    reject(
      { id, managerNote: notes[id] ?? '' },
      {
        onSuccess: () => {
          setNotes((prev) => {
            const next = { ...prev }
            delete next[id]
            return next
          })
          void utils.leave.listApprovals.invalidate()
        },
        onError: (error) => {
          console.error('Reject failed:', error.message)
          setErrors((prev) => ({ ...prev, [id]: error.message }))
        },
      }
    )
  }

  const handleNoteChange = (id: string, value: string) => {
    setNotes((prev) => ({ ...prev, [id]: value }))
  }

  const isProcessing = isApproving || isRejecting
  const pendingCount = requests?.length ?? 0

  // Early return for loading
  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Leave Approvals</h1>
          <p className="mt-1 text-sm text-muted-foreground">Manage pending leave requests from your team</p>
        </div>
        <div className="space-y-4">
          {SKELETON_COUNT.map((i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header with stats */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Leave Approvals</h1>
          <p className="mt-1 text-sm text-muted-foreground">Manage pending leave requests from your team</p>
        </div>
        {pendingCount > 0 ? (
          <div className="flex items-center gap-2 rounded-lg border bg-amber-50 border-amber-200 px-4 py-2">
            <Clock className="h-4 w-4 text-amber-600" />
            <span className="text-sm font-semibold text-amber-800">
              {pendingCount} pending
            </span>
          </div>
        ) : null}
      </div>

      {/* Empty state */}
      {pendingCount === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-20 text-center bg-card">
          <div className="p-4 rounded-full bg-green-100 mb-4">
            <CheckCircle className="h-8 w-8 text-green-600" />
          </div>
          <p className="text-base font-medium text-foreground">All caught up!</p>
          <p className="mt-1 text-sm text-muted-foreground">No pending approval requests at this time.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {requests?.map((request) => (
            <RequestCard
              key={request.id}
              request={request}
              note={notes[request.id] ?? ''}
              error={errors[request.id]}
              isProcessing={isProcessing}
              onNoteChange={handleNoteChange}
              onApprove={handleApprove}
              onReject={handleReject}
            />
          ))}
        </div>
      )}
    </div>
  )
}
