# HR & People Management Implementation Plan

> **For Claude:** This is a SKILL-DRIVEN plan. The design doc has the "what to build".
> The skills in `.claude/skills/` drive the "how". Code snippets here are REFERENCE HINTS
> only — do not copy-paste them. Invoke the correct skill for each task, let the skill
> guide the process, and use the hints below to inform your decisions.
>
> Skill invocation order per task: skill → read hint → adapt to actual project state.

**Goal:** Build HR Internal Tool — Leave Management (hero + AI), Onboarding Assistant, Performance Review.

**Design doc:** `docs/plans/2026-03-08-hr-internal-tool-design.md` — read this first for full entity/router/page spec.

**Architecture:** Scenario A monolithic tRPC. Single Prisma schema. AI via context stuffing. One-level approval: Employee → Manager.

**Tech Stack:** Next.js 15, tRPC v11, Prisma + Supabase, NextAuth v5, Vercel AI SDK + claude-sonnet-4-6, Zod, shadcn/ui, Vitest

---

## How To Use This Plan

1. Pick the next task
2. Invoke the skill listed under **Skill**
3. Tell the skill what you're building (task title + goal)
4. Use the **Reference hints** section as context — not copy-paste
5. Let the skill enforce the process (TDD cycle, migration checks, etc.)
6. Commit when the skill's "Done when" criteria are met
7. Move to next task

---

## Task 1: Prisma Schema

**Skill:** `/db-migrate`

**What to build:** Extend `User` model + add all feature models for Leave, Onboarding, and Performance.

**Tell the skill:**
> "Add HR schema to prisma/schema.prisma. Extend User with departmentId, managerId (self-relation), leaveBalance. Add LeaveType, LeaveRequest, OnboardingTemplate, OnboardingTask, ReviewCycle, ReviewEntry models. Then migrate."

