---
phase: 07-session-persistence
plan: "03"
subsystem: api
tags: [better-sqlite3, session-persistence, fastify, node-pty, shutdown, lazy-load]

requires:
  - phase: 07-session-persistence/07-01
    provides: SessionStore with openDb/getDb, SQLite schema, loadAll/loadChunks/flushChunks/prune methods
  - phase: 07-session-persistence/07-02
    provides: SessionManager.flushAll(), flushChunks on onExit/kill(), store-aware upsertRecord, reopen() with history

provides:
  - buildApp() constructs SessionStore from getDb() and passes to SessionManager
  - Startup prune + loadAll() populates closed session records into Map before routes register
  - SessionManager.loadRecord() method for startup-time Map population without DB writes
  - SessionManager.ensureOutputBuffer() for lazy SQLite load of closed session output
  - GET /sessions/:id/output calls ensureOutputBuffer() for lazy load of post-restart sessions
  - SIGTERM handler calls flushAll() before killAll() with D-03/D-13 documentation
  - Null PTY guard in sessions-ws.ts prevents crash when WS connects to post-restart closed session
  - In-memory DB mock pattern for all integration tests that use buildApp()

affects: [future-phases, session-persistence-requirements, PERSIST-02, PERSIST-03]

tech-stack:
  added: []
  patterns:
    - "buildApp() test isolation: vi.mock('../db.js') with openDb(':memory:') per call prevents cross-test session bleed"
    - "Lazy output buffer: GET /output calls ensureOutputBuffer() which reads SQLite only for closed+empty buffer"
    - "Startup population: loadRecord() is a pure Map.set() — no upsert to DB, no PTY spawn"
    - "Null PTY safety: sessions-ws.ts guards on !record.pty || status === closed before any pty.onData access"

key-files:
  created: []
  modified:
    - apps/api/src/app.ts
    - apps/api/src/session-manager.ts
    - apps/api/src/index.ts
    - apps/api/src/routes/sessions.ts
    - apps/api/src/routes/sessions-ws.ts
    - apps/api/src/__tests__/sessions.test.ts
    - apps/api/src/__tests__/hooks.test.ts
    - apps/api/src/__tests__/sessions-ws.test.ts
    - apps/api/src/__tests__/session-manager.test.ts

key-decisions:
  - "In-memory DB mock per buildApp() call: getDb() in tests returns fresh openDb(':memory:') each call — prevents sessions persisted in one test from loading into the next test's startup sequence"
  - "loadRecord() does not call store.upsert() — startup load is read-only; avoids redundant DB writes for data already in SQLite"
  - "ensureOutputBuffer() checks status === closed && outputBuffer.length === 0 before calling store.loadChunks — live sessions skip the DB read"
  - "Null PTY guard supplements (not replaces) closed-status guard in sessions-ws.ts — explicit !record.pty check as defense-in-depth"
  - "D-03 and D-13 documented as inline comments in index.ts — SIGKILL data loss and storage bounds are accepted limitations"

requirements-completed: [PERSIST-02, PERSIST-03]

duration: 5min
completed: "2026-03-27"
---

# Phase 07 Plan 03: Session Persistence Wire-Up Summary

**Persisted sessions load on startup as closed records with lazy SQLite output replay; SIGTERM gracefully flushes all active buffers before killing PTYs**

## Performance

- **Duration:** 5 min
- **Started:** 2026-03-27T13:48:28Z
- **Completed:** 2026-03-27T13:53:54Z
- **Tasks:** 2
- **Files modified:** 9

## Accomplishments

- buildApp() now constructs SessionStore + SessionManager(store) and populates closed session records from SQLite before routes register — post-restart sessions appear in the dashboard immediately
- GET /sessions/:id/output lazy-loads from SQLite for closed sessions with empty outputBuffer via ensureOutputBuffer()
- SIGTERM handler flushes all active session buffers to SQLite before killing PTYs (D-02/D-03/D-13 documented)
- Null PTY guard added to sessions-ws.ts prevents crash when WebSocket connects to post-restart closed session
- All 119 tests pass including 11 new unit/integration tests for loadRecord, ensureOutputBuffer, lazy-load, and reopen routes

