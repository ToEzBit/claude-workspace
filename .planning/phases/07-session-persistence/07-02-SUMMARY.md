---
phase: 07-session-persistence
plan: "02"
subsystem: api
tags: [sqlite, session-manager, node-pty, persistence, conversationId, session-store]

# Dependency graph
requires:
  - phase: 07-01
    provides: SessionStore class with upsert/flushChunks/loadAll/prune methods backed by SQLite

provides:
  - SessionManager wired to SessionStore — every state change persists to SQLite
  - conversationId UUID on every SessionRecord (set at create time, updated on reopen)
  - --session-id <uuid> flag passed to PTY spawn on create()
  - --resume <conversationId> flag passed to PTY spawn on reopen()
  - flushAll() method flushes all active session output buffers to SQLite in one pass
  - killAll() calls flushAll() before hard-deleting to preserve history on shutdown
  - SessionInfo now includes optional conversationId field for frontend reopen affordance

affects: [07-03, routes, frontend-session-list, reopen-flow]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - upsertRecord() private helper syncs SessionRecord state to SQLite on every mutation
    - Optional dependency injection — SessionStore passed to SessionManager constructor (no store = no-op)
    - Live binding capture for spawn args in pty-mock using module-level _spawnArgs + getSpawnArgs()

key-files:
  created: []
  modified:
    - packages/types/src/index.ts
    - apps/api/src/session-manager.ts
    - apps/api/src/__tests__/session-manager.test.ts
    - apps/api/src/__tests__/helpers/pty-mock.ts
    - apps/api/src/__tests__/session-flags.test.ts

key-decisions:
  - "SessionStore injected via optional constructor param — no store = no-op, enables backward-compatible use without SQLite"
  - "upsertRecord() private helper centralizes all store.upsert() calls to avoid repetition across methods"
  - "kill() calls store.flushChunks() after setStatus(closed) — separate from onExit flush to handle explicit kill() calls"
  - "getSpawnArgs() function exported from pty-mock instead of exporting let spawnArgs — avoids ESM live-binding issues in Vitest"
  - "session-flags.test.ts updated to expect --session-id prefix — existing exact-match assertions replaced with arrayContaining"

patterns-established:
  - "Pattern 1: Every SessionRecord mutation calls upsertRecord() — setStatus, updateName, create, reopen all persist immediately"
  - "Pattern 2: flushChunks called on both kill() and onExit() to handle both explicit kills and natural exits"
  - "Pattern 3: killAll() calls flushAll() first, then hard-deletes — never lose history on graceful shutdown"

requirements-completed: [PERSIST-01, PERSIST-03]

# Metrics
duration: 5min
completed: 2026-03-27
---

# Phase 07 Plan 02: Session Store Integration Summary

**SessionManager wired to SQLite via SessionStore injection: every create/status/name change upserts to DB, outputBuffer flushed on close, reopen passes --resume + --session-id to Claude CLI**

## Performance

- **Duration:** 5 min
- **Started:** 2026-03-27T13:41:42Z
- **Completed:** 2026-03-27T13:46:42Z
- **Tasks:** 2
- **Files modified:** 5

## Accomplishments

- Added `conversationId?: string` to both `SessionInfo` (types package) and `SessionRecord` (API)
- Integrated `SessionStore` into `SessionManager` via optional constructor injection with private `upsertRecord()` helper
- `create()` generates UUID conversationId and passes `--session-id <uuid>` as first two spawn args
- `reopen()` passes `--resume <oldConvId> --session-id <newId>` to restore Claude CLI conversation context
- Added `flushAll()` and updated `killAll()` to flush-before-delete (Pitfall 5 guard)
- All 108 tests green including 10 new SessionManager-with-store tests

## Task Commits

Each task was committed atomically:

1. **Task 1: Add conversationId to SessionInfo in packages/types** - `07e7c33` (feat)
2. **Task 2: Integrate SessionStore into SessionManager** - `d510253` (feat)

**Plan metadata:** (docs commit follows)

## Files Created/Modified

- `packages/types/src/index.ts` - Added `conversationId?: string` to SessionInfo interface
- `apps/api/src/session-manager.ts` - Full store integration: conversationId, upsertRecord(), flushAll(), killAll() updated, reopen() with --resume
- `apps/api/src/__tests__/session-manager.test.ts` - New SessionManager-with-SessionStore describe block (10 tests)
- `apps/api/src/__tests__/helpers/pty-mock.ts` - Added getSpawnArgs(), simulateExit() on instance, spawnArgs capture in spawn mock
- `apps/api/src/__tests__/session-flags.test.ts` - Updated to expect --session-id prefix in spawn args

## Decisions Made

- SessionStore injected via optional constructor param — no store = no-op, so existing code that constructs `new SessionManager()` without a store continues to work without modification
- `getSpawnArgs()` exported as a function from pty-mock instead of live `let` binding — Vitest's module transformation can break ESM live bindings for primitive values
- `kill()` explicitly calls `store?.flushChunks()` even though `onExit` also fires (because mock's `kill()` triggers onExit) — keeps explicit kill path self-contained regardless of mock behavior

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Updated session-flags.test.ts to reflect new spawn args format**
- **Found during:** Task 2 (Integrate SessionStore into SessionManager)
- **Issue:** `session-flags.test.ts` contained 4 tests that checked spawn args exactly (`[]` or specific flags only). With `--session-id <uuid>` now prepended, all 4 tests failed.
- **Fix:** Updated assertions to use `arrayContaining` for flag presence checks, and exact-length checks for the "no flags" case to confirm only `--session-id <uuid>` is passed.
- **Files modified:** `apps/api/src/__tests__/session-flags.test.ts`
- **Verification:** All 108 tests pass after fix
- **Committed in:** `d510253` (Task 2 commit)

---

**Total deviations:** 1 auto-fixed (Rule 1 bug — test expectations outdated after behavior change)
**Impact on plan:** Necessary fix — existing tests verified the old behavior that the plan explicitly changes. Updated tests now accurately document the new spawn args contract.

## Issues Encountered

None beyond the auto-fixed test deviation above.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Plan 02 complete: SessionStore is wired into SessionManager, all state changes persist to SQLite
- Plan 03 (wave 3) can now implement server startup recovery: call `store.loadAll()` and replay sessions as closed records into the SessionManager Map
- No blockers. The `getSpawnArgs()` pattern in pty-mock is available for any future tests that need to inspect PTY spawn arguments.

## Self-Check: PASSED

All files verified present. All commits verified in git log.

---
*Phase: 07-session-persistence*
*Completed: 2026-03-27*
