'use client'

import { useMemo, useState, memo } from 'react'
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react'
import { api } from '@/lib/trpc/client'
import { Button } from '@/components/ui/button'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

function hashColor(str: string): string {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash)
  }
  const h = Math.abs(hash) % 360
  return `hsl(${h}, 65%, 45%)`
}

function initials(name: string | null, email: string | null): string {
  if (name) {
    const parts = name.trim().split(/\s+/)
    return parts.length >= 2
      ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
      : name.slice(0, 2).toUpperCase()
  }
  if (email) return email.slice(0, 2).toUpperCase()
  return '??'
}

function getCalendarGrid(year: number, month: number): (Date | null)[] {
  const firstDay = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const grid: (Date | null)[] = []
  for (let i = 0; i < firstDay; i++) grid.push(null)
  for (let d = 1; d <= daysInMonth; d++) grid.push(new Date(year, month, d))
  while (grid.length % 7 !== 0) grid.push(null)
  return grid
}

function isToday(date: Date | null): boolean {
  if (!date) return false
  const now = new Date()
  return (
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear()
  )
}

type LeaveEntry = {
  id: string
  startDate: Date
  endDate: Date
  user: { name: string | null; email: string | null }
  leaveType: { name: string }
  status: string
}

const LeaveChip = memo(function LeaveChip({ entry }: { entry: LeaveEntry }) {
  const color = hashColor(entry.user.name ?? entry.user.email ?? entry.id)
  const label = initials(entry.user.name, entry.user.email)
  return (
    <span
      title={`${entry.user.name ?? entry.user.email} — ${entry.leaveType.name}`}
      className="inline-flex items-center justify-center w-6 h-6 rounded-full text-white text-[10px] font-bold ring-1 ring-white"
      style={{ backgroundColor: color }}
    >
      {label}
    </span>
  )
})

const SKELETON_CELLS = Array.from({ length: 35 }, (_, i) => i)

export default function LeaveCalendarPage() {
  const { data: leaves, isLoading } = api.leave.list.useQuery()

  const today = new Date()
  const [viewYear, setViewYear] = useState(today.getFullYear())
  const [viewMonth, setViewMonth] = useState(today.getMonth())

  const approvedLeaves = useMemo(
    () => (leaves ?? []).filter((l) => l.status === 'APPROVED'),
    [leaves],
  )

  const cellEntries = useMemo(() => {
    const map = new Map<string, LeaveEntry[]>()
    for (const leave of approvedLeaves) {
      const start = new Date(leave.startDate)
      const end = new Date(leave.endDate)
      const cur = new Date(start)
      while (cur <= end) {
        if (cur.getMonth() === viewMonth && cur.getFullYear() === viewYear) {
          const key = cur.toDateString()
          const arr = map.get(key) ?? []
          arr.push(leave as LeaveEntry)
          map.set(key, arr)
        }
        cur.setDate(cur.getDate() + 1)
      }
    }
    return map
  }, [approvedLeaves, viewMonth, viewYear])

  const grid = useMemo(() => getCalendarGrid(viewYear, viewMonth), [viewYear, viewMonth])

  function prevMonth() {
    if (viewMonth === 0) { setViewYear(y => y - 1); setViewMonth(11) }
    else setViewMonth(m => m - 1)
  }
  function nextMonth() {
    if (viewMonth === 11) { setViewYear(y => y + 1); setViewMonth(0) }
    else setViewMonth(m => m + 1)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Team Calendar</h1>
          <p className="mt-1 text-sm text-muted-foreground">Approved team leaves by month</p>
        </div>
      </div>

      <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
        {/* Month navigation */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <Button variant="ghost" size="icon" onClick={prevMonth}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <h2 className="text-lg font-semibold text-foreground">
            {MONTHS[viewMonth]} {viewYear}
          </h2>
          <Button variant="ghost" size="icon" onClick={nextMonth}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        {/* Day headers */}
        <div className="grid grid-cols-7 border-b border-border">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="py-2 text-center text-xs font-medium uppercase tracking-wide text-muted-foreground"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Calendar grid */}
        {isLoading ? (
          <div className="grid grid-cols-7 divide-x divide-y divide-border">
            {SKELETON_CELLS.map((i) => (
              <div key={i} className="min-h-[80px] p-2 animate-pulse">
                <div className="h-4 w-6 rounded bg-muted mb-2" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-7 divide-x divide-y divide-border">
            {grid.map((date, idx) => {
              const entries = date ? (cellEntries.get(date.toDateString()) ?? []) : []
              const today = isToday(date)
              return (
                <div
                  key={idx}
                  className={`min-h-[80px] p-2 transition-colors ${
                    date ? 'bg-background hover:bg-muted/30' : 'bg-muted/20'
                  }`}
                >
                  {date && (
                    <>
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-sm font-medium mb-1 ${
                          today
                            ? 'bg-primary text-primary-foreground'
                            : 'text-foreground'
                        }`}
                      >
                        {date.getDate()}
                      </span>
                      <div className="flex flex-wrap gap-0.5 mt-1">
                        {entries.slice(0, 4).map((e) => (
                          <LeaveChip key={e.id + date.toDateString()} entry={e} />
                        ))}
                        {entries.length > 4 && (
                          <span className="text-[10px] text-muted-foreground self-center">
                            +{entries.length - 4}
                          </span>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="rounded-xl border bg-card shadow-sm p-4">
        <p className="text-sm font-medium text-muted-foreground mb-3">Team Members on Leave</p>
        {approvedLeaves.length === 0 ? (
          <div className="flex flex-col items-center py-6 text-center">
            <CalendarDays className="h-8 w-8 text-muted-foreground mb-2" />
            <p className="text-sm text-muted-foreground">No approved leaves this month</p>
          </div>
        ) : (
          <div className="flex flex-wrap gap-3">
            {Array.from(
              new Map(approvedLeaves.map((l) => [l.user.name ?? l.user.email ?? '', l])).values()
            ).map((leave) => (
              <div key={leave.id} className="flex items-center gap-2">
                <span
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full text-white text-[10px] font-bold"
                  style={{ backgroundColor: hashColor(leave.user.name ?? leave.user.email ?? '') }}
                >
                  {initials(leave.user.name, leave.user.email)}
                </span>
                <span className="text-sm text-foreground">
                  {leave.user.name ?? leave.user.email}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
