---
phase: 07-session-persistence
plan: "01"
subsystem: database
tags: [better-sqlite3, sqlite, wal, session-store, native-module]

# Dependency graph
requires: []
provides:
  - SQLite singleton (getDb/openDb) with WAL mode, foreign_keys, and schema auto-init
  - SessionStore class with upsert, flushChunks (10,000-cap transactional), loadAll, loadChunks, prune(100)
  - Unit test suite covering all SessionStore behaviors (10 tests)
affects: [07-02, 07-03]

# Tech tracking
tech-stack:
  added: [better-sqlite3@12.8.0, "@types/better-sqlite3@7.6.13"]
  patterns:
    - SQLite singleton via module-level _db variable with lazy init
    - SessionStore as constructor-injected class (accepts Database instance for testability)
    - openDb(':memory:') for test isolation — no file I/O in unit tests
    - db.transaction() for atomic chunk flush (DELETE + bulk INSERT)

key-files:
  created:
    - apps/api/src/db.ts
    - apps/api/src/session-store.ts
    - apps/api/src/__tests__/session-store.test.ts
  modified:
    - package.json
    - apps/api/package.json
    - apps/api/tsup.config.ts
    - pnpm-lock.yaml
    - .gitignore

key-decisions:
  - "better-sqlite3 externalized in tsup config — native .node binding must not be bundled"
  - "openDb() accepts path string to enable in-memory DB for unit tests without touching file system"
  - "flushChunks uses DELETE + re-INSERT transaction for idempotency (not INSERT OR REPLACE) — avoids seq numbering drift"
  - "SessionStore constructor pre-compiles all statements for performance (not inline prepare on each call)"
  - "prune() uses created_at DESC LIMIT 100 subquery — keeps most recent 100, deletes rest"

patterns-established:
  - "Database injection: tests call openDb(':memory:') and pass result to new SessionStore(db)"
  - "Chunk cap enforcement: slice from end (chunks.slice(chunks.length - CHUNK_CAP)) preserves most recent output"

requirements-completed: [PERSIST-01]

# Metrics
duration: 3min
completed: 2026-03-27
---

# Phase 07 Plan 01: SQLite Persistence Infrastructure Summary

**better-sqlite3 native module installed and wired as SQLite singleton with WAL mode; SessionStore data-access class provides idempotent upsert, transactional chunk flush with 10,000-cap, and prune-to-100 — all verified by 10 unit tests using in-memory DB**

## Performance

- **Duration:** 3 min
- **Started:** 2026-03-27T13:36:55Z
- **Completed:** 2026-03-27T13:39:33Z
- **Tasks:** 3
- **Files modified:** 7 (4 modified, 3 created)

## Accomplishments
- better-sqlite3@12.8.0 installed with native .node binding verified on Node 22; added to onlyBuiltDependencies and tsup externals
- db.ts exports openDb() (fresh DB at any path) and getDb() (singleton from DATA_DIR/sessions.db) with WAL, foreign_keys, and full schema
- SessionStore class with all data-access methods fully tested; 98 total API tests pass (88 existing + 10 new)

## Task Commits

Each task was committed atomically:

1. **Task 1: Install better-sqlite3 and update native module config** - `038878a` (chore)
2. **Task 2: Create db.ts SQLite singleton + schema init** - `a7e10db` (feat)
3. **Task 3: Create session-store.ts and session-store.test.ts** - `98197a0` (feat)

## Files Created/Modified
- `apps/api/src/db.ts` - SQLite singleton (getDb/openDb) with WAL, foreign_keys, and schema init for sessions + output_chunks tables
- `apps/api/src/session-store.ts` - SessionStore class: upsert, flushChunks (transactional, 10k cap), loadAll, loadChunks, prune
- `apps/api/src/__tests__/session-store.test.ts` - 10 unit tests using in-memory DB for all SessionStore behaviors
- `package.json` - Added better-sqlite3 to pnpm.onlyBuiltDependencies
- `apps/api/package.json` - Added better-sqlite3@12.8.0 dep and @types/better-sqlite3@7.6.13 devDep
- `apps/api/tsup.config.ts` - Added better-sqlite3 to externals array
- `.gitignore` - Added apps/api/sessions.db

## Decisions Made
- better-sqlite3 externalized in tsup config — native .node binding cannot be bundled by esbuild
- openDb() accepts path string to enable in-memory DB for unit tests without touching file system
- flushChunks uses DELETE + re-INSERT transaction for idempotency (not INSERT OR REPLACE) — avoids seq numbering drift on partial re-flushes
- SessionStore constructor pre-compiles all prepared statements (not inline per-call) for performance
- prune() uses created_at DESC LIMIT 100 subquery to keep 100 most recent, deletes rest

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

Minor: pnpm showed "Ignored build scripts: better-sqlite3" warning on initial `pnpm add` because better-sqlite3 was not yet in onlyBuiltDependencies. Fixed by updating package.json first, then running `pnpm add -D @types/better-sqlite3` which triggered the build script correctly. Native binding compiled and loaded successfully.

## User Setup Required

None - no external service configuration required. SQLite DB is created automatically on first getDb() call at apps/api/sessions.db.

## Next Phase Readiness
- SessionStore is a pure data layer with no coupling to SessionManager or routes
- Plans 02 and 03 (wave 2) can now import SessionStore and wire it into SessionManager and the shutdown/startup flow
- No blockers for wave 2

---
*Phase: 07-session-persistence*
*Completed: 2026-03-27*
