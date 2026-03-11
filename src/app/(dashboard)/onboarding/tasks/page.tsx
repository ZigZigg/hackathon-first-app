'use client'

import { useMemo } from 'react'
import { CheckCircle2, Circle, ClipboardList } from 'lucide-react'
import { api } from '@/lib/trpc/client'

const TODAY = new Date()
TODAY.setHours(0, 0, 0, 0)

function isOverdue(dueDate: Date | null | undefined): boolean {
  if (dueDate == null) return false
  return new Date(dueDate) < TODAY
}

function formatDueDate(dueDate: Date): string {
  return new Date(dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

// Skeleton task row — hoisted outside render (rendering-hoist-jsx)
function SkeletonTaskRow() {
  return (
    <div className="flex items-center gap-4 rounded-lg border border-border bg-card p-4 animate-pulse">
      <div className="h-5 w-5 rounded-full bg-muted flex-shrink-0" />
      <div className="flex-1 space-y-1">
        <div className="h-4 w-48 rounded bg-muted" />
        <div className="h-3 w-24 rounded bg-muted" />
      </div>
      <div className="h-3 w-16 rounded bg-muted" />
    </div>
  )
}

const SKELETON_ROWS = [1, 2, 3, 4]

type Task = {
  id: string
  title: string
  status: string
  dueDate?: Date | null
}

function TaskRow({ task, onComplete }: { task: Task; onComplete: (id: string) => void }) {
  const done = task.status === 'DONE'
  const overdue = !done && isOverdue(task.dueDate)

  return (
    <div
      className={`flex items-center gap-4 rounded-lg border p-4 transition-colors ${
        done
          ? 'border-border bg-muted/20'
          : 'border-border bg-card hover:bg-muted/30'
      }`}
    >
      <button
        type="button"
        disabled={done}
        onClick={() => !done && onComplete(task.id)}
        className="flex-shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-full disabled:cursor-not-allowed"
        aria-label={done ? 'Task completed' : `Mark "${task.title}" as done`}
      >
        {done ? (
          <CheckCircle2 className="h-5 w-5 text-green-500" />
        ) : (
          <Circle className="h-5 w-5 text-muted-foreground hover:text-primary transition-colors" />
        )}
      </button>

      <div className="flex-1 min-w-0">
        <p
          className={`text-sm font-medium ${
            done ? 'line-through text-muted-foreground' : 'text-foreground'
          }`}
        >
          {task.title}
        </p>
      </div>

      {task.dueDate ? (
        <span
          className={`text-xs font-medium flex-shrink-0 ${
            done
              ? 'text-muted-foreground'
              : overdue
                ? 'text-red-600'
                : 'text-muted-foreground'
          }`}
        >
          {overdue && !done ? 'Overdue · ' : 'Due '}
          {formatDueDate(task.dueDate)}
        </span>
      ) : null}
    </div>
  )
}

export default function OnboardingTasksPage() {
  const { data: tasks, isLoading } = api.onboarding.listTasks.useQuery()
  const utils = api.useUtils()
  const completeTaskMutation = api.onboarding.completeTask.useMutation({
    onSuccess: async () => {
      await utils.onboarding.listTasks.invalidate()
    },
  })

  // Early return for loading (enables clean skeleton pattern — rerender-memo)
  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">My Onboarding Tasks</h1>
          <p className="text-sm text-muted-foreground mt-1">Track your onboarding progress</p>
        </div>
        <div className="rounded-xl border bg-card shadow-sm p-6 animate-pulse">
          <div className="h-4 w-32 rounded bg-muted mb-2" />
          <div className="h-2 w-full rounded-full bg-muted mt-4" />
        </div>
        <div className="space-y-3">
          {SKELETON_ROWS.map((i) => (
            <SkeletonTaskRow key={i} />
          ))}
        </div>
      </div>
    )
  }

  const taskList = tasks ?? []
  const total = taskList.length
  const done = taskList.filter((t) => t.status === 'DONE').length
  const progressPercent = total === 0 ? 0 : Math.round((done / total) * 100)

  // Group tasks by status — useMemo to avoid recomputing on every render (rerender-memo)
  const { todoTasks, doneTasks } = useMemo(() => {
    return {
      todoTasks: taskList.filter((t) => t.status !== 'DONE'),
      doneTasks: taskList.filter((t) => t.status === 'DONE'),
    }
  }, [taskList])

  const handleComplete = (taskId: string) => {
    void completeTaskMutation.mutateAsync({ taskId })
  }

  // Empty state — early return (js-early-exit pattern)
  if (total === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">My Onboarding Tasks</h1>
          <p className="text-sm text-muted-foreground mt-1">Track your onboarding progress</p>
        </div>
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-20 text-center bg-card">
          <div className="p-4 rounded-full bg-muted mb-4">
            <ClipboardList className="h-8 w-8 text-muted-foreground" />
          </div>
          <p className="text-base font-medium text-foreground">No tasks assigned yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Your onboarding tasks will appear here once assigned.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">My Onboarding Tasks</h1>
        <p className="text-sm text-muted-foreground mt-1">Track your onboarding progress</p>
      </div>

      {/* Progress card */}
      <div className="rounded-xl border bg-card shadow-sm p-6">
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-sm font-medium text-muted-foreground">Overall Progress</p>
            <p className="text-2xl font-bold tracking-tight text-foreground mt-0.5">
              {done} <span className="text-base font-normal text-muted-foreground">of {total} complete</span>
            </p>
          </div>
          <div className="text-right">
            <span className={`text-2xl font-bold ${progressPercent === 100 ? 'text-green-600' : 'text-primary'}`}>
              {progressPercent}%
            </span>
          </div>
        </div>
        <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
          <div
            className={`h-2 rounded-full transition-all duration-500 ${
              progressPercent === 100
                ? 'bg-green-500'
                : 'bg-gradient-to-r from-blue-500 to-indigo-600'
            }`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* To Do section */}
      {todoTasks.length > 0 ? (
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-3">
            To Do &mdash; {todoTasks.length}
          </h2>
          <div className="space-y-2">
            {todoTasks.map((task) => (
              <TaskRow key={task.id} task={task} onComplete={handleComplete} />
            ))}
          </div>
        </section>
      ) : null}

      {/* Done section */}
      {doneTasks.length > 0 ? (
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-3">
            Completed &mdash; {doneTasks.length}
          </h2>
          <div className="space-y-2">
            {doneTasks.map((task) => (
              <TaskRow key={task.id} task={task} onComplete={handleComplete} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  )
}