## Task Commits

1. **Task 1: Update buildApp() to load persisted sessions at startup** - `0dc9181` (feat)
2. **Task 2: Add SIGTERM flush to index.ts and lazy output load to sessions route** - `6b01e7c` (feat)

**Plan metadata:** see final docs commit

## Files Created/Modified

- `apps/api/src/app.ts` - Added getDb()/SessionStore construction, prune()+loadAll() startup loop with loadRecord()
- `apps/api/src/session-manager.ts` - Added loadRecord() and ensureOutputBuffer() methods
- `apps/api/src/index.ts` - Added flushAll() call before killAll() with D-02/D-03/D-13 documentation
- `apps/api/src/routes/sessions.ts` - GET /output now calls ensureOutputBuffer() before sending buffer
- `apps/api/src/routes/sessions-ws.ts` - Null PTY guard: `record.status === 'closed' || !record.pty`
- `apps/api/src/__tests__/session-manager.test.ts` - Added loadRecord and ensureOutputBuffer unit tests
- `apps/api/src/__tests__/sessions.test.ts` - Added lazy-load and reopen integration tests + db mock
- `apps/api/src/__tests__/hooks.test.ts` - Added db mock (fresh in-memory DB per buildApp())
- `apps/api/src/__tests__/sessions-ws.test.ts` - Added db mock (fresh in-memory DB per buildApp())

## Decisions Made

- **In-memory DB mock per call**: `vi.mock('../db.js')` returns `openDb(':memory:')` on each `getDb()` call rather than a shared singleton — prevents sessions written to DB in test N from being loaded during test N+1's `buildApp()` startup sequence. This was a critical deviation fix (Rule 1).
- **loadRecord() is read-only**: Does not call `store.upsert()` — data is already in SQLite; redundant writes avoided.
- **ensureOutputBuffer() is a pull-once operation**: Only loads from SQLite when `status === 'closed' && outputBuffer.length === 0`. Live sessions and already-loaded closed sessions skip the DB read.
- **D-03/D-13 documented inline**: SIGKILL data-loss limitation and 300MB storage bound documented as comments in index.ts per plan requirement.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] In-memory DB mock needed per-call to prevent cross-test session bleed**
- **Found during:** Task 1 (running full test suite after app.ts changes)
- **Issue:** `buildApp()` now calls `getDb()` which opens a real SQLite file (path relative to process.cwd()). Tests running outside the apps/api directory fail with `Cannot open database because the directory does not exist`. Additionally, a shared in-memory DB would cause sessions from test N to appear in test N+1's startup load, breaking assertions like `expect(body).toHaveLength(2)`.
- **Fix:** Added `vi.mock('../db.js', async (importOriginal) => { const orig = await importOriginal(); return { ...orig, getDb: () => orig.openDb(':memory:') } })` to all 3 integration test files (sessions.test.ts, hooks.test.ts, sessions-ws.test.ts). Fresh in-memory DB per `getDb()` call ensures test isolation.
- **Files modified:** sessions.test.ts, hooks.test.ts, sessions-ws.test.ts
- **Verification:** All 119 tests pass with no cross-test contamination
- **Committed in:** 0dc9181 (Task 1 commit)

---

**Total deviations:** 1 auto-fixed (Rule 1 - bug)
**Impact on plan:** Required for test correctness. No scope creep. The fix is a test infrastructure concern, not a production code change.

## Issues Encountered

None beyond the auto-fixed test isolation issue above.

## Known Stubs

None — all persistence paths are fully wired. The `outputBuffer: []` for loaded sessions is intentional (lazy-loaded on first GET /output request, not a stub).

## Next Phase Readiness

Phase 07 session-persistence is now complete end-to-end:
- Plan 01: SQLite schema + SessionStore
- Plan 02: SessionManager persistence integration (flush, upsert, status)
- Plan 03: Startup load, shutdown flush, lazy output, null PTY guard

All PERSIST-01, PERSIST-02, PERSIST-03 requirements satisfied. Ready for phase transition and v1.1 milestone progress.

---
*Phase: 07-session-persistence*
*Completed: 2026-03-27*
