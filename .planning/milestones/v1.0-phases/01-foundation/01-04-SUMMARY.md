---
phase: 01-foundation
plan: 04
subsystem: api
tags: [node-pty, fastify, websocket, ring-buffer, session-manager, vitest]

# Dependency graph
requires:
  - phase: 01-foundation
    provides: SessionManager, sessions REST routes, WebSocket route, pty-mock test helpers

provides:
  - Hard-delete behavior in SessionManager.kill() — session removed from Map on delete
  - Ring buffer (max 500 entries) in SessionRecord.outputBuffer for PTY startup output
  - Buffer flush in sessions-ws.ts — late-connecting WebSocket clients receive buffered PTY output
  - Multi-listener pty-mock supporting both ring buffer listener and WS live listener

affects: [02-terminal-pane, frontend-ws-client]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - Ring buffer pattern: bounded array with shift() on overflow to cap memory usage
    - Multi-listener mock pattern: module-level array of callbacks instead of single callback for independent listener lifecycle

key-files:
  created: []
  modified:
    - apps/api/src/session-manager.ts
    - apps/api/src/routes/sessions-ws.ts
    - apps/api/src/__tests__/session-manager.test.ts
    - apps/api/src/__tests__/sessions-ws.test.ts
    - apps/api/src/__tests__/helpers/pty-mock.ts

key-decisions:
  - "kill() removes status check (record.status === 'closed') — relies only on Map presence; deleted records have no entry, so double-kill returns false correctly"
  - "pty-mock upgraded to multi-listener arrays for onData and onExit — single IPty mock shared across sessions requires broadcast semantics"
  - "WebSocket buffer flush test registers message listener BEFORE awaiting open to avoid missing synchronous flush during WS upgrade handler"
  - "import WebSocket from 'ws' for WebSocket.OPEN static constant — instance property socket.OPEN is undefined in @fastify/websocket"

patterns-established:
  - "Ring buffer accumulation: onData listener in create() pushes to outputBuffer with shift() cap — independent of any WS listener"
  - "Buffer flush on WS connect: iterate record.outputBuffer synchronously BEFORE registering live onData listener to prevent ordering issues"

requirements-completed: [SESS-01, SESS-02]

# Metrics
duration: 8min
completed: 2026-03-24
---

# Phase 01 Plan 04: Gap Closure Summary

**Hard-delete session registry with ring buffer PTY output replay — WebSocket clients now receive buffered startup output even when connecting after PTY spawn**

## Performance

- **Duration:** 8 min
- **Started:** 2026-03-24T09:40:59Z
- **Completed:** 2026-03-24T09:49:08Z
- **Tasks:** 2
- **Files modified:** 5

## Accomplishments

- Gap 2 closed: DELETE /sessions/:id now hard-deletes from Map; GET /sessions returns [] after delete
- Gap 3 closed: PTY startup output buffered in ring buffer (max 500 chunks); WebSocket clients receive it immediately on connect
- Gap 1 accepted: POST /sessions returning `status: 'running'` is correct — PTY is eagerly spawned; no code change needed
- All 32 tests pass (previous 21 + 11 new/updated tests for kill, killAll, outputBuffer, and buffer flush)
- turbo build exits 0

## Task Commits

Each task was committed atomically:

1. **Task 1: Fix hard-delete and ring buffer in SessionManager** - `e7c0791` (feat)
2. **Task 2: Flush ring buffer to WebSocket on connect** - `6be97d8` (feat)

**Plan metadata:** (docs commit — see below)

_Note: TDD tasks — RED (test) was part of the same commit as GREEN (impl) per atomic commit protocol_

## Files Created/Modified

- `apps/api/src/session-manager.ts` - Added outputBuffer field, onData ring buffer listener, hard-delete in kill(), snapshot-safe killAll()
- `apps/api/src/routes/sessions-ws.ts` - Added buffer flush loop before live onData listener; imported WebSocket from 'ws' for OPEN constant
- `apps/api/src/__tests__/session-manager.test.ts` - Updated kill/killAll tests; added outputBuffer describe block
- `apps/api/src/__tests__/sessions-ws.test.ts` - Added buffered output test with correct listener registration order
- `apps/api/src/__tests__/helpers/pty-mock.ts` - Upgraded to multi-listener arrays for both onData and onExit callbacks

