# Competition Day Playbook
## What To Do After Brainstorming + Writing Plans

> You are here: brainstorming ✅ → writing-plans ✅ → **you are here**

---

## The Full Sequence

```
Phase 0   Infrastructure ready (done)
Phase 1   Topic revealed → scenario + RAG decision (5 min)
Phase 2   Brainstorming → lock 4 features (8 min)          ✅ done
Phase 3   Writing plans → tasks with file paths (7 min)    ✅ done
Phase 4   Assign tasks in Linear (2 min)
Phase 5   Implement task by task — skill-driven + TDD-first (bulk of time)
Phase 6   Code review per completed feature
Phase 7   Verification before marking done
Phase 8   Bugs → systematic debugging
Phase 9   Demo prep
```

---

## How Implementation Works — The Key Principle

> **The plan doc tells you WHAT to build. The skills tell you HOW.**

The file `docs/plans/2026-03-08-hr-internal-tool-impl.md` contains:
- Task goals and scope
- Which skill to invoke
- Reference hints (field names, patterns, edge cases to consider)

The code hints in the plan are **starting points and reminders** — not copy-paste.
The skill you invoke will guide the actual implementation process, enforce TDD,
check for real project state, and catch issues the static plan can't anticipate.

**Never:** Copy code from the plan into files directly.
**Always:** Invoke the skill → let it read actual project files → use hints as context.

---

## PHASE 4 — Assign Tasks in Linear (2 min)

**Who:** Captain

Use the Linear MCP inside Claude Code:
```
"Create a Linear issue for each task in docs/plans/2026-03-08-hr-internal-tool-impl.md.
 Use the task title as the issue title. Assign all to me. Priority: High."
```

Reference ticket IDs (e.g. `HR-1`) in commit messages. Lets the team see progress without interrupting each other.

---

## PHASE 5 — Implement Task by Task (bulk of time)

**Who:** Developer assigned to each task

### The skill-driven loop (repeat for every task)

```
1. Read the task in the plan doc         ← understand WHAT to build
2. Invoke the skill listed in the task   ← skill drives HOW
3. Tell the skill: task title + goal     ← from "Tell the skill" section
4. Reference the hints when skill asks   ← from "Reference hints" section
5. Let the skill enforce its process     ← TDD, migration checks, etc.
6. Commit when skill's Done criteria met ← never commit a half-task
7. Mark Linear ticket Done               ← only after verification
```

### Skill → Task mapping

| Task | Skill to invoke |
|------|----------------|
| 1 — Prisma schema | `/db-migrate` |
| 2 — Zod schemas | `/new-feature` (schema step only) |
| 3 — Leave router | `/tdd-feature` |
| 4 — Onboarding router | `/tdd-feature` |
| 5 — Performance router | `/tdd-feature` |
| 6 — Sidebar + layout | `/new-feature` |
| 7 — Leave form + AI | `/new-feature` then `/ai-feature` |
| 8 — Approvals page | `/new-feature` |
| 9 — Onboarding page | `/new-feature` |
| 10 — Dashboard | `/new-feature` |
| 11 — Final verification | `/superpowers:verification-before-completion` |

### Running tasks in parallel (if 2+ developers)

Tasks with no shared files can run simultaneously. Use:
```
/superpowers:dispatching-parallel-agents
```

Safe to parallelize:
- Task 3 (leave router) + Task 4 (onboarding router) — different files
- Task 4 (onboarding router) + Task 5 (performance router) — different files
- Task 8 (approvals page) + Task 9 (onboarding page) — different files

Never parallelize tasks that both modify `root.ts` or `schema.prisma`.

### Running in a new session (when context is large)

If the current session's context is getting full, open a fresh Claude Code session:
```
/superpowers:executing-plans
```
Point it at the plan:
```
"Execute docs/plans/2026-03-08-hr-internal-tool-impl.md using the skill listed
 in each task. Stop after each task for my review."
```

---

### TDD Rules During Phase 5 — Non-Negotiable

The `tdd-guard` hook blocks writing a router without a test file existing first.

Correct order for every router task:
```
1. Create test file → src/server/trpc/routers/__tests__/[name].test.ts
2. pnpm vitest run [test-file]   → must be RED
3. Write router implementation
4. pnpm vitest run [test-file]   → must be GREEN
5. git commit both files together
```

The `/tdd-feature` skill enforces this. Follow it exactly.

### Useful supporting skills

| Situation | Skill |
|-----------|-------|
| Need a new API route (streaming, webhooks) | `/add-api-route` |
| Coverage below 80% | `/gen-tests` |
| DB schema change mid-feature | `/db-migrate` |
| Adding Claude AI to a feature | `/ai-feature` |
| Something broken | `/fix-bug` |

---

## PHASE 6 — Code Review Per Feature

**Who:** Captain (after each full feature is complete — not each task)

A "feature" = vertical slice. Example: Leave Management = tasks 1, 2, 3, 7, 8 complete.

