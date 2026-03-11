'use client'

import { useState, memo, useEffect, useRef } from 'react'
import { Plus, Trash2, ClipboardList, UserPlus, ChevronDown, ChevronUp } from 'lucide-react'
import { api } from '@/lib/trpc/client'
import { Button } from '@/components/ui/button'

// --- Types ---
type TemplateTask = { title: string; dueDaysFromStart: number }

// --- Template Card ---
const TemplateCard = memo(function TemplateCard({
  template,
}: {
  template: { id: string; title: string; role: string; taskPatterns: unknown }
}) {
  const patterns = Array.isArray(template.taskPatterns) ? (template.taskPatterns as TemplateTask[]) : null
  const taskCount = patterns?.length ?? 0
  return (
    <div className="rounded-xl border bg-card shadow-sm p-5 flex items-start justify-between">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <div className="p-2 rounded-lg bg-blue-100">
            <ClipboardList className="h-4 w-4 text-blue-600" />
          </div>
          <h3 className="font-semibold text-foreground">{template.title}</h3>
        </div>
        <p className="text-sm text-muted-foreground ml-10">
          Role: <span className="font-medium text-foreground">{template.role}</span>
          {' · '}
          {taskCount} task{taskCount !== 1 ? 's' : ''}
        </p>
      </div>
    </div>
  )
})

// --- Skeleton ---
function SkeletonCard() {
  return (
    <div className="rounded-xl border bg-card shadow-sm p-5 animate-pulse">
      <div className="h-4 w-40 rounded bg-muted mb-2" />
      <div className="h-3 w-24 rounded bg-muted" />
    </div>
  )
}

// --- Create Template Form ---
function CreateTemplateForm({ onSuccess }: { onSuccess: () => void }) {
  const [title, setTitle] = useState('')
  const [role, setRole] = useState('')
  const [tasks, setTasks] = useState<TemplateTask[]>([{ title: '', dueDaysFromStart: 1 }])
  const [error, setError] = useState('')

  const { mutate, isPending } = api.onboarding.createTemplate.useMutation({
    onSuccess: () => {
      setTitle('')
      setRole('')
      setTasks([{ title: '', dueDaysFromStart: 1 }])
      setError('')
      onSuccess()
    },
    onError: (e) => setError(e.message),
  })

  function addTask() {
    setTasks((t) => [...t, { title: '', dueDaysFromStart: 1 }])
  }
  function removeTask(i: number) {
    setTasks((t) => t.filter((_, idx) => idx !== i))
  }
  function updateTask(i: number, field: keyof TemplateTask, value: string | number) {
    setTasks((t) => t.map((task, idx) => (idx === i ? { ...task, [field]: value } : task)))
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim() || !role.trim()) { setError('Title and role are required'); return }
    const validTasks = tasks.filter((t) => t.title.trim())
    if (validTasks.length === 0) { setError('Add at least one task'); return }
    mutate({ title: title.trim(), role: role.trim(), tasks: validTasks })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">Template Title</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Software Engineer Onboarding"
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">Role</label>
          <input
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder="e.g. Software Engineer"
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-sm font-medium text-foreground">Tasks</label>
          <Button type="button" variant="ghost" size="sm" onClick={addTask} className="gap-1 text-xs">
            <Plus className="h-3 w-3" /> Add task
          </Button>
        </div>
        <div className="space-y-2">
          {tasks.map((task, i) => (
            <div key={i} className="flex gap-2 items-center">
              <input
                value={task.title}
                onChange={(e) => updateTask(i, 'title', e.target.value)}
                placeholder={`Task ${i + 1} title`}
                className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
              <div className="flex items-center gap-1 shrink-0">
                <input
                  type="number"
                  min={1}
                  value={task.dueDaysFromStart}
                  onChange={(e) => updateTask(i, 'dueDaysFromStart', Number(e.target.value))}
                  className="w-16 rounded-lg border border-border bg-background px-2 py-2 text-sm text-center focus:outline-none focus:ring-2 focus:ring-ring"
                />
                <span className="text-xs text-muted-foreground">days</span>
              </div>
              {tasks.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="shrink-0 text-muted-foreground hover:text-destructive"
                  onClick={() => removeTask(i)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          ))}
        </div>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <Button type="submit" disabled={isPending} className="w-full">
        {isPending ? 'Creating...' : 'Create Template'}
      </Button>
    </form>
  )
}

// --- Assign Template Form ---
function AssignTemplateForm({ templates }: { templates: { id: string; title: string }[] }) {
  const [userId, setUserId] = useState('')
  const [templateId, setTemplateId] = useState('')
  const [startDate, setStartDate] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  const { mutate, isPending } = api.onboarding.assignTemplate.useMutation({
    onSuccess: () => {
      setUserId('')
      setTemplateId('')
      setStartDate('')
      setError('')
      setSuccess(true)
      timerRef.current = setTimeout(() => setSuccess(false), 3000)
    },
    onError: (e) => setError(e.message),
  })

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!userId.trim() || !templateId || !startDate) { setError('All fields are required'); return }
    mutate({ templateId, assigneeId: userId.trim(), startDate: new Date(startDate) })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-foreground mb-1">Employee User ID</label>
        <input
          value={userId}
          onChange={(e) => setUserId(e.target.value)}
          placeholder="User ID to assign onboarding"
          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">Template</label>
          <select
            value={templateId}
            onChange={(e) => setTemplateId(e.target.value)}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="">Select template...</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>{t.title}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">Start Date</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}
      {success && <p className="text-sm text-green-600 font-medium">Onboarding assigned successfully!</p>}

      <Button type="submit" disabled={isPending} className="w-full">
        {isPending ? 'Assigning...' : 'Assign Onboarding'}
      </Button>
    </form>
  )
}

