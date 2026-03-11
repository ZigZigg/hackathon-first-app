'use client'

import { api } from '@/lib/trpc/client'

export default function OnboardingTasksPage() {
  const { data: tasks, isLoading } = api.onboarding.listTasks.useQuery()
  const utils = api.useUtils()
  const completeTaskMutation = api.onboarding.completeTask.useMutation({
    onSuccess: async () => {
      // Invalidate the tasks query to refresh the list
      await utils.onboarding.listTasks.invalidate()
    },
  })

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-gray-900">My Onboarding Tasks</h1>
        <div className="flex items-center justify-center py-12 text-gray-500">
          Loading...
        </div>
      </div>
    )
  }

  const taskList = tasks || []
  const done = taskList.filter((t) => t.status === 'DONE').length
  const total = taskList.length
  const progressPercent = total === 0 ? 0 : Math.round((done / total) * 100)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">My Onboarding Tasks</h1>
      </div>

      {/* Empty state */}
      {total === 0 && (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-gray-300 py-16 text-center">
          <p className="text-sm text-gray-500">No onboarding tasks assigned yet</p>
        </div>
      )}

      {/* Progress section */}
      {total > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium text-gray-700">
            {done} of {total} tasks complete
          </p>
          <div className="h-2 w-full overflow-hidden rounded bg-gray-200">
            <div
              style={{ width: `${progressPercent}%` }}
              className="h-2 bg-green-500 rounded transition-all duration-300"
            />
          </div>
        </div>
      )}

      {/* Task list */}
      {total > 0 && (
        <div className="space-y-3">
          {taskList.map((task) => (
            <div
              key={task.id}
              className="flex items-start gap-4 rounded-lg border border-gray-200 p-4 hover:bg-gray-50"
            >
              <input
                type="checkbox"
                checked={task.status === 'DONE'}
                disabled={task.status === 'DONE'}
                onChange={async (e) => {
                  if (e.target.checked) {
                    await completeTaskMutation.mutateAsync({ taskId: task.id })
                  }
                }}
                className="mt-1 h-5 w-5 cursor-pointer rounded border-gray-300 text-green-600 disabled:cursor-not-allowed disabled:opacity-50"
              />
              <div className="flex-1 min-w-0">
                <p
                  className={`text-sm font-medium text-gray-900 ${
                    task.status === 'DONE' ? 'line-through opacity-60' : ''
                  }`}
                >
                  {task.title}
                </p>
                {task.dueDate && (
                  <p className="mt-1 text-xs text-gray-500">
                    Due: {new Date(task.dueDate).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
