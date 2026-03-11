'use client'

import { TrendingUp, Star, Sparkles } from 'lucide-react'
import { api } from '@/lib/trpc/client'

// Review status styling — hoisted constant (rendering-hoist-jsx)
const REVIEW_STATUS_STYLES: Record<string, string> = {
  SUBMITTED: 'bg-blue-100 text-blue-800 border-blue-200',
  DRAFT: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  ACKNOWLEDGED: 'bg-green-100 text-green-800 border-green-200',
}

function ReviewStatusBadge({ status }: { status: string }) {
  const style = REVIEW_STATUS_STYLES[status] ?? 'bg-gray-100 text-gray-800 border-gray-200'
  return (
    <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${style}`}>
      {status}
    </span>
  )
}

function RatingBar({ value, max = 5 }: { value: number; max?: number }) {
  const percent = Math.round((value / max) * 100)
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
        <div
          className="h-1.5 rounded-full bg-gradient-to-r from-blue-500 to-indigo-600 transition-all duration-500"
          style={{ width: `${percent}%` }}
        />
      </div>
      <span className="text-xs font-semibold text-foreground w-8 text-right">{value}/{max}</span>
    </div>
  )
}

// Skeleton card — hoisted outside render (rendering-hoist-jsx)
function SkeletonReviewCard() {
  return (
    <div className="rounded-xl border bg-card shadow-sm p-6 animate-pulse">
      <div className="flex items-start justify-between mb-4">
        <div className="space-y-2">
          <div className="h-5 w-40 rounded bg-muted" />
          <div className="h-3 w-28 rounded bg-muted" />
        </div>
        <div className="h-6 w-24 rounded-full bg-muted" />
      </div>
      <div className="grid grid-cols-3 gap-4 mb-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="space-y-2">
            <div className="h-3 w-16 rounded bg-muted" />
            <div className="h-8 w-12 rounded bg-muted" />
            <div className="h-1.5 w-full rounded bg-muted" />
          </div>
        ))}
      </div>
      <div className="h-20 w-full rounded-lg bg-muted" />
    </div>
  )
}

const SKELETON_COUNT = [1, 2]

export default function MyReviewsPage() {
  const { data: reviews, isLoading } = api.performance.myReviews.useQuery()

  // Early return for loading (rerender-memo pattern)
  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">My Reviews</h1>
          <p className="mt-1 text-sm text-muted-foreground">Performance reviews received</p>
        </div>
        <div className="space-y-4">
          {SKELETON_COUNT.map((i) => (
            <SkeletonReviewCard key={i} />
          ))}
        </div>
      </div>
    )
  }

  const hasReviews = reviews && reviews.length > 0

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">My Reviews</h1>
        <p className="mt-1 text-sm text-muted-foreground">Performance reviews received</p>
      </div>

      {/* Empty state */}
      {!hasReviews ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-20 text-center bg-card">
          <div className="p-4 rounded-full bg-muted mb-4">
            <TrendingUp className="h-8 w-8 text-muted-foreground" />
          </div>
          <p className="text-base font-medium text-foreground">No reviews received yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Your performance reviews will appear here once submitted by a reviewer.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {reviews.map((review) => {
            const ratingsRaw = review.ratings
            const ratings: Record<string, number> =
              ratingsRaw !== null && typeof ratingsRaw === 'object' && !Array.isArray(ratingsRaw)
                ? (ratingsRaw as Record<string, number>)
                : {}
            const ratingEntries = Object.entries(ratings)
            const avgRating =
              ratingEntries.length > 0
                ? (
                    ratingEntries.reduce((sum, [, val]) => sum + val, 0) / ratingEntries.length
                  ).toFixed(1)
                : null

            return (
              <div
                key={review.id}
                className="rounded-xl border bg-card shadow-sm hover:shadow-md transition-shadow p-6"
              >
                {/* Review header */}
                <div className="flex items-start justify-between gap-4 mb-5">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="p-2 rounded-lg bg-indigo-100 flex-shrink-0">
                      <TrendingUp className="h-5 w-5 text-indigo-600" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground">{review.cycle.title}</p>
                      <p className="text-sm text-muted-foreground mt-0.5">
                        Reviewed by{' '}
                        <span className="font-medium text-foreground">
                          {review.reviewer.name ?? review.reviewer.email}
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    {avgRating !== null ? (
                      <div className="flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200 px-3 py-1">
                        <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
                        <span className="text-sm font-bold text-amber-800">{avgRating}</span>
                      </div>
                    ) : null}
                    <ReviewStatusBadge status={review.status} />
                  </div>
                </div>

                {/* Ratings */}
                {ratingEntries.length > 0 ? (
                  <div className="rounded-lg bg-muted/30 border border-border p-4 mb-4">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground mb-3">
                      Ratings
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {ratingEntries.map(([key, val]) => (
                        <div key={key}>
                          <div className="flex items-center justify-between mb-1">
                            <p className="text-xs font-medium text-muted-foreground capitalize">
                              {key}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-2xl font-bold text-foreground">{val}</span>
                            <span className="text-sm text-muted-foreground">/ 5</span>
                          </div>
                          <RatingBar value={val} />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {/* AI Summary */}
                {review.aiSummary ? (
                  <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Sparkles className="h-4 w-4 text-blue-600" />
                      <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                        AI Summary
                      </p>
                    </div>
                    <p className="text-sm text-foreground leading-relaxed">{review.aiSummary}</p>
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
