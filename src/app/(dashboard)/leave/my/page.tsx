'use client'

import Link from 'next/link'
import { api } from '@/lib/trpc/client'
import { Button } from '@/components/ui/button'

function StatusBadge({ status }: { status: string }) {
  const colorMap: Record<string, string> = {
    PENDING: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    APPROVED: 'bg-green-100 text-green-800 border-green-200',
    REJECTED: 'bg-red-100 text-red-800 border-red-200',
  }
  const classes = colorMap[status] ?? 'bg-gray-100 text-gray-800 border-gray-200'
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${classes}`}>
      {status}
    </span>
  )
}

function formatDateRange(start: Date, end: Date): string {
  const fmt = (d: Date) =>
    new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  return `${fmt(start)} – ${fmt(end)}`
}

export default function MyLeavesPage() {
  const { data: requests, isLoading: requestsLoading } = api.leave.list.useQuery()
  const { data: balanceData, isLoading: balanceLoading } = api.leave.getBalance.useQuery()

  const isLoading = requestsLoading || balanceLoading

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Leaves</h1>
          {balanceLoading ? (
            <p className="mt-1 text-sm text-gray-500">Loading balance...</p>
          ) : (
            <p className="mt-1 text-sm text-gray-600">
              Leave Balance:{' '}
              <span className="font-semibold text-gray-900">
                {balanceData?.balance ?? 0} days remaining
              </span>
            </p>
          )}
        </div>
        <Link href="/leave/request">
          <Button>Request Leave</Button>
        </Link>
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
          <p className="text-sm text-gray-500">No leave requests yet. Submit your first request.</p>
          <Link href="/leave/request" className="mt-4">
            <Button variant="outline">Request Leave</Button>
          </Link>
        </div>
      )}

      {/* Leave requests list */}
      {!isLoading && requests && requests.length > 0 && (
        <div className="overflow-hidden rounded-lg border border-gray-200">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-gray-500">
                  Type
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-gray-500">
                  Date Range
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-gray-500">
                  Days
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-gray-500">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {requests.map((request) => (
                <tr key={request.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-sm text-gray-900">
                    {request.leaveType.name}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600">
                    {formatDateRange(request.startDate, request.endDate)}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600">
                    {request.days}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={request.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
