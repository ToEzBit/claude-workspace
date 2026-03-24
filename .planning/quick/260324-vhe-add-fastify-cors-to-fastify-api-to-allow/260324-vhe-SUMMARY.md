---
phase: quick
plan: 260324-vhe
subsystem: api
tags: [cors, fastify, cross-origin, http-headers]

requires:
  - phase: 01-foundation
    provides: Fastify backend with session routes and WebSocket support in apps/api/src/app.ts
provides:
  - "@fastify/cors registered in Fastify API allowing http://localhost:3000 origin"
  - "Browser fetch and WebSocket requests from Next.js frontend unblocked"
affects: [02-terminal-pane, 03-session-management]

tech-stack:
  added: ["@fastify/cors"]
  patterns: ["cors plugin registered first before websocket and route plugins in buildApp()"]

key-files:
  created: []
  modified:
    - apps/api/package.json
    - apps/api/src/app.ts
    - pnpm-lock.yaml

key-decisions:
  - "@fastify/cors registered before websocket and route plugins so CORS hooks apply to all routes including WebSocket upgrade requests"
  - "origin restricted to http://localhost:3000 — personal tool, no need for wildcard or multi-origin"

patterns-established:
  - "Plugin registration order in buildApp(): cors -> websocket -> routes"

requirements-completed: [QUICK-CORS]

duration: 5min
completed: 2026-03-24
---

# Quick Task 260324-vhe: CORS Summary

**@fastify/cors installed and registered in Fastify API with origin http://localhost:3000, unblocking browser fetch and WebSocket requests from the Next.js frontend**

## Performance

- **Duration:** ~5 min
- **Started:** 2026-03-24T15:30:00Z
- **Completed:** 2026-03-24T15:35:00Z
- **Tasks:** 1
- **Files modified:** 3

## Accomplishments
- Installed `@fastify/cors` in `apps/api`
- Registered cors plugin before `@fastify/websocket` and route plugins in `buildApp()` so CORS headers apply to all routes
- Configured allowed origin to `http://localhost:3000` with full HTTP methods (GET, POST, PUT, DELETE, PATCH, OPTIONS)

## Task Commits

1. **Task 1: Install @fastify/cors and register in app.ts** - `ea272be` (feat)

**Plan metadata:** (pending)

## Files Created/Modified
- `apps/api/package.json` - Added @fastify/cors dependency
- `apps/api/src/app.ts` - Import and register cors plugin before websocket/routes
- `pnpm-lock.yaml` - Updated lockfile

## Decisions Made
- Plugin registration order is cors -> websocket -> routes. This ensures CORS preflight responses are handled before any other plugin processes the request.
- Origin locked to `http://localhost:3000` — personal tool with known single origin; wildcard would weaken security unnecessarily.

## Deviations from Plan

None - plan executed exactly as written.

**Note:** Pre-existing TypeScript errors in `apps/api/src/__tests__/helpers/pty-mock.ts` (vitest mock type argument syntax) were confirmed to exist before this change and are out of scope. They do not affect production code compilation or runtime.

## Issues Encountered
TypeScript `tsc --noEmit` reports errors in `pty-mock.ts` — confirmed pre-existing (same errors appear without our changes via `git stash` test). Production code compiles correctly; test helper typing is a separate concern.

## User Setup Required
None - no external service configuration required. CORS is handled automatically by the plugin.

## Next Phase Readiness
- Fastify API now accepts cross-origin requests from `http://localhost:3000`
- Phase 02 terminal-pane frontend can make HTTP and WebSocket requests to the API without CORS errors
- No additional configuration needed

---
*Phase: quick*
*Completed: 2026-03-24*
