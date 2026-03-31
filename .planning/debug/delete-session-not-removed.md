---
status: diagnosed
trigger: "Investigate why DELETE /sessions/:id does not remove the session from the list."
created: 2026-03-24T00:00:00Z
updated: 2026-03-24T00:00:00Z
---

## Current Focus

hypothesis: CONFIRMED — kill() sets status to closed but never calls sessions.delete(id); list() returns all map values including closed sessions; GET /sessions does not filter
test: read complete — both defects found
expecting: n/a
next_action: return diagnosis

## Symptoms

expected: After DELETE /sessions/:id, GET /sessions returns []
actual: GET /sessions returns session with status "closed"
errors: none — HTTP 204 returned correctly
reproduction: POST /sessions to create, DELETE /sessions/:id, GET /sessions
started: unknown

## Eliminated

## Evidence

- timestamp: 2026-03-24T00:00:00Z
  checked: apps/api/src/session-manager.ts SessionManager.kill() lines 51-61
  found: kill() sets record.status = 'closed' (line 59) but never calls this.sessions.delete(id) — the record remains in the Map indefinitely
  implication: The session is never removed from storage; it stays in the map with status "closed"

- timestamp: 2026-03-24T00:00:00Z
  checked: apps/api/src/session-manager.ts SessionManager.list() lines 47-49
  found: list() returns Array.from(this.sessions.values()) — no filter on status; returns every record regardless of whether it is running or closed
  implication: Any GET /sessions call will include closed sessions

- timestamp: 2026-03-24T00:00:00Z
  checked: apps/api/src/routes/sessions.ts GET /sessions handler lines 33-36
  found: handler calls app.sessions.list().map(...) with no additional filtering — relies entirely on what list() returns
  implication: GET /sessions exposes whatever list() exposes, including closed sessions

- timestamp: 2026-03-24T00:00:00Z
  checked: apps/api/src/routes/sessions.ts DELETE handler lines 39-49
  found: DELETE calls app.sessions.kill(id), which is correct, but kill() itself does not remove from map
  implication: HTTP 204 is returned correctly, but the underlying data structure is not cleaned up

## Resolution

root_cause: SessionManager.kill() (session-manager.ts line 51-61) kills the PTY process and marks record.status = 'closed' but never calls this.sessions.delete(id). The Map entry is never removed. list() returns all Map values with no status filter, so GET /sessions always surfaces closed sessions.
fix: (not applied — diagnosis only) kill() must call this.sessions.delete(id) after killing the process, OR list() must filter to status === 'running'. The cleaner fix is deletion in kill() so the Map is the source of truth for active sessions.
verification:
files_changed: []