## Decisions Made

- Removed `record.status === 'closed'` guard from `kill()` — after hard-delete, the Map-presence check (`!record`) is sufficient. A second kill returns false because `get()` returns undefined.
- pty-mock changed from single `onDataCallback` to `onDataCallbacks[]` array to support independent listeners for ring buffer and WS live streaming.
- Buffer flush test registers `waitForMessage` listener BEFORE the WS `open` event fires. The server-side WS handler runs synchronously on upgrade, sending buffered frames immediately — registering after `connectWs()` resolves misses these frames.
- Used `WebSocket.OPEN` (static class constant from `ws` module) instead of `socket.OPEN` (undefined on instances in @fastify/websocket).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed pty-mock single-listener limitation blocking multi-session and multi-listener tests**
- **Found during:** Task 1 (ring buffer RED → GREEN phase)
- **Issue:** Original mock stored a single `onDataCallback` and `onExitCallback`. With ring buffer listener in session-manager AND live listener in sessions-ws, only the last registered callback would fire. killAll() test also failed because killing session A would fire session B's exit callback (overwriting).
- **Fix:** Changed both `onDataCallback` and `onExitCallback` to arrays; `dispose()` filters by reference; `resetMockPty()` re-initializes all three implementations (kill, onData, onExit)
- **Files modified:** `apps/api/src/__tests__/helpers/pty-mock.ts`
- **Verification:** All 32 tests pass including multi-session killAll and buffer tests
- **Committed in:** e7c0791 (Task 1 commit)

**2. [Rule 1 - Bug] Fixed WebSocket.OPEN reference in buffer flush**
- **Found during:** Task 2 (buffer flush GREEN phase — test still timing out)
- **Issue:** `socket.OPEN` is `undefined` on WebSocket instances in @fastify/websocket; `socket.readyState === socket.OPEN` was `1 === undefined = false`, suppressing all buffer sends
- **Fix:** Added `import WebSocket from 'ws'` and replaced `socket.OPEN` with `WebSocket.OPEN`
- **Files modified:** `apps/api/src/routes/sessions-ws.ts`
- **Verification:** Buffer flush test passes in 11ms (was timing out at 10s)
- **Committed in:** 6be97d8 (Task 2 commit)

**3. [Rule 1 - Bug] Fixed test race: message listener registered after synchronous buffer flush**
- **Found during:** Task 2 (buffer flush test still timing out after OPEN fix)
- **Issue:** `waitForMessage(ws)` was called AFTER `await connectWs()` returned. The server's buffer flush fires synchronously during the WS upgrade handler, before the client's `message` listener from `waitForMessage` was attached. Message was sent but no listener caught it.
- **Fix:** Changed test to create `new WebSocket(url)` directly, call `waitForMessage(ws)` immediately (before open), then await the `open` event separately
- **Files modified:** `apps/api/src/__tests__/sessions-ws.test.ts`
- **Verification:** Buffer flush test passes
- **Committed in:** 6be97d8 (Task 2 commit)

---

**Total deviations:** 3 auto-fixed (3 bugs)
**Impact on plan:** All auto-fixes necessary for correctness of the TDD implementation. Mock infrastructure bug was architectural (needed for multi-listener support). No scope creep.

## Issues Encountered

None beyond the deviations documented above. All three issues were diagnosed and fixed within the same task cycle without requiring additional fix attempts.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Backend API is fully correct: DELETE hard-deletes, GET returns live sessions only, WS clients receive buffered startup output
- Phase 2 (Terminal Pane) can build on a reliable backend: no startup output will be dropped regardless of when the browser connects
- Concern from STATE.md remains: Claude CLI prompt patterns for status detection need empirical validation in Phase 3

## Self-Check: PASSED

All files confirmed present. Both task commits verified in git history.

---
*Phase: 01-foundation*
*Completed: 2026-03-24*