**Reference hints (inform your decisions, don't copy blindly):**

- `User` extensions: `departmentId String?`, `managerId String?` (self-relation "Reports"), `leaveBalance Int @default(20)`
- `LeaveRequest` key fields: `userId`, `leaveTypeId`, `startDate DateTime`, `endDate DateTime`, `days Int`, `status LeaveStatus @default(PENDING)`, `managerId`, `reason String?`, `managerNote String?`
- `LeaveStatus` enum: `PENDING APPROVED REJECTED`
- `OnboardingTask` key fields: `assigneeId`, `templateId?`, `title`, `dueDate?`, `status TaskStatus`
- `TaskStatus` enum: `PENDING IN_PROGRESS DONE`
- `ReviewEntry` key fields: `cycleId`, `revieweeId`, `reviewerId`, `ratings Json @default("{}")`, `aiSummary String? @db.Text`, `status ReviewStatus`
- Add `@@index` on any field used in WHERE or ORDER BY
- Migration name: `init-hr-schema`

**Done when:** Migration applied ✅ | `pnpm db:generate` run ✅ | `pnpm type-check` passes ✅

---

## Task 2: Zod Validation Schemas

**Skill:** `/new-feature` (Step 2 only — validation schema step)

**What to build:** Zod schemas for all three feature domains. These are the shared FE + BE source of truth.

**Tell the skill:**
> "Create Zod validation schemas only — no router yet. Three files: src/lib/validations/leave.ts, onboarding.ts, performance.ts."

**Reference hints:**

- `leave.ts`: `createLeaveSchema` (leaveTypeId, startDate, endDate with `.refine` endDate >= startDate, reason optional), `approveLeaveSchema` (id, managerNote optional), `rejectLeaveSchema` (id, managerNote required), `checkConflictSchema` (startDate, endDate, userId)
- `onboarding.ts`: `createTemplateSchema` (role, title, tasks array with title + dueDaysFromStart), `assignTemplateSchema` (templateId, assigneeId, startDate), `completeTaskSchema` (taskId)
- `performance.ts`: `createCycleSchema` (title, startDate, endDate), `submitReviewSchema` (cycleId, revieweeId, ratings object with performance/collaboration/growth 1–5 + comments optional), `generateSummarySchema` (entryId)
- Use `z.coerce.date()` for all date fields — form inputs are strings
- Export inferred types: `export type CreateLeaveInput = z.infer<typeof createLeaveSchema>`

**Done when:** Three files exist ✅ | `pnpm type-check` passes ✅ | No router code yet ✅

---

## Task 3: Leave tRPC Router (Hero Feature)

**Skill:** `/tdd-feature`

**What to build:** The core leave router with all procedures including AI conflict check.

**Tell the skill:**
> "Create the leave tRPC router. Test file first at src/server/trpc/routers/__tests__/leave.test.ts. Procedures: list, getBalance, create (validates balance + managerId), approve (MEMBER+), reject (MEMBER+, note required), checkConflict (AI via queryWithContext), listTypes, listApprovals (MEMBER+). Register in root.ts."

**Reference hints:**

- Import `queryWithContext` from `@/server/services/ai.service` for `checkConflict`
- `checkConflict` fetches: user's leaveBalance + departmentId, all APPROVED leaves overlapping the date range for their department → sends as context to Claude → parses JSON response `{ approved, balanceRemaining, conflicts[], suggestion?, warning? }`
- Wrap JSON.parse in try/catch — return safe fallback if Claude response isn't valid JSON
- `approve` must use `db.$transaction` to atomically: update status to APPROVED + decrement `user.leaveBalance` by `request.days`
- `reject` requires `managerNote` — throw `BAD_REQUEST` if empty
- `create` must check: balance sufficient, managerId exists on user — user-friendly error messages
- Role guard pattern: middleware that throws `FORBIDDEN` if `ctx.session.user.role === 'VIEWER'`
- Test cases to cover: list returns own requests for VIEWER, UNAUTHORIZED when no session, approve throws FORBIDDEN for VIEWER, getBalance returns correct value

**Done when:** All tests GREEN ✅ | Router registered in root.ts ✅ | `pnpm type-check` passes ✅

---

## Task 4: Onboarding tRPC Router

**Skill:** `/tdd-feature`

**What to build:** Onboarding router — task tracking + template management.

**Tell the skill:**
> "Create onboarding tRPC router. Test file first. Procedures: listTasks (own tasks), completeTask (VIEWER — verify ownership), createTemplate (ADMIN only), assignTemplate (ADMIN — creates tasks from template with due dates), listTemplates (ADMIN)."

**Reference hints:**

- `completeTask` must verify `task.assigneeId === ctx.session.user.id` before updating — throw `FORBIDDEN` otherwise
- `assignTemplate` fetches template + its tasks, creates `OnboardingTask` records for the assignee with `dueDate = startDate + (index * 2 days)` — use `date-fns` `addDays`
- `createTemplate` creates template + nested tasks in one Prisma call using `tasks: { create: [...] }`
- Test cases: listTasks returns empty array, completeTask throws FORBIDDEN for wrong user, createTemplate throws FORBIDDEN for VIEWER

**Done when:** All tests GREEN ✅ | Router registered in root.ts ✅ | `pnpm type-check` passes ✅

---

## Task 5: Performance tRPC Router

**Skill:** `/tdd-feature`

**What to build:** Performance review router with AI-generated summaries.

**Tell the skill:**
> "Create performance tRPC router. Test file first. Procedures: listCycles (all roles), createCycle (ADMIN), submitReview (MEMBER — upsert by cycleId+revieweeId+reviewerId), generateSummary (ADMIN — calls Claude to write 3-sentence summary, stores in aiSummary), myReviews (own received reviews)."

**Reference hints:**

- `submitReview` uses `upsert` with composite unique key `{ cycleId_revieweeId_reviewerId }` — add this `@@unique` to the Prisma model if not already there
- `generateSummary` calls `queryWithContext` with `{ name, ratings }` → prompt: "Write a 3-sentence professional performance review summary" → stores result in `reviewEntry.aiSummary`
- Test cases: listCycles accessible to all roles, createCycle throws FORBIDDEN for VIEWER, submitReview upserts correctly

**Done when:** All tests GREEN ✅ | Router registered in root.ts ✅ | `pnpm type-check` passes ✅

---

## Task 6: Role-Aware Sidebar + Layout

**Skill:** `/new-feature` (frontend steps only — hook + component + layout)

**What to build:** Sidebar navigation that shows/hides items based on user role. Dashboard layout wrapper.

**Tell the skill:**
> "Build a role-aware sidebar component at src/components/layout/Sidebar.tsx and wire it into src/app/(dashboard)/layout.tsx. No backend work needed."

**Reference hints:**

- Nav items and their role visibility:
  - Dashboard → all roles
  - My Leaves → VIEWER
  - Team Calendar → all roles
  - Approvals → MEMBER, ADMIN
  - My Tasks (Onboarding) → VIEWER
  - Onboarding Manage → ADMIN
  - My Reviews → VIEWER
  - Review Cycles → ADMIN
  - Settings → ADMIN
- Use `useSession()` to get role, filter `navItems` array before rendering
- Active state: `pathname.startsWith(item.href)` → different background
- Layout: `flex h-screen` — sidebar fixed width, main area scrollable

**Done when:** Sidebar renders ✅ | Role filtering works ✅ | Active link highlighted ✅ | No TypeScript errors ✅

---

## Task 7: Leave Request Form + My Leaves Page (Hero)

**Skill:** `/new-feature` then `/ai-feature` for the conflict check UI

**What to build:** The hero feature — leave request form with real-time AI conflict detection card, plus My Leaves list page.

**Tell the skill for the form:**
> "Build LeaveRequestForm at src/components/forms/LeaveRequestForm.tsx. Uses react-hook-form + createLeaveSchema. On date range selection, fires api.leave.checkConflict query (enabled only when both dates + userId present). Show AI result card below date picker. Submit calls api.leave.create."

**Tell the skill for the AI card:**
> "Add AI conflict check UX to LeaveRequestForm. The checkConflict tRPC query returns { approved, balanceRemaining, conflicts[], suggestion?, warning? }. Show: loading state while fetching, green card if no conflicts, yellow if 1-2 conflicts, red if 3+. Show suggestion and warning text if present."

**Reference hints:**

- Use `api.leave.checkConflict.useQuery(input, { enabled: !!(startDate && endDate && userId) })` — this auto-fires on date change
- Three card states: 🟢 no conflicts, 🟡 1–2 conflicts, 🔴 3+ conflicts or insufficient balance
- My Leaves page (`/leave/my/page.tsx`): server component, calls `api.leave.list()` + `api.leave.getBalance()` in parallel, shows balance in header, list of requests with status badge, link to `/leave/request`
- Status badge colors: PENDING=yellow, APPROVED=green, REJECTED=red
- Empty state: "No leave requests yet" — never a blank screen

**Done when:** Form submits ✅ | AI card appears on date pick ✅ | My Leaves page shows list + balance ✅ | Loading + empty states present ✅

---

## Task 8: Approvals Page

**Skill:** `/new-feature` (frontend only)

**What to build:** Manager approvals queue — list of pending requests with inline approve/reject.

**Tell the skill:**
> "Build /leave/approvals/page.tsx as a client component. Calls api.leave.listApprovals. Shows pending requests with employee name, leave type, date range, reason. Inline note input per request. Approve and Reject buttons. Refetch after action."

**Reference hints:**

- Client component (`'use client'`) — needs mutation callbacks
- Note input per request: local state `Record<string, string>` keyed by request id
- Reject requires note — disable Reject button or show error if note empty
- Loading state: skeleton or spinner while data fetches
- Empty state: "No pending requests" — not a blank screen

**Done when:** Approvals list renders ✅ | Approve/Reject work ✅ | List refreshes after action ✅

---

## Task 9: Onboarding Tasks Page

**Skill:** `/new-feature` (frontend only)

**What to build:** Employee checklist view with progress bar.

**Tell the skill:**
> "Build /onboarding/tasks/page.tsx as a client component. Calls api.onboarding.listTasks. Shows progress bar (done/total), checklist of tasks with checkbox. Checking a box calls api.onboarding.completeTask. Completed tasks show strikethrough."

**Reference hints:**

- Progress: `Math.round((done / total) * 100)` — CSS width percentage on a colored div
- Completed tasks: `opacity-60` + `line-through` styling
- Due date shown in muted text if present
- Empty state: "No onboarding tasks assigned yet"

**Done when:** Checklist renders ✅ | Tasks complete on check ✅ | Progress bar updates ✅

---

## Task 10: Dashboard Page

**Skill:** `/new-feature` (frontend only)

**What to build:** Landing page with KPI cards showing leave balance and pending approvals count.

**Tell the skill:**
> "Build /dashboard/page.tsx as a server component. Show KPI cards: leave balance (from api.leave.getBalance), pending approvals count for MEMBER/ADMIN (from api.leave.listApprovals length). Use icon + number + label layout."

**Reference hints:**

- Server component — fetch both in `Promise.all` where role allows
- KPI card: icon (lucide-react) + large number + label text
- Show approvals card only for MEMBER/ADMIN — check session role server-side
- Keep it simple: 2–3 cards is enough for a hackathon dashboard

**Done when:** Dashboard loads ✅ | KPI numbers are real data ✅ | No TypeScript errors ✅

---

## Task 11: Final Verification

**Skill:** `/superpowers:verification-before-completion`

**What to verify — run each command and confirm output:**

```bash
pnpm type-check    # zero errors
pnpm test          # all pass
pnpm build         # must succeed — broken build = broken demo
```

**Manual checklist:**
- [ ] Employee submits leave → appears in My Leaves as PENDING
- [ ] AI conflict card appears when dates selected
- [ ] Manager sees request in Approvals
- [ ] Manager approves → status changes to APPROVED, balance decrements
- [ ] Manager rejects → requires note
- [ ] Onboarding checklist loads, tasks complete on click
- [ ] Role-based nav: VIEWER sees My Leaves, not Approvals
- [ ] No blank screens anywhere (empty states present)
- [ ] No browser console errors

**Done when:** All commands pass ✅ | Manual checklist complete ✅ | Ready for demo ✅
