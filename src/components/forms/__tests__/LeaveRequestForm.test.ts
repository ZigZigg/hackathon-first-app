import { describe, it, expect } from 'vitest'
import { createLeaveSchema } from '@/lib/validations/leave'

type ConflictData = {
  approved: boolean
  balanceRemaining: number
  conflicts: { userName: string; dates: string }[]
  suggestion?: string
  warning?: string
}

/**
 * Determines the conflict card state based on the data returned from checkConflict.
 * Returns 'green', 'yellow', or 'red'.
 */
function getConflictCardState(data: ConflictData): 'green' | 'yellow' | 'red' {
  if (!data.approved || data.conflicts.length >= 3) return 'red'
  if (data.conflicts.length >= 1) return 'yellow'
  return 'green'
}

describe('LeaveRequestForm logic', () => {
  describe('createLeaveSchema validation', () => {
    it('accepts valid leave request data', () => {
      const result = createLeaveSchema.safeParse({
        leaveTypeId: 'type-1',
        startDate: new Date('2026-04-01'),
        endDate: new Date('2026-04-05'),
        reason: 'Holiday',
      })
      expect(result.success).toBe(true)
    })

    it('rejects missing leaveTypeId', () => {
      const result = createLeaveSchema.safeParse({
        leaveTypeId: '',
        startDate: new Date('2026-04-01'),
        endDate: new Date('2026-04-05'),
      })
      expect(result.success).toBe(false)
    })

    it('rejects endDate before startDate', () => {
      const result = createLeaveSchema.safeParse({
        leaveTypeId: 'type-1',
        startDate: new Date('2026-04-05'),
        endDate: new Date('2026-04-01'),
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        const endDateError = result.error.issues.find((i) =>
          i.path.includes('endDate')
        )
        expect(endDateError).toBeDefined()
      }
    })

    it('accepts same startDate and endDate (single day leave)', () => {
      const result = createLeaveSchema.safeParse({
        leaveTypeId: 'type-1',
        startDate: new Date('2026-04-01'),
        endDate: new Date('2026-04-01'),
      })
      expect(result.success).toBe(true)
    })

    it('accepts leave without reason (optional)', () => {
      const result = createLeaveSchema.safeParse({
        leaveTypeId: 'type-1',
        startDate: new Date('2026-04-01'),
        endDate: new Date('2026-04-05'),
      })
      expect(result.success).toBe(true)
    })

    it('coerces string dates to Date objects', () => {
      const result = createLeaveSchema.safeParse({
        leaveTypeId: 'type-1',
        startDate: '2026-04-01',
        endDate: '2026-04-05',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.startDate).toBeInstanceOf(Date)
        expect(result.data.endDate).toBeInstanceOf(Date)
      }
    })
  })

  describe('getConflictCardState', () => {
    it('returns green when no conflicts and approved', () => {
      const data: ConflictData = {
        approved: true,
        balanceRemaining: 10,
        conflicts: [],
      }
      expect(getConflictCardState(data)).toBe('green')
    })

    it('returns yellow when 1 conflict and approved', () => {
      const data: ConflictData = {
        approved: true,
        balanceRemaining: 10,
        conflicts: [{ userName: 'Alice', dates: 'Apr 1–5' }],
      }
      expect(getConflictCardState(data)).toBe('yellow')
    })

    it('returns yellow when 2 conflicts and approved', () => {
      const data: ConflictData = {
        approved: true,
        balanceRemaining: 10,
        conflicts: [
          { userName: 'Alice', dates: 'Apr 1–5' },
          { userName: 'Bob', dates: 'Apr 2–4' },
        ],
      }
      expect(getConflictCardState(data)).toBe('yellow')
    })

    it('returns red when 3+ conflicts', () => {
      const data: ConflictData = {
        approved: true,
        balanceRemaining: 10,
        conflicts: [
          { userName: 'Alice', dates: 'Apr 1–5' },
          { userName: 'Bob', dates: 'Apr 2–4' },
          { userName: 'Charlie', dates: 'Apr 3–5' },
        ],
      }
      expect(getConflictCardState(data)).toBe('red')
    })

    it('returns red when approved is false (insufficient balance)', () => {
      const data: ConflictData = {
        approved: false,
        balanceRemaining: 0,
        conflicts: [],
        warning: 'Insufficient leave balance',
      }
      expect(getConflictCardState(data)).toBe('red')
    })

    it('returns red when approved is false even with no conflicts', () => {
      const data: ConflictData = {
        approved: false,
        balanceRemaining: 2,
        conflicts: [{ userName: 'Alice', dates: 'Apr 1–3' }],
      }
      expect(getConflictCardState(data)).toBe('red')
    })
  })
})
