---
phase: 03-dashboard-status
plan: 01
subsystem: api
tags: [fastify, typescript, node-pty, websocket, session-management]

requires:
  - phase: 02-terminal-pane
    provides: SessionManager, session routes, WS routes, node-pty mock helpers

provides:
  - SessionStatus type (idle | working | waiting for input | closed)
  - Extended SessionInfo with name and lastActiveAt
  - Extended ServerMessage with status push variant
  - SessionManager 4-state status machine with debounce heuristic
  - Session naming (default = last cwd segment, PATCH rename endpoint)
  - Soft-delete: kill() keeps record in Map with status=closed
  - 2000-chunk ring buffer (was 500)
  - statusListeners pub/sub for status change callbacks
  - setStatus() and updateName() public methods
  - POST /hooks/user-prompt, /hooks/stop, /hooks/permission routes
  - GET /sessions/:id/output for history replay ring buffer
  - PATCH /sessions/:id/name for inline rename
  - WebSocket initial status push on connect + status change push

affects:
  - 03-02 (frontend session list uses SessionStatus, name, lastActiveAt)
  - 03-03 (HistoryTerminal calls GET /sessions/:id/output)
  - 03-04 (status badge consumes status from WS and REST)
  - Any frontend plan using SessionInfo shape

tech-stack:
  added: []
  patterns:
    - "Debounce status machine: onData => working, 1500ms silence => idle"
    - "HTTP hook routes for Claude Code lifecycle events (UserPromptSubmit, Stop, PermissionRequest)"
    - "Soft-delete pattern: kill() closes status but keeps record in Map"
    - "statusListeners: Set<fn> on SessionRecord for WS status push"
    - "cwd.split('/').filter(Boolean).pop() for default session name"

key-files:
  created:
    - apps/api/src/routes/hooks.ts
    - apps/api/src/__tests__/session-manager-phase3.test.ts
    - apps/api/src/__tests__/hooks.test.ts
  modified:
    - packages/types/src/index.ts
    - apps/api/src/session-manager.ts
    - apps/api/src/routes/sessions.ts
    - apps/api/src/routes/sessions-ws.ts
    - apps/api/src/app.ts
    - apps/api/src/__tests__/sessions.test.ts
    - apps/api/src/__tests__/sessions-ws.test.ts
    - apps/api/src/__tests__/session-manager.test.ts

key-decisions:
  - "Debounce heuristic chosen over PTY output logger (D-08 superseded): hooks provide authoritative status, debounce handles working/idle transition without regex"
  - "Soft-delete on kill(): record stays in Map with status=closed for history replay via GET /sessions/:id/output"
  - "statusListeners as Set on SessionRecord (not global pub/sub): simpler lifetime management, listeners cleaned up on WS close"
  - "Initial status message sent on WS connect: client always has correct state without polling GET /sessions/:id"
  - "waitForMessageOfType() helper in WS tests: status messages interleave with output messages after Phase 3"

patterns-established:
  - "setStatus() centralizes all status transitions and listener notification — never set record.status directly"
  - "cwd matching for hook routes: filter non-closed sessions, sort by lastActiveAt descending, take first"
  - "WS handler: flush buffer -> send status -> attach listeners (all synchronous, no await)"

requirements-completed: [SESS-03, TERM-04, STAT-01, DASH-01, DASH-02, DASH-03]

duration: 6min
completed: 2026-03-25
---

# Phase 3 Plan 01: Backend Session Status and Hook Routes Summary

**4-state session status machine (idle/working/waiting/closed) with HTTP hook routes for Claude Code lifecycle events, session naming, soft-delete, and WebSocket status push**

## Performance

- **Duration:** ~6 min
- **Started:** 2026-03-25T04:52:07Z
- **Completed:** 2026-03-25T04:58:25Z
- **Tasks:** 3 (plus Task 0 checkpoint resolved by user)
- **Files modified:** 10

## Accomplishments
- Extended `packages/types` with `SessionStatus` union type and extended `SessionInfo`/`ServerMessage`
- Rewrote `SessionManager` with 4-state status machine: PTY data → working, 1500ms silence → idle, hooks → authoritative transitions, PTY exit → closed
- Created `routes/hooks.ts` with POST `/hooks/user-prompt`, `/hooks/stop`, `/hooks/permission` for Claude Code lifecycle events
- Added GET `/sessions/:id/output` (ring buffer replay), PATCH `/sessions/:id/name` (inline rename), soft-delete semantics to DELETE
- WebSocket route now pushes `{ type: 'status' }` messages on every status transition plus initial status on connect
- All 76 tests pass across 5 test files

## Task Commits

Each task was committed atomically:

1. **Task 1: Extend shared types and create Wave 0 test scaffolds** - `96b2835` (feat)
2. **Task 2: Extend SessionManager** - `d81f53b` (feat)
3. **Task 3: Extend REST routes, add hooks routes, add WS status push** - `3b9f7b5` (feat)

## Files Created/Modified
- `packages/types/src/index.ts` - SessionStatus type, extended SessionInfo (name, lastActiveAt), extended ServerMessage (status variant)
- `apps/api/src/session-manager.ts` - 4-state status machine, naming, soft-delete, 2000-buffer, statusListeners, setStatus(), updateName()
- `apps/api/src/routes/hooks.ts` - NEW: POST /hooks/user-prompt, /stop, /permission
- `apps/api/src/routes/sessions.ts` - name support in POST, PATCH rename, GET /output endpoint
- `apps/api/src/routes/sessions-ws.ts` - Initial status push, statusListener subscription/cleanup, allow closed session connections
- `apps/api/src/app.ts` - Register hookRoutes
- `apps/api/src/__tests__/session-manager-phase3.test.ts` - NEW: Phase 3 unit tests for status machine, naming, soft-delete, listeners
- `apps/api/src/__tests__/hooks.test.ts` - NEW: Integration tests for hook routes
- `apps/api/src/__tests__/sessions.test.ts` - Updated for idle status, name fields, new PATCH/output endpoints
- `apps/api/src/__tests__/sessions-ws.test.ts` - Updated: waitForMessageOfType() helper, tests handle status messages
- `apps/api/src/__tests__/session-manager.test.ts` - Updated: idle status, soft-delete assertions, 2000-buffer cap

## Decisions Made
- Debounce heuristic supersedes D-08 PTY output logger: hooks are authoritative, debounce handles working/idle without regex parsing
- `setStatus()` is the single entry point for all status changes — internal onData/onExit handlers call it, hooks call it, no direct `record.status = x` mutations
- `statusListeners: Set<fn>` on each `SessionRecord` (not global) ensures listener lifetime is tied to the WebSocket connection
- `waitForMessageOfType()` helper added to WS tests because status messages now interleave with output messages

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Updated session-manager.test.ts for behavioral changes**
- **Found during:** Task 2 (Extend SessionManager)
- **Issue:** Existing tests asserted `status: 'running'` and that `get(id)` returns `undefined` after kill — both behaviors changed
- **Fix:** Updated 5 assertions to match new idle status, soft-delete behavior, and 2000-buffer cap
- **Files modified:** `apps/api/src/__tests__/session-manager.test.ts`
- **Verification:** All session-manager tests pass
- **Committed in:** `d81f53b` (Task 2 commit)

**2. [Rule 1 - Bug] Updated sessions.test.ts status assertions and WS tests for status messages**
- **Found during:** Task 3 (Extend routes)
- **Issue:** sessions.test.ts asserted `status: 'running'`; sessions-ws.test.ts `waitForMessage` caught status messages before output messages
- **Fix:** Updated status assertions to `'idle'`; added `waitForMessageOfType()` helper and used it in output-receiving tests
- **Files modified:** `apps/api/src/__tests__/sessions.test.ts`, `apps/api/src/__tests__/sessions-ws.test.ts`
- **Verification:** All 76 tests pass
- **Committed in:** `3b9f7b5` (Task 3 commit)

---

**Total deviations:** 2 auto-fixed (both Rule 1 - existing tests needed updating for changed behavior)
**Impact on plan:** Necessary for test suite to reflect new semantics. No scope creep.

## Issues Encountered
- `/tmp/myproject` doesn't exist on test host — changed default-name test to use `/var/tmp` (existing directory)
- `packages/types/src/index.ts` was already extended in a prior Phase 03 auto-fix (Rule 3), so Task 1 only needed to create the test scaffolds

## Known Stubs
None — all plan goals achieved, no placeholder data or wired-but-empty fields.

## Next Phase Readiness
- All backend APIs ready for Plans 02-04 frontend consumption
- `GET /sessions` returns `name`, `status`, `lastActiveAt` — Plan 02 session list can render
- `GET /sessions/:id/output` available — Plan 03/04 HistoryTerminal can replay
- `PATCH /sessions/:id/name` available — Plan 02 inline rename can call
- Hook routes at `/hooks/*` ready for Claude Code `.claude/settings.json` configuration
- WebSocket pushes `{ type: 'status' }` — Plan 04 status badge can subscribe

## Self-Check: PASSED

- hooks.ts: FOUND
- session-manager-phase3.test.ts: FOUND
- hooks.test.ts: FOUND
- SUMMARY.md: FOUND
- Commit 96b2835: FOUND
- Commit d81f53b: FOUND
- Commit 3b9f7b5: FOUND

---
*Phase: 03-dashboard-status*
*Completed: 2026-03-25*
