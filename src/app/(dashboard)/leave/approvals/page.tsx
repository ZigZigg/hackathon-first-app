'use client'

import { useState } from 'react'
import { api } from '@/lib/trpc/client'
import { Button } from '@/components/ui/button'

function formatDateRange(start: Date, end: Date): string {
  const fmt = (d: Date) =>
    new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  return `${fmt(start)} – ${fmt(end)}`
}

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
            const newNotes = { ...prev }
            delete newNotes[id]
            return newNotes
          })
          utils.leave.listApprovals.invalidate()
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
            const newNotes = { ...prev }
            delete newNotes[id]
            return newNotes
          })
          utils.leave.listApprovals.invalidate()
        },
        onError: (error) => {
          console.error('Reject failed:', error.message)
          setErrors((prev) => ({ ...prev, [id]: error.message }))
        },
      }
    )
  }

  const handleNoteChange = (id: string, value: string) => {
    setNotes((prev) => ({
      ...prev,
      [id]: value,
    }))
  }

  const isProcessing = isApproving || isRejecting

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Leave Approvals</h1>
        <p className="mt-1 text-sm text-gray-600">Manage pending leave requests from your team</p>
      </div>

      {/* Loading state */}
      {isLoading && (
        <div className="flex items-center justify-center py-12 text-gray-500">
          Loading...
        </div>
      )}

      {/* Empty state */}
      {!isLoading && (!requests || requests.length === 0) && (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-gray-300 py-16 text-center">
          <p className="text-sm text-gray-500">No pending requests</p>
        </div>
      )}

      {/* Requests list */}
      {!isLoading && requests && requests.length > 0 && (
        <div className="space-y-4">
          {requests.map((request) => (
            <div
              key={request.id}
              className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm"
            >
              <div className="grid gap-6 md:grid-cols-2">
                {/* Request info */}
                <div className="space-y-4">
                  <div>
                    <h3 className="font-semibold text-gray-900">
                      {request.user.name || request.user.email}
                    </h3>
                    <p className="text-sm text-gray-600">{request.user.email}</p>
                  </div>

                  <div className="grid gap-3">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                        Leave Type
                      </p>
                      <p className="mt-1 text-sm text-gray-900">{request.leaveType.name}</p>
                    </div>

                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                        Date Range
                      </p>
                      <p className="mt-1 text-sm text-gray-900">
                        {formatDateRange(request.startDate, request.endDate)}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                        Days
                      </p>
                      <p className="mt-1 text-sm text-gray-900">{request.days}</p>
                    </div>

                    {request.reason && (
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                          Reason
                        </p>
                        <p className="mt-1 text-sm text-gray-700">{request.reason}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor={`note-${request.id}`}
                      className="block text-sm font-medium text-gray-700"
                    >
                      Manager Note
                    </label>
                    <textarea
                      id={`note-${request.id}`}
                      value={notes[request.id] ?? ''}
                      onChange={(e) => handleNoteChange(request.id, e.target.value)}
                      placeholder="Add a note (optional for approval, required for rejection)"
                      className="mt-2 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder-gray-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      rows={4}
                    />
                  </div>

                  <div className="flex gap-3">
                    <Button
                      onClick={() => handleApprove(request.id)}
                      disabled={isProcessing}
                      className="flex-1 bg-green-600 hover:bg-green-700"
                    >
                      Approve
                    </Button>
                    <Button
                      onClick={() => handleReject(request.id)}
                      disabled={isProcessing || !notes[request.id]}
                      variant="destructive"
                      className="flex-1"
                    >
                      Reject
                    </Button>
                  </div>
                  {errors[request.id] && (
                    <p className="text-sm text-red-600">{errors[request.id]}</p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Error state (if any mutation errors) */}
      {/* Error handling is done via callbacks, so we don't need a separate error state here */}
    </div>
  )
}
