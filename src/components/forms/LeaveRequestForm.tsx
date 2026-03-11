'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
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

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {successMessage && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-green-800">
          {successMessage}
        </div>
      )}

      {createMutation.error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
          {createMutation.error.message}
        </div>
      )}

      {/* Leave Type */}
      <div className="space-y-1">
        <label htmlFor="leaveTypeId" className="block text-sm font-medium text-gray-700">
          Leave Type
        </label>
        <select
          id="leaveTypeId"
          {...register('leaveTypeId')}
          className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        >
          <option value="">Select leave type</option>
          {leaveTypes?.map((type) => (
            <option key={type.id} value={type.id}>
              {type.name}
            </option>
          ))}
        </select>
        {errors.leaveTypeId && (
          <p className="text-sm text-red-600">{errors.leaveTypeId.message}</p>
        )}
      </div>

      {/* Start Date */}
      <div className="space-y-1">
        <label htmlFor="startDate" className="block text-sm font-medium text-gray-700">
          Start Date
        </label>
        <input
          id="startDate"
          type="date"
          {...register('startDate')}
          className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
        {errors.startDate && (
          <p className="text-sm text-red-600">{errors.startDate.message}</p>
        )}
      </div>

      {/* End Date */}
      <div className="space-y-1">
        <label htmlFor="endDate" className="block text-sm font-medium text-gray-700">
          End Date
        </label>
        <input
          id="endDate"
          type="date"
          {...register('endDate')}
          className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
        {errors.endDate && (
          <p className="text-sm text-red-600">{errors.endDate.message}</p>
        )}
      </div>

      {/* AI Conflict Check Card */}
      {!!(watchedStart && watchedEnd) && (
        <div>
          {conflictLoading && (
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-gray-400 border-t-transparent" />
                Checking for conflicts...
              </div>
            </div>
          )}

          {!conflictLoading && cardState === 'green' && conflictData && (
            <div className="rounded-lg border border-green-200 bg-green-50 p-4">
              <p className="text-sm font-medium text-green-800">
                Looks good — {conflictData.balanceRemaining} days remaining, no team conflicts
              </p>
              {conflictData.suggestion && (
                <p className="mt-1 text-sm text-green-700">{conflictData.suggestion}</p>
              )}
            </div>
          )}

          {!conflictLoading && cardState === 'yellow' && conflictData && (
            <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-4">
              <p className="text-sm font-medium text-yellow-800">Team conflicts detected</p>
              <ul className="mt-2 space-y-1">
                {conflictData.conflicts.map((c, i) => (
                  <li key={i} className="text-sm text-yellow-700">
                    {c.userName}: {c.dates}
                  </li>
                ))}
              </ul>
              {conflictData.warning && (
                <p className="mt-2 text-sm text-yellow-700">{conflictData.warning}</p>
              )}
            </div>
          )}

          {!conflictLoading && cardState === 'red' && conflictData && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4">
              <p className="text-sm font-medium text-red-800">
                {!conflictData.approved
                  ? (conflictData.warning ?? 'Insufficient leave balance')
                  : 'High team conflict — 3 or more teammates on leave'}
              </p>
              {conflictData.conflicts.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {conflictData.conflicts.map((c, i) => (
                    <li key={i} className="text-sm text-red-700">
                      {c.userName}: {c.dates}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      {/* Reason */}
      <div className="space-y-1">
        <label htmlFor="reason" className="block text-sm font-medium text-gray-700">
          Reason <span className="text-gray-400">(optional)</span>
        </label>
        <textarea
          id="reason"
          {...register('reason')}
          rows={3}
          className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          placeholder="Provide a reason for your leave request..."
        />
        {errors.reason && (
          <p className="text-sm text-red-600">{errors.reason.message}</p>
        )}
      </div>

      <Button
        type="submit"
        disabled={isSubmitting || createMutation.isPending}
        className="w-full"
      >
        {createMutation.isPending ? 'Submitting...' : 'Submit Leave Request'}
      </Button>
    </form>
  )
}