// --- Main Page ---
export default function OnboardingManagePage() {
  const { data: templates, isLoading, refetch } = api.onboarding.listTemplates.useQuery()
  const [createOpen, setCreateOpen] = useState(false)
  const [assignOpen, setAssignOpen] = useState(false)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Onboarding Management</h1>
        <p className="mt-1 text-sm text-muted-foreground">Create and assign onboarding templates</p>
      </div>

      {/* Templates list */}
      <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 className="text-lg font-semibold text-foreground">Templates</h2>
          <span className="text-sm text-muted-foreground">{templates?.length ?? 0} templates</span>
        </div>
        <div className="p-6 space-y-3">
          {isLoading ? (
            <>
              <SkeletonCard />
              <SkeletonCard />
            </>
          ) : templates && templates.length > 0 ? (
            templates.map((t) => <TemplateCard key={t.id} template={t} />)
          ) : (
            <div className="flex flex-col items-center py-10 text-center">
              <div className="p-3 rounded-full bg-muted mb-3">
                <ClipboardList className="h-6 w-6 text-muted-foreground" />
              </div>
              <p className="text-sm font-medium text-foreground">No templates yet</p>
              <p className="text-xs text-muted-foreground mt-1">Create your first onboarding template below</p>
            </div>
          )}
        </div>
      </div>

      {/* Create Template accordion */}
      <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
        <button
          type="button"
          onClick={() => setCreateOpen(!createOpen)}
          className="w-full flex items-center justify-between px-6 py-4 text-left hover:bg-muted/30 transition-colors"
        >
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-emerald-100">
              <Plus className="h-4 w-4 text-emerald-600" />
            </div>
            <span className="font-semibold text-foreground">Create Template</span>
          </div>
          {createOpen ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
        </button>
        {createOpen && (
          <div className="px-6 pb-6 border-t border-border pt-4">
            <CreateTemplateForm onSuccess={() => { void refetch() }} />
          </div>
        )}
      </div>

      {/* Assign Template accordion */}
      <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
        <button
          type="button"
          onClick={() => setAssignOpen(!assignOpen)}
          className="w-full flex items-center justify-between px-6 py-4 text-left hover:bg-muted/30 transition-colors"
        >
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-violet-100">
              <UserPlus className="h-4 w-4 text-violet-600" />
            </div>
            <span className="font-semibold text-foreground">Assign Template to Employee</span>
          </div>
          {assignOpen ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
        </button>
        {assignOpen && (
          <div className="px-6 pb-6 border-t border-border pt-4">
            <AssignTemplateForm templates={templates ?? []} />
          </div>
        )}
      </div>
    </div>
  )
}