Run 2-stage review with:
```
/superpowers:requesting-code-review
```

### Stage 1 — Spec review (@spec-reviewer)

Tell it:
```
"Run @spec-reviewer on the leave management feature.
 Check against docs/plans/2026-03-08-hr-internal-tool-design.md."
```

Checks: every requirement present, edge cases handled, auth enforced, error messages user-friendly.

**Do NOT proceed to Stage 2 until spec-reviewer returns PASS.**

### Stage 2 — Quality review (@quality-reviewer)

Only after PASS from Stage 1:
```
"Run @quality-reviewer on the leave management feature."
```

Checks: no `any` types, no N+1 queries, no unbounded `findMany`, functions < 50 lines, Zod on all inputs.

Fix all 🔴 CRITICAL before moving to next feature. Fix 🟡 WARNING if time allows.

---

## PHASE 7 — Verification Before Marking Done

**Who:** Developer who implemented the feature

Before closing a Linear ticket:
```
/superpowers:verification-before-completion
```

Must prove with actual output — not just "I think it works":
```bash
pnpm vitest run src/server/trpc/routers/__tests__/[name].test.ts
pnpm type-check
pnpm dev  # open page in browser, no console errors
```

Only mark ticket Done after all three confirm.

---

## PHASE 8 — Bug Fixing

**Who:** Whoever hits a bug

Never guess. Always:
```
/fix-bug
```
or
```
/superpowers:systematic-debugging
```

The process: reproduce reliably → write failing test → fix smallest thing → confirm GREEN → full suite passes → remove debug logs.

**Common bugs in this stack:**

| Symptom | Likely cause |
|---------|-------------|
| `UNAUTHORIZED` on tRPC call | Session not passed to test caller |
| Zod parse error on dates | Use `z.coerce.date()` not `z.date()` |
| `Cannot find module @/server/` in client component | Server code imported in client — move it |
| AI returns empty string | Check `block.type === 'text'` before returning `block.text` |
| `prisma.xxx is undefined` | Run `pnpm db:generate` after schema change |
| Types correct but tRPC returns wrong shape | Check `include` vs `select` in Prisma query |

---

## PHASE 9 — Demo Prep (last 30 min)

### Seed realistic data

Run manually:
```bash
pnpm db:seed
```
Or ask Claude to write a seed script targeting your actual schema.

Rule: No "Test User 1". No "Example Company". No Lorem Ipsum.
Use realistic names and scenarios for an HR tool (departments, managers, employees).

### Security audit

```
"Run @security-auditor on the full codebase."
```

Fix all 🔴 CRITICAL: missing auth, API key in client, no rate limit on AI endpoint.

### Final build check
```bash
pnpm build        # broken build = broken demo
pnpm type-check   # zero errors
pnpm test         # all pass
```

### Deploy
```
/deploy-to-vercel
```
Or:
```bash
vercel --prod
```

Confirm production URL loads before the demo starts. Check on mobile too.

---

## Quick Reference — Full Skill List

| Phase | Skill |
|-------|-------|
| Scenario decision | `/scenario-activate` |
| RAG decision | `/rag-decision` |
| Brainstorm | `/superpowers:brainstorming` ✅ |
| Write plan | `/superpowers:writing-plans` ✅ |
| Schema change | `/db-migrate` |
| Backend feature (TDD) | `/tdd-feature` |
| Full-stack feature | `/new-feature` |
| API route | `/add-api-route` |
| AI feature | `/ai-feature` |
| Missing tests | `/gen-tests` |
| Parallel tasks | `/superpowers:dispatching-parallel-agents` |
| Execute plan (new session) | `/superpowers:executing-plans` |
| Code review | `/superpowers:requesting-code-review` |
| Verify done | `/superpowers:verification-before-completion` |
| Fix bug | `/fix-bug` or `/superpowers:systematic-debugging` |
| Deploy | `/deploy-to-vercel` |

---

## Time Budget (4-hour competition day)

```
00:00–00:05   /scenario-activate
00:05–00:10   /rag-decision
00:10–00:18   /superpowers:brainstorming
00:18–00:25   /superpowers:writing-plans + Linear assign
00:25–03:00   PHASE 5 — implement all tasks (skill-driven, TDD-first)
03:00–03:20   PHASE 6 — code review (spec + quality)
03:20–03:30   PHASE 7+8 — verification + bug fixes
03:30–04:00   PHASE 9 — seed data + security + deploy + rehearse
```

---

## Your Next Action Right Now

Implementation plan is at:
`docs/plans/2026-03-08-hr-internal-tool-impl.md`

Start with **Task 1 — Prisma Schema**:
```
/db-migrate
```

Tell it:
> "Add HR schema. Extend User with departmentId, managerId (self-relation), leaveBalance.
>  Add LeaveType, LeaveRequest, OnboardingTemplate, OnboardingTask, ReviewCycle, ReviewEntry.
>  See docs/plans/2026-03-08-hr-internal-tool-design.md for full field spec."
