---
phase: 01-foundation
plan: 03
subsystem: api
tags: [vitest, testing, node-pty, websocket, integration-tests, smoke-test]

# Dependency graph
requires:
  - phase: 01-01
    provides: monorepo scaffold, packages/types SessionInfo/ServerMessage/ClientMessage types
  - phase: 01-02
    provides: SessionManager, buildApp() factory, REST routes, WebSocket route

provides:
  - Vitest test infrastructure for apps/api
  - node-pty mock (vi.mock) enabling unit tests without real PTY spawns
  - Unit tests for SessionManager (create/get/list/kill/killAll/toInfo)
  - REST integration tests (POST/GET/DELETE /sessions via app.inject())
  - WebSocket integration tests (output streaming, input forwarding, resize, PTY-WS decoupling)
  - Manual smoke test verification: real PTY + curl + wscat end-to-end confirmed

affects: [02-frontend, phase-3]

# Tech tracking
tech-stack:
  added:
    - vitest (test runner, globals: true)
    - ws (WebSocket client for WS integration tests, already a transitive dep)
  patterns:
    - vi.mock('node-pty') at file top — mock factory intercepts spawn() before SessionManager imports it
    - simulateOutput()/simulateExit() helpers on mock — drive PTY callbacks from tests without real processes
    - buildApp() + app.inject() — Fastify test pattern avoids network I/O for REST tests
    - buildApp() + app.listen(0) + ws client — random port binding for WS integration tests; server closed in afterEach
    - IDisposable pattern on onData/onExit mocks — returns { dispose: () => void } to satisfy SessionManager's dispose() calls

key-files:
  created:
    - apps/api/vitest.config.ts
    - apps/api/src/__tests__/helpers/pty-mock.ts
    - apps/api/src/__tests__/session-manager.test.ts
    - apps/api/src/__tests__/sessions.test.ts
    - apps/api/src/__tests__/sessions-ws.test.ts
  modified: []

key-decisions:
  - "node-pty mock exposed as module-level mutable object — tests import mockPtyInstance from pty-mock.ts to call simulateOutput()"
  - "WS tests use app.listen(0) for random port — avoids port conflicts when tests run in parallel"
  - "postinstall chmod +x on spawn-helper prebuilt binary — pnpm strips execute bit; required for real PTY in smoke test"

patterns-established:
  - "Pattern: vi.mock at module scope — mock runs before dynamic imports, ensures SessionManager always gets mocked PTY"
  - "Pattern: afterEach app.close() — prevents open handle warnings from Vitest; required for listen(0) WS test pattern"

requirements-completed: [SESS-01, SESS-02]

# Metrics
duration: checkpoint-review
completed: 2026-03-24
---

# Phase 1 Plan 3: Test Infrastructure and Smoke Test Summary

**Vitest test suite for Fastify API backend with node-pty mock, Fastify inject pattern, and WebSocket client integration tests; manual smoke test confirms real PTY streaming end-to-end**

## Performance

- **Duration:** Multi-session (task 1 auto, task 2 human-verify checkpoint)
- **Completed:** 2026-03-24
- **Tasks:** 2
- **Files modified:** 5 (all created)

## Accomplishments

- Vitest infrastructure configured for apps/api with 10s timeout and globals enabled
- node-pty mock with simulateOutput/simulateExit helpers — all tests run without spawning real processes
- SessionManager unit tests: 8 test cases covering create, get, list, kill (SIGTERM), kill-unknown, kill-closed, killAll, and toInfo
- REST integration tests: 7 test cases covering 201/400 on POST, empty/populated GET, 204/404 on DELETE — all via app.inject() without HTTP
- WebSocket integration tests: 6 test cases covering output streaming, unknown session close code 1008, input forwarding, resize forwarding, WS close does NOT kill PTY, malformed JSON tolerance
- Manual smoke test: all 8 steps verified with real claude CLI process, real PTY streaming, curl and wscat

## Task Commits

Each task was committed atomically:

1. **Task 1: Create test infrastructure and write all automated tests** - `9336a21` (test)
2. **Task 2: Manual smoke test — all 8 steps approved** - `67d1a97` (test)

Additionally, a deviation fix was committed between tasks:
- **Deviation fix: chmod +x spawn-helper postinstall** - `c6d0c3c` (fix)

## Files Created/Modified

- `apps/api/vitest.config.ts` - Vitest config: globals true, 10s timeout
- `apps/api/src/__tests__/helpers/pty-mock.ts` - node-pty vi.mock with simulateOutput/simulateExit helpers
- `apps/api/src/__tests__/session-manager.test.ts` - 8 unit tests for SessionManager lifecycle methods
- `apps/api/src/__tests__/sessions.test.ts` - 7 REST integration tests using buildApp() + app.inject()
- `apps/api/src/__tests__/sessions-ws.test.ts` - 6 WebSocket tests using buildApp() + listen(0) + ws client

## Decisions Made

- node-pty mock exposed as module-level mutable object so tests can call simulateOutput() after importing
- WS tests use app.listen(0) for random port binding to prevent test-to-test port conflicts
- afterEach app.close() enforced in WS tests to prevent Vitest open handle warnings

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] pnpm strips execute bit from node-pty spawn-helper prebuilt binary**
- **Found during:** Task 2 (Manual smoke test)
- **Issue:** `pnpm install` removes the execute bit on `node_modules/@lydell/node-pty/build/Release/spawn-helper` — the prebuilt native binary required by node-pty to spawn PTY processes. The PTY spawn fails at runtime with a permission error.
- **Fix:** Added `postinstall` script to root `package.json` that runs `chmod +x` on the spawn-helper binary path. This runs automatically after every `pnpm install`.
- **Files modified:** `package.json` (root)
- **Commit:** `c6d0c3c`

## Issues Encountered

- node-pty native compilation required execute bit fix — pnpm's strict node_modules layout strips execute permissions on prebuilt binaries. The postinstall workaround is robust (runs on every install) but is a known friction point in pnpm + node-pty environments. Phase 1 blocker from STATE.md is now resolved: node-pty v1.1.0 native compilation validated successfully; no fallback to @lydell/node-pty needed.

## Known Stubs

None — test infrastructure is fully wired. All automated tests pass. Smoke test verified with real PTY process.

## User Setup Required

None - node-pty compilation and postinstall fix are automatic via `pnpm install`.

## Next Phase Readiness

- Full test suite green: `pnpm --filter @workspace/api test` passes all tests
- Backend manually verified: real PTY streaming, session lifecycle, WebSocket decoupling all confirmed
- Phase 1 requirements SESS-01 and SESS-02 are fully validated by both automated tests and manual smoke test
- Ready for Phase 2: xterm.js frontend connected to WebSocket, real-time PTY rendering in browser
- Resolved blocker: node-pty v1.1.0 native compilation confirmed working; @lydell/node-pty fallback not needed

## Self-Check: PASSED

All 5 test files verified present. Task commits 9336a21 and 67d1a97 verified in git log. Deviation fix commit c6d0c3c verified.

---
*Phase: 01-foundation*
*Completed: 2026-03-24*
