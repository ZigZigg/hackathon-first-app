'use client'

import { api } from '@/lib/trpc/client'

export default function ReviewCyclesPage() {
  const { data: cycles, isLoading } = api.performance.listCycles.useQuery()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Review Cycles</h1>
        <p className="mt-1 text-sm text-gray-600">Manage performance review cycles</p>
      </div>

      {isLoading && (
        <div className="flex items-center justify-center py-12 text-gray-500">Loading...</div>
      )}

      {!isLoading && (!cycles || cycles.length === 0) && (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-gray-300 py-16 text-center">
          <p className="text-sm text-gray-500">No review cycles yet</p>
        </div>
      )}

      {!isLoading && cycles && cycles.length > 0 && (
        <div className="space-y-3">
          {cycles.map((cycle) => (
            <div
              key={cycle.id}
              className="flex items-center justify-between rounded-lg border border-gray-200 bg-white px-5 py-4 shadow-sm"
            >
              <div>
                <p className="font-medium text-gray-900">{cycle.title}</p>
                <p className="text-sm text-gray-500">
                  {new Date(cycle.startDate).toLocaleDateString()} –{' '}
                  {new Date(cycle.endDate).toLocaleDateString()}
                </p>
              </div>
              <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-700">
                {cycle.status}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
