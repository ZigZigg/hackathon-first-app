'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  Info,
  CalendarDays,
  Users,
} from 'lucide-react'
import { api } from '@/lib/trpc/client'
import { Button } from '@/components/ui/button'

// Form-level schema uses strings for dates (HTML date inputs return strings)
const formSchema = z
  .object({
    leaveTypeId: z.string().min(1, 'Leave type is required'),
    startDate: z.string().min(1, 'Start date is required'),
    endDate: z.string().min(1, 'End date is required'),
    reason: z.string().optional(),
  })
  .refine(
    (data) => {
      if (!data.startDate || !data.endDate) return true
      return new Date(data.endDate) >= new Date(data.startDate)
    },
    {
      message: 'End date must be after start date',
      path: ['endDate'],
    }
  )

type FormValues = z.infer<typeof formSchema>

type ConflictData = {
  approved: boolean
  balanceRemaining: number
  conflicts: { userName: string; dates: string }[]
  suggestion?: string
  warning?: string
}

function getConflictCardState(data: ConflictData): 'green' | 'yellow' | 'red' {
  if (!data.approved || data.conflicts.length >= 3) return 'red'
  if (data.conflicts.length >= 1) return 'yellow'
  return 'green'
}

// Conflict card configs — hoisted outside render (rendering-hoist-jsx)
const CONFLICT_CONFIG = {
  green: {
    wrapper: 'border-green-200 bg-green-50',
    icon: CheckCircle2,
    iconClass: 'text-green-600',
    title: 'text-green-800',
    body: 'text-green-700',
  },
  yellow: {
    wrapper: 'border-yellow-200 bg-yellow-50',
    icon: AlertTriangle,
    iconClass: 'text-yellow-600',
    title: 'text-yellow-800',
    body: 'text-yellow-700',
  },
  red: {
    wrapper: 'border-red-200 bg-red-50',
    icon: XCircle,
    iconClass: 'text-red-600',
    title: 'text-red-800',
    body: 'text-red-700',
  },
} as const

function ConflictCard({ data, state }: { data: ConflictData; state: 'green' | 'yellow' | 'red' }) {
  const cfg = CONFLICT_CONFIG[state]
  const Icon = cfg.icon

  const title =
    state === 'green'
      ? `All clear — ${data.balanceRemaining} days remaining, no team conflicts`
      : state === 'yellow'
        ? 'Team conflicts detected'
        : !data.approved
          ? (data.warning ?? 'Insufficient leave balance')
          : 'High team conflict — 3 or more teammates on leave'

  return (
    <div className={`rounded-lg border p-4 ${cfg.wrapper}`}>
      <div className="flex items-start gap-3">
        <Icon className={`h-5 w-5 mt-0.5 flex-shrink-0 ${cfg.iconClass}`} />
        <div className="flex-1 space-y-1">
          <p className={`text-sm font-semibold ${cfg.title}`}>{title}</p>
          {data.conflicts.length > 0 ? (
            <ul className="mt-2 space-y-1">
              {data.conflicts.map((c, i) => (
                <li key={i} className={`text-sm flex items-center gap-2 ${cfg.body}`}>
                  <Users className="h-3 w-3 flex-shrink-0" />
                  {c.userName}: {c.dates}
                </li>
              ))}
            </ul>
          ) : null}
          {data.suggestion ? (
            <p className={`text-sm mt-1 ${cfg.body}`}>{data.suggestion}</p>
          ) : null}
          {state !== 'green' && data.warning ? (
            <p className={`text-sm mt-1 ${cfg.body}`}>{data.warning}</p>
          ) : null}
        </div>
      </div>
    </div>
  )
}

