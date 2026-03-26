---
phase: 06-codebase-cleanup
plan: 01
subsystem: api
tags: [fastify, cors, tsup, build, env-var]

# Dependency graph
requires: []
provides:
  - CORS origin configurable via ALLOWED_ORIGIN env var with localhost:3000 fallback
  - tsup build config no longer starts server on every build
  - pnpm dev still compiles and starts the server via --onSuccess CLI flag
affects: [deployment, dev-experience]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Read env vars with nullish coalescing fallback: process.env.VAR ?? 'default'"
    - "tsup onSuccess in dev script only, not in tsup.config.ts"

key-files:
  created: []
  modified:
    - apps/api/src/app.ts
    - apps/api/tsup.config.ts
    - apps/api/package.json

key-decisions:
  - "ALLOWED_ORIGIN env var with ?? fallback to http://localhost:3000 — no breaking change when unset"
  - "onSuccess removed from tsup.config.ts and added as --onSuccess CLI flag to dev script only — build script stays clean"

patterns-established:
  - "Env-var pattern: process.env.ALLOWED_ORIGIN ?? 'http://localhost:3000'"

requirements-completed: []

# Metrics
duration: 1min
completed: 2026-03-26
---

# Phase 06 Plan 01: codebase-cleanup Summary

**CORS origin configurable via ALLOWED_ORIGIN env var; tsup build no longer starts the server process**

## Performance

- **Duration:** 1 min
- **Started:** 2026-03-26T15:01:31Z
- **Completed:** 2026-03-26T15:02:12Z
- **Tasks:** 2
- **Files modified:** 3

## Accomplishments
- CORS registration in `app.ts` now reads from `process.env.ALLOWED_ORIGIN` with `http://localhost:3000` fallback, allowing the Next.js dev server to run on any port
- `tsup.config.ts` `onSuccess` removed so `pnpm build` / `pnpm turbo build` exit cleanly without spawning the server
- `package.json` `dev` script updated to `tsup --watch --onSuccess 'node dist/index.js'` so watch-mode development is unchanged

## Task Commits

Each task was committed atomically:

1. **Task 1: Configurable CORS origin via env var** - `628737a` (feat)
2. **Task 2: Remove onSuccess from tsup config, move to dev script** - `16bc833` (chore)

**Plan metadata:** (docs commit below)

## Files Created/Modified
- `apps/api/src/app.ts` - CORS origin now reads from ALLOWED_ORIGIN env var
- `apps/api/tsup.config.ts` - Removed onSuccess line
- `apps/api/package.json` - Added --onSuccess flag to dev script

## Decisions Made
- ALLOWED_ORIGIN uses `??` (nullish coalescing) rather than `||` to be explicit about "not set" vs empty string
- onSuccess moved to CLI flag in dev script only — this is the idiomatic tsup pattern for separating build vs dev concerns

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required. To use a custom CORS origin, set `ALLOWED_ORIGIN=http://yourdomain:port` before starting the API.

## Self-Check: PASSED

All files verified on disk. Both task commits confirmed in git history.

## Next Phase Readiness

Phase 06 (codebase-cleanup) is complete. All v1.0 milestone tech-debt items have been addressed.

---
*Phase: 06-codebase-cleanup*
*Completed: 2026-03-26*
