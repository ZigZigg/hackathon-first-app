'use client'

import { api } from '@/lib/trpc/client'

export default function MyReviewsPage() {
  const { data: reviews, isLoading } = api.performance.myReviews.useQuery()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">My Reviews</h1>
        <p className="mt-1 text-sm text-gray-600">Performance reviews received</p>
      </div>

      {isLoading && (
        <div className="flex items-center justify-center py-12 text-gray-500">Loading...</div>
      )}

      {!isLoading && (!reviews || reviews.length === 0) && (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-gray-300 py-16 text-center">
          <p className="text-sm text-gray-500">No reviews received yet</p>
        </div>
      )}

      {!isLoading && reviews && reviews.length > 0 && (
        <div className="space-y-4">
          {reviews.map((review) => {
            const ratings = review.ratings as Record<string, number>
            return (
              <div
                key={review.id}
                className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm"
              >
                <div className="mb-3 flex items-start justify-between">
                  <div>
                    <p className="font-semibold text-gray-900">{review.cycle.title}</p>
                    <p className="text-sm text-gray-500">
                      Reviewed by {review.reviewer.name ?? review.reviewer.email}
                    </p>
                  </div>
                  <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-700">
                    {review.status}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  {Object.entries(ratings).map(([key, val]) => (
                    <div key={key} className="text-center">
                      <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                        {key}
                      </p>
                      <p className="mt-1 text-2xl font-bold text-gray-900">{val}</p>
                      <p className="text-xs text-gray-400">/ 5</p>
                    </div>
                  ))}
                </div>

                {review.aiSummary && (
                  <div className="mt-4 rounded-lg bg-blue-50 p-4">
                    <p className="text-xs font-medium uppercase tracking-wide text-blue-600">
                      AI Summary
                    </p>
                    <p className="mt-1 text-sm text-gray-700">{review.aiSummary}</p>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
