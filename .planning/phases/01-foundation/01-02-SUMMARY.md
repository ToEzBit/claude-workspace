---
phase: 01-foundation
plan: 02
subsystem: api
tags: [fastify, node-pty, websocket, typescript, session-management]

# Dependency graph
requires:
  - phase: 01-01
    provides: monorepo scaffold, packages/types SessionInfo/ServerMessage/ClientMessage types, apps/api package.json with all deps

provides:
  - SessionManager class (Map-based PTY registry with create/get/list/kill/killAll/toInfo)
  - REST API: POST /sessions, GET /sessions, DELETE /sessions/:id
  - WebSocket route: /sessions/:id/ws with JSON framing (PTY lifecycle decoupled from WS)
  - buildApp() Fastify factory with websocket plugin and sessions decorator
  - Server entry with close-with-grace graceful shutdown on SIGTERM

affects: [01-03-testing, 02-frontend, phase-3]

# Tech tracking
tech-stack:
  added: []  # All deps were installed in Plan 01; no new packages added
  patterns:
    - Fastify app factory pattern (buildApp() separates construction from listen())
    - SessionManager as Fastify decorator (app.sessions) — PTY registry owned at app level
    - WebSocket listeners attached synchronously to avoid PTY output race condition
    - PTY lifecycle fully decoupled from WebSocket lifecycle (dispose listener on WS close, never kill PTY)
    - SIGTERM with SIGKILL fallback in try/catch for cross-platform robustness
    - Fastify declaration merging via types/fastify.d.ts for app.sessions type safety

key-files:
  created:
    - apps/api/src/session-manager.ts
    - apps/api/src/types/fastify.d.ts
    - apps/api/src/routes/sessions.ts
    - apps/api/src/routes/sessions-ws.ts
    - apps/api/src/app.ts
  modified:
    - apps/api/src/index.ts

key-decisions:
  - "Grace period set to 3000ms — enough time for SIGTERM to propagate to claude child processes"
  - "Server bound to 127.0.0.1 only — personal tool, no network exposure"
  - "claude spawned with no extra flags — start simple, add flags empirically if PTY output is messy"
  - "PTY default size 80x24 — standard terminal size before first resize message from browser"

patterns-established:
  - "Pattern: buildApp() factory — Fastify app created without listen(); entry calls buildApp() then listen(). Tests use app.inject()"
  - "Pattern: SessionManager decorator — PTY instances live in Map on app.sessions, not in route closures"
  - "Pattern: WS close handler — only dataListener.dispose(), never pty.kill()"
  - "Pattern: Synchronous WS listener attachment — no await before socket.on() calls"

requirements-completed: [SESS-01, SESS-02]

# Metrics
duration: 5min
completed: 2026-03-24
---

# Phase 1 Plan 2: Backend API Summary

**Fastify backend with node-pty SessionManager, REST CRUD (/sessions), WebSocket streaming (/sessions/:id/ws with JSON framing), and close-with-grace SIGTERM shutdown**

## Performance

- **Duration:** ~5 min
- **Started:** 2026-03-24T05:07:56Z
- **Completed:** 2026-03-24T05:12:00Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments

- SessionManager class owns PTY lifecycle via Map<string, SessionRecord> — PTY instances never leak into route handlers
- REST endpoints POST/GET/DELETE /sessions with schema validation (Fastify JSON Schema), 201/404/204 status codes, and SESSION_NOT_FOUND error code
- WebSocket route at /sessions/:id/ws with synchronous listener attachment, JSON framing for input/resize/output, and PTY-WS lifecycle decoupling
- Graceful SIGTERM handler via close-with-grace: kills all PTY processes then closes HTTP server within 3s grace period

## Task Commits

Each task was committed atomically:

1. **Task 1: Implement SessionManager and Fastify type augmentation** - `643ad9c` (feat)
2. **Task 2: Implement REST routes, WebSocket route, app factory, and server entry** - `85580f7` (feat)

## Files Created/Modified

- `apps/api/src/session-manager.ts` - SessionManager class: Map registry, create/get/list/kill/killAll/toInfo methods
- `apps/api/src/types/fastify.d.ts` - Fastify declaration merging for app.sessions type safety
- `apps/api/src/routes/sessions.ts` - REST routes: POST /sessions (201), GET /sessions, DELETE /sessions/:id (204/404)
- `apps/api/src/routes/sessions-ws.ts` - WebSocket route: PTY output→browser JSON frames, browser input/resize→PTY, dispose-only on close
- `apps/api/src/app.ts` - buildApp() factory: Fastify instance with websocket plugin and sessions decorator
- `apps/api/src/index.ts` - Server entry: close-with-grace (3s), killAll on SIGTERM, listen on 127.0.0.1:3001

## Decisions Made

- Grace period 3000ms (vs the research example's 500ms) — claude child processes may need longer to clean up on SIGTERM
- Server bound to 127.0.0.1 only — personal tool, no inbound network access needed
- No CLI flags on PTY spawn — start with clean defaults and add empirically based on observed output
- PTY default 80x24 — standard pre-resize size; browser sends a resize message after WS connect

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None — tsup build succeeded first attempt for both tasks. node-pty native compilation was already validated in Plan 01.

## Known Stubs

None — all files are fully wired. No hardcoded empty values or placeholders that affect plan goal delivery.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Fastify server is runnable: `pnpm --filter @workspace/api start` (after build)
- All REST endpoints and WebSocket route are implemented and wired
- Ready for Plan 03: integration tests (vitest) covering SESS-01, SESS-02, and PTY-WS decoupling
- Backend is curl/wscat-testable: `POST /sessions`, `GET /sessions`, `DELETE /sessions/:id`, `wscat ws://127.0.0.1:3001/sessions/:id/ws`
- Blocker note: node-pty native compilation should be validated on this machine before Plan 03 runs real PTY tests

## Self-Check: PASSED

All 8 files verified present. Both task commits (643ad9c, 85580f7) verified in git log.

---
*Phase: 01-foundation*
*Completed: 2026-03-24*
