---
phase: 05-ux-fixes
plan: 01
subsystem: session-manager, web-components
tags: [flags-persistence, dead-code-cleanup, tdd, ux-fixes]
dependency_graph:
  requires: []
  provides: [flags-persistence-on-reopen, clean-dead-code]
  affects: [apps/api/src/session-manager.ts, apps/web/src/components]
tech_stack:
  added: []
  patterns: [TDD red-green, soft-delete flags carry-through]
key_files:
  created: []
  modified:
    - apps/api/src/session-manager.ts
    - apps/api/src/__tests__/session-manager.test.ts
    - apps/web/src/__tests__/CreateSessionForm.test.tsx
  deleted:
    - apps/web/src/components/CreateSessionForm.tsx
decisions:
  - flags stored on SessionRecord at create() time so reopen() can replay the original spawn invocation exactly
  - CreateSessionForm.tsx deleted outright — was dead code since Phase 3 introduced CreateSessionModal with flags support
metrics:
  duration: 3 minutes
  completed: 2026-03-26
  tasks_completed: 2
  files_changed: 4
requirements: [SESS-01, SESS-04]
---

# Phase 05 Plan 01: UX Fixes — Flags Persistence and Dead Code Cleanup Summary

**One-liner:** Flags persistence through session reopen() with TDD proof; dead CreateSessionForm removed; SESS-01 red border confirmed from prior fix.

## Tasks Completed

| # | Task | Commit | Files |
|---|------|--------|-------|
| 1 | Persist CLI flags on SessionRecord and use in reopen() | cd0e334 | session-manager.ts, session-manager.test.ts |
| 2 | Remove dead CreateSessionForm and update test file | 9e5cf21 | CreateSessionForm.tsx (deleted), CreateSessionForm.test.tsx |

## Decisions Made

1. **flags field on SessionRecord** — Added `flags: string[]` to the `SessionRecord` interface after the `name` field. This ensures the original CLI flags used at session creation are always available for reopen(), closing the SESS-04 gap where reopening dropped `--dangerously-skip-permissions` and other flags.

2. **Hard delete of CreateSessionForm.tsx** — The component was confirmed to have no imports in application code (only its own test file referenced it). Superseded by `CreateSessionModal.tsx` since Phase 3 which also supports name, flags, and skip-permissions checkbox. Test file replaced with a tombstone that documents the removal rationale.

## Verification Results

- `pnpm --filter api exec vitest run` — 88 tests pass (21 in session-manager including 3 new flags persistence tests)
- `pnpm --filter web exec vitest run` — 13 tests pass, tombstone test passes
- `pnpm --filter web exec tsc --noEmit` — exits 0, no broken imports
- `grep 'flags: string\[\]' apps/api/src/session-manager.ts` — confirmed present
- `grep 'record\.flags' apps/api/src/session-manager.ts` — confirmed in reopen()
- `test ! -f apps/web/src/components/CreateSessionForm.tsx` — confirmed deleted
- SESS-01 red border: `aria-[invalid=true]:border-destructive` in input.tsx and `aria-invalid={!!error}` in CreateSessionModal.tsx — both confirmed present from commit 8591688

## Deviations from Plan

None — plan executed exactly as written.

## Known Stubs

None.

## Self-Check: PASSED

- `cd0e334` — feat(05-01): persist CLI flags on SessionRecord and use in reopen() — confirmed
- `9e5cf21` — chore(05-01): remove dead CreateSessionForm; replace test with tombstone — confirmed
- `apps/api/src/session-manager.ts` — flags field and record.flags in reopen() present
- `apps/web/src/components/CreateSessionForm.tsx` — deleted, does not exist
- `apps/web/src/__tests__/CreateSessionForm.test.tsx` — tombstone present