export function LeaveRequestForm() {
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
  })

  const watchedStart = watch('startDate')
  const watchedEnd = watch('endDate')

  const { data: leaveTypes } = api.leave.listTypes.useQuery()

  const { data: conflictData, isLoading: conflictLoading } = api.leave.checkConflict.useQuery(
    {
      startDate: new Date(watchedStart ?? ''),
      endDate: new Date(watchedEnd ?? ''),
    },
    { enabled: !!(watchedStart && watchedEnd) }
  )

  const createMutation = api.leave.create.useMutation({
    onSuccess: () => {
      setSuccessMessage('Leave request submitted successfully!')
      reset()
    },
  })

  const onSubmit = (data: FormValues) => {
    setSuccessMessage(null)
    createMutation.mutate({
      leaveTypeId: data.leaveTypeId,
      startDate: new Date(data.startDate),
      endDate: new Date(data.endDate),
      reason: data.reason,
    })
  }

  const cardState = conflictData ? getConflictCardState(conflictData) : null
  const isPending = isSubmitting || createMutation.isPending

  return (
    <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
      {/* Card header */}
      <div className="px-6 py-5 border-b border-border bg-muted/30">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-blue-100">
            <CalendarDays className="h-5 w-5 text-blue-600" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-foreground">Leave Request</h2>
            <p className="text-sm text-muted-foreground">Fill in the details below to submit your request</p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-6">
        {/* Success message */}
        {successMessage ? (
          <div className="flex items-start gap-3 rounded-lg border border-green-200 bg-green-50 p-4">
            <CheckCircle2 className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
            <p className="text-sm font-medium text-green-800">{successMessage}</p>
          </div>
        ) : null}

        {/* Mutation error */}
        {createMutation.error ? (
          <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4">
            <XCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
            <p className="text-sm font-medium text-red-800">{createMutation.error.message}</p>
          </div>
        ) : null}

        {/* Leave Type */}
        <div className="space-y-1.5">
          <label htmlFor="leaveTypeId" className="block text-sm font-medium text-foreground">
            Leave Type <span className="text-red-500">*</span>
          </label>
          <p className="text-xs text-muted-foreground">Select the category that best describes your leave</p>
          <select
            id="leaveTypeId"
            {...register('leaveTypeId')}
            className="mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            <option value="">Select leave type…</option>
            {leaveTypes?.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
          </select>
          {errors.leaveTypeId ? (
            <p className="text-xs text-red-600 flex items-center gap-1 mt-1">
              <Info className="h-3 w-3" />
              {errors.leaveTypeId.message}
            </p>
          ) : null}
        </div>

        {/* Date range — two columns on desktop */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Start Date */}
          <div className="space-y-1.5">
            <label htmlFor="startDate" className="block text-sm font-medium text-foreground">
              Start Date <span className="text-red-500">*</span>
            </label>
            <p className="text-xs text-muted-foreground">First day of leave</p>
            <input
              id="startDate"
              type="date"
              {...register('startDate')}
              className="mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            {errors.startDate ? (
              <p className="text-xs text-red-600 flex items-center gap-1 mt-1">
                <Info className="h-3 w-3" />
                {errors.startDate.message}
              </p>
            ) : null}
          </div>

          {/* End Date */}
          <div className="space-y-1.5">
            <label htmlFor="endDate" className="block text-sm font-medium text-foreground">
              End Date <span className="text-red-500">*</span>
            </label>
            <p className="text-xs text-muted-foreground">Last day of leave</p>
            <input
              id="endDate"
              type="date"
              {...register('endDate')}
              className="mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            {errors.endDate ? (
              <p className="text-xs text-red-600 flex items-center gap-1 mt-1">
                <Info className="h-3 w-3" />
                {errors.endDate.message}
              </p>
            ) : null}
          </div>
        </div>

        {/* AI Conflict Check Card — ternary to avoid falsy render issues (rendering-conditional-render) */}
        {watchedStart && watchedEnd ? (
          <div>
            {conflictLoading ? (
              <div className="rounded-lg border border-border bg-muted/30 p-4">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Checking availability and team conflicts…
                </div>
              </div>
            ) : cardState !== null && conflictData ? (
              <ConflictCard data={conflictData} state={cardState} />
            ) : null}
          </div>
        ) : null}

        {/* Reason */}
        <div className="space-y-1.5">
          <label htmlFor="reason" className="block text-sm font-medium text-foreground">
            Reason{' '}
            <span className="text-muted-foreground font-normal">(optional)</span>
          </label>
          <p className="text-xs text-muted-foreground">
            Providing a reason helps your manager process the request faster
          </p>
          <textarea
            id="reason"
            {...register('reason')}
            rows={3}
            className="mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
            placeholder="E.g. Family vacation, medical appointment…"
          />
          {errors.reason ? (
            <p className="text-xs text-red-600 flex items-center gap-1 mt-1">
              <Info className="h-3 w-3" />
              {errors.reason.message}
            </p>
          ) : null}
        </div>

        <Button type="submit" disabled={isPending} className="w-full gap-2">
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Submitting…
            </>
          ) : (
            'Submit Leave Request'
          )}
        </Button>
      </form>
    </div>
  )
}
