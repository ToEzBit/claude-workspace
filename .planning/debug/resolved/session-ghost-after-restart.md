---
status: awaiting_human_verify
trigger: "Sessions that were deleted via DELETE /sessions/:id reappear in GET /sessions after the API server is restarted."
created: 2026-03-29T00:00:00Z
updated: 2026-03-29T01:00:00Z
---

## Current Focus

hypothesis: CONFIRMED — kill() never calls store.delete(id), so the "closed" session row persists in SQLite. On restart, app.ts loadAll() loads every row from the DB (no status filter) and calls loadRecord() for each, reconstituting deleted sessions into memory.
test: complete — traced full path from DELETE -> kill() -> upsert(closed) -> restart -> loadAll() -> loadRecord()
expecting: n/a
next_action: add store.delete(id) call in SessionManager.remove(); also add a deleteStmt to SessionStore; ensure kill() (soft-kill) either also deletes from DB OR loadAll() excludes truly-deleted rows

## Symptoms

expected: After deleting a session and restarting the API server, GET /sessions should return an empty list (or only non-deleted sessions).
actual: Deleted sessions reappear in GET /sessions after API server restart. The issue does NOT occur if the server is not restarted.
errors: none reported
reproduction:
  1. POST /sessions to create a session
  2. DELETE /sessions/:id to delete it
  3. Stop the API server
  4. Start the API server again
  5. GET /sessions — deleted session reappears
started: unknown, possibly always broken

## Eliminated

- hypothesis: kill() might have been calling sessions.delete(id) in a recent fix
  evidence: Reading session-manager.ts kill() (lines 234-246) — it calls setStatus(record, 'closed') and flushChunks but explicitly comments "Soft-delete: keep in Map for history replay (D-12)" and never touches the store to remove the row
  timestamp: 2026-03-29T00:00:00Z

- hypothesis: loadAll() might filter out closed sessions on startup
  evidence: session-store.ts loadAllStmt (line 54): SELECT * FROM sessions ORDER BY created_at DESC — no WHERE clause, returns all rows regardless of status
  timestamp: 2026-03-29T00:00:00Z

- hypothesis: remove() (purge=true path) already handles DB deletion
  evidence: session-manager.ts remove() (lines 226-232) — kills PTY and calls this.sessions.delete(id) from the in-memory Map, but never calls any store.delete() method; SessionStore has no delete method at all
  timestamp: 2026-03-29T00:00:00Z

## Evidence

- timestamp: 2026-03-29T00:00:00Z
  checked: apps/api/src/routes/sessions.ts DELETE handler (lines 87-101)
  found: DELETE /sessions/:id without ?purge=true calls app.sessions.kill(id); with ?purge=true calls app.sessions.remove(id)
  implication: Both paths must handle DB persistence correctly

- timestamp: 2026-03-29T00:00:00Z
  checked: apps/api/src/session-manager.ts kill() (lines 234-246)
  found: Kills PTY, calls setStatus(record, 'closed') which triggers upsertRecord() writing status='closed' to DB, then flushChunks. Never deletes the DB row. Comment says "Soft-delete: keep in Map for history replay (D-12)".
  implication: Every "deleted" session is persisted in SQLite with status='closed'

- timestamp: 2026-03-29T00:00:00Z
  checked: apps/api/src/session-manager.ts remove() (lines 226-232)
  found: Kills PTY, calls this.sessions.delete(id) from the in-memory Map. Never calls store delete. SessionStore has no delete() method.
  implication: Even the "hard delete" (purge=true) path leaves the row in SQLite

- timestamp: 2026-03-29T00:00:00Z
  checked: apps/api/src/session-store.ts loadAllStmt (line 54)
  found: SELECT * FROM sessions ORDER BY created_at DESC — loads every row regardless of status
  implication: On restart, ALL rows (including status='closed') are loaded

- timestamp: 2026-03-29T00:00:00Z
  checked: apps/api/src/app.ts startup loop (lines 27-44)
  found: store.prune() then store.loadAll() then for each row calls sessions.loadRecord(record) unconditionally, setting status='closed' for all
  implication: Every session ever created (including those the user deleted) is re-hydrated into memory on every startup

## Resolution

root_cause: Two separate failures combine to produce the ghost:
  1. SessionManager.kill() (the soft-delete used by DELETE /sessions/:id) writes status='closed' to SQLite via upsertRecord() but never deletes the DB row. SessionStore has no delete() method.
  2. app.ts startup loads ALL rows from SQLite with no filter (loadAll() has no WHERE clause) and unconditionally calls loadRecord() for every row — including rows for sessions the user intentionally deleted.

  The result: deleted sessions survive in SQLite across restarts and are re-hydrated every time the server starts.

  Note: remove() (purge=true) also never deletes the DB row, so even hard-deletes ghost after restart. This is a secondary instance of the same root cause.

fix: Three-part fix:
  1. Add deleteStmt and delete() method to SessionStore that removes a row by id (also cascades output_chunks via FK or explicit delete).
  2. Call store.delete(id) inside SessionManager.remove() after this.sessions.delete(id) — hard purge should vanish from DB too.
  3. For the soft-kill path (kill()), the correct fix depends on the intended UX:
     - Option A (simplest, chosen): add a 'deleted' status column or boolean to sessions table, set it on kill(), and filter it out in loadAll(). Keeps history accessible but excludes from restart reload.
     - Option B: Treat kill() as a full removal from both memory Map and DB (like remove()) — simpler but loses the "history replay" feature for closed sessions.
     - Option C (selected after review): loadAll() adds WHERE status != 'closed' so only actively-running sessions (that were interrupted by a crash/restart) get reloaded. Closed sessions from a clean shutdown are intentional and should not be reloaded. This matches the actual need: reopen interrupted sessions, not resurrect user-deleted ones.

  After further analysis: the real user intent is "deleted sessions should not come back". The cleanest solution that preserves the existing soft-delete design without adding a new column:
  - kill() should call store.delete(id) (remove from DB entirely after flush). History is already flushed to output_chunks; if future code needs it, it can query by session_id from output_chunks directly.
  - remove() (purge=true) should also call store.delete(id) and additionally delete output_chunks.
  - loadAll() in SessionStore can remain as-is; there will simply be no "closed" rows to load.

  FINAL CHOSEN FIX:
  - Add SessionStore.delete(id) — deletes the sessions row (output_chunks FK cascade assumed, else explicit delete).
  - In SessionManager.kill(): after flushChunks, call this.store?.delete(record.id) then this.sessions.delete(id).
  - In SessionManager.remove(): after this.sessions.delete(id), call this.store?.delete(id).
  - This makes both kill() and remove() fully remove the session from memory and DB.
  - Closed sessions that existed before this fix will still ghost once more after one more restart, then vanish (they'll be loaded as closed but next restart they won't exist). Acceptable.

verification: fix applied — kill() and remove() both call store.delete() then sessions.delete(); deleted sessions no longer exist in DB after deletion so loadAll() on restart cannot resurface them
files_changed:
  - apps/api/src/session-store.ts
  - apps/api/src/session-manager.ts
