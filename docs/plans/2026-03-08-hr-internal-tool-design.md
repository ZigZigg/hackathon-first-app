# HR & People Management — Internal Tool Design

**Date:** 2026-03-08
**Scenario:** A — Internal Tool
**Architecture:** Option A — Monolithic tRPC, single schema, shared auth

---

## Context

Mid-size company internal tool. HR team (ADMIN) + Managers (MEMBER) + Employees (VIEWER).
One-level approval: Employee submits → Manager approves/rejects → done.

**Hero feature:** Leave Management (60% effort)
**Supporting:** Onboarding Assistant (25%), Performance Review (15%)

---

## Data Model

### Always present
- `User` — extend with `departmentId`, `managerId` (self-relation), `leaveBalance Int @default(20)`

### Leave Management
- `LeaveRequest` — id, userId, type, startDate, endDate, days, status (PENDING/APPROVED/REJECTED), managerId, reason, managerNote, createdAt
- `LeaveType` — configurable types with max days per year (ANNUAL, SICK, UNPAID)

### Onboarding
- `OnboardingTemplate` — role-based task list template
- `OnboardingTask` — id, assigneeId, title, dueDate, status, templateId

### Performance
- `ReviewCycle` — id, title, startDate, endDate, status
- `ReviewEntry` — id, revieweeId, reviewerId, ratings Json, aiSummary, status

### Role mapping
- `ADMIN` = HR team — full access, configure leave types, view all
- `MEMBER` = Manager — approve/reject direct reports' requests
- `VIEWER` = Employee — submit requests, view own data

---

## Pages & Navigation

Sidebar is role-aware — items shown based on role.

```
Dashboard        (all roles)
Leave
  ├── My Leaves        (VIEWER)
  ├── Team Calendar    (all roles)
  └── Approvals        (MEMBER/ADMIN)
Onboarding
  ├── My Tasks         (VIEWER)
  └── Manage           (ADMIN)
Performance
  ├── My Reviews       (VIEWER)
  └── Review Cycles    (ADMIN)
Settings             (ADMIN)
```

### Key pages
- `/dashboard` — KPI cards (leave balance, pending approvals, onboarding completion %), activity feed
- `/leave/request` — form with AI conflict check firing on date selection
- `/leave/approvals` — pending requests table with inline approve/reject + note
- `/leave/calendar` — monthly team calendar, color-coded by person
- `/onboarding/tasks` — checklist with progress bar
- `/performance/review/[id]` — structured ratings form + "Generate AI Summary" button

---

## AI Feature — Leave Conflict Detection

**Trigger:** Date range selected on leave request form
**Pattern:** Context stuffing via `queryWithContext` from `ai.service.ts`, called through tRPC (not streaming)

**Context sent to Claude:**
1. Requesting user's leave balance and already-taken days
2. All approved leaves for their department in the selected date range

**Response shape:**
```ts
{
  approved: boolean,
  balanceRemaining: number,
  conflicts: { userName: string, dates: string }[],
  suggestion?: string,  // "Consider Aug 12–16 — only 1 teammate away"
  warning?: string      // "Only 3 days remaining after this request"
}
```

**UX card below date picker:**
- 🟢 "Looks good — 8 days remaining, no team conflicts"
- 🟡 "2 teammates off that week — manageable but worth noting"
- 🔴 "Only 1 day balance remaining" or "4 of 6 teammates away"

---

## tRPC Routers

### leave.router
- `list` — own requests, or all for ADMIN/MEMBER
- `create` — validates balance, triggers AI check
- `approve` — MEMBER/ADMIN, optional note
- `reject` — MEMBER/ADMIN, note required
- `checkConflict` — AI context stuffing, called on date pick
- `getBalance` — own balance + usage breakdown

### onboarding.router
- `listTasks` — own tasks
- `completeTask` — VIEWER
- `createTemplate` — ADMIN
- `assignTemplate` — ADMIN, creates tasks for a user

### performance.router
- `listCycles` — all
- `createCycle` — ADMIN
- `submitReview` — MEMBER, structured ratings
- `generateSummary` — ADMIN, calls Claude, stores aiSummary

### users.router
- `list` — ADMIN
- `updateRole` — ADMIN
- `listDirect` — MEMBER, own direct reports

---

## Conventions
- All routes: auth checked first, Zod-validated input, no raw SQL
- Zod schemas in `src/lib/validations/` — shared FE + BE
- AI calls server-side only — no API keys on client
- All list pages: loading skeleton / empty state / error state required
