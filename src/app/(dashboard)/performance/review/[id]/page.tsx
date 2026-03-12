'use client'

import { useState, memo } from 'react'
import { useParams } from 'next/navigation'
import { Star, Sparkles, ChevronLeft } from 'lucide-react'
import Link from 'next/link'
import { api } from '@/lib/trpc/client'
import { Button } from '@/components/ui/button'
import { useSession } from 'next-auth/react'

const CRITERIA = [
  { key: 'performance', label: 'Performance', description: 'Quality and impact of work delivered' },
  { key: 'collaboration', label: 'Collaboration', description: 'Teamwork, communication, and support' },
  { key: 'growth', label: 'Growth', description: 'Learning, adaptability, and development' },
] as const

// Star rating component
const StarRating = memo(function StarRating({
  value,
  onChange,
  readOnly = false,
}: {
  value: number
  onChange?: (v: number) => void
  readOnly?: boolean
}) {
  const [hovered, setHovered] = useState(0)

  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          disabled={readOnly}
          onClick={() => onChange?.(star)}
          onMouseEnter={() => !readOnly && setHovered(star)}
          onMouseLeave={() => !readOnly && setHovered(0)}
          className={`transition-colors ${readOnly ? 'cursor-default' : 'cursor-pointer'}`}
        >
          <Star
            className={`h-6 w-6 transition-colors ${
              star <= (hovered || value)
                ? 'fill-yellow-400 text-yellow-400'
                : 'fill-none text-muted-foreground/40'
            }`}
          />
        </button>
      ))}
    </div>
  )
})

export default function PerformanceReviewPage() {
  const { id } = useParams<{ id: string }>()
  const { data: session } = useSession()
  const isAdmin = (session?.user as { role?: string } | undefined)?.role === 'ADMIN'

  const { data: reviews, isLoading } = api.performance.myReviews.useQuery()
  const review = reviews?.find((r) => r.id === id)

  const [generateError, setGenerateError] = useState('')

  const utils = api.useUtils()

  const { mutate: generateSummary, isPending: generating } = api.performance.generateSummary.useMutation({
    onSuccess: () => {
      void utils.performance.myReviews.invalidate()
    },
    onError: (e) => setGenerateError(e.message),
  })

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-64 rounded bg-muted" />
        <div className="rounded-xl border bg-card shadow-sm p-6 space-y-4">
          <div className="h-5 w-48 rounded bg-muted" />
          <div className="h-4 w-32 rounded bg-muted" />
        </div>
      </div>
    )
  }

  if (!review) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <Star className="h-12 w-12 text-muted-foreground mb-4" />
        <p className="text-lg font-medium text-foreground">Review not found</p>
        <p className="text-sm text-muted-foreground mt-1">This review may have been removed or you don't have access.</p>
        <Link href="/performance/reviews" className="mt-4">
          <Button variant="outline" className="gap-2">
            <ChevronLeft className="h-4 w-4" />
            Back to My Reviews
          </Button>
        </Link>
      </div>
    )
  }

  const ratingsRaw = review.ratings
  const existingRatings: Record<string, number> =
    ratingsRaw !== null && typeof ratingsRaw === 'object' && !Array.isArray(ratingsRaw)
      ? (ratingsRaw as Record<string, number>)
      : {}

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Back nav */}
      <Link
        href="/performance/reviews"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ChevronLeft className="h-4 w-4" />
        Back to My Reviews
      </Link>

      {/* Header card */}
      <div className="rounded-xl border bg-card shadow-sm p-6">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">{review.cycle.title}</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Reviewed by{' '}
              <span className="font-medium text-foreground">
                {review.reviewer.name ?? review.reviewer.email}
              </span>
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              review.status === 'REVIEWED'
                ? 'bg-green-100 text-green-800'
                : review.status === 'SUBMITTED'
                ? 'bg-blue-100 text-blue-800'
                : 'bg-yellow-100 text-yellow-800'
            }`}
          >
            {review.status}
          </span>
        </div>
      </div>

      {/* Existing ratings (read-only view) */}
      {Object.keys(existingRatings).length > 0 && (
        <div className="rounded-xl border bg-card shadow-sm p-6">
          <h2 className="text-lg font-semibold text-foreground mb-4">Current Ratings</h2>
          <div className="space-y-4">
            {CRITERIA.map((criterion) => (
              <div key={criterion.key} className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-foreground">{criterion.label}</p>
                  <p className="text-xs text-muted-foreground">{criterion.description}</p>
                </div>
                <StarRating value={existingRatings[criterion.key] ?? 0} readOnly />
              </div>
            ))}
          </div>
          {review.aiSummary && (
            <div className="mt-6 rounded-lg bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-100 p-4">
              <div className="flex items-center gap-2 mb-2">
                <Sparkles className="h-4 w-4 text-blue-600" />
                <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">AI Summary</p>
              </div>
              <p className="text-sm text-gray-700 leading-relaxed">{review.aiSummary}</p>
            </div>
          )}
          {isAdmin && !review.aiSummary && (
            <div className="mt-4 space-y-2">
              <Button
                variant="outline"
                onClick={() => generateSummary({ entryId: review.id })}
                disabled={generating}
                className="gap-2"
              >
                <Sparkles className="h-4 w-4" />
                {generating ? 'Generating...' : 'Generate AI Summary'}
              </Button>
              {generateError && <p className="text-sm text-destructive">{generateError}</p>}
            </div>
          )}
        </div>
      )}

      {/* Read-only notice */}
      <div className="rounded-xl border bg-muted/30 p-4 text-center text-sm text-muted-foreground">
        This is your performance review. Ratings are submitted by your reviewer.
      </div>
    </div>
  )
}
