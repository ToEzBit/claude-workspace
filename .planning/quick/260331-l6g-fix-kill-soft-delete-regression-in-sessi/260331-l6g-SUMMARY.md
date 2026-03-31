---
phase: quick
plan: 260331-l6g
subsystem: api
tags: [bug-fix, session-manager, soft-delete, kill]
one_liner: "Removed two hard-delete lines from kill() to restore soft-delete semantics per D-12"
key_decisions:
  - "kill() must never delete from the sessions Map or SQLite store — only signal PTY, set status, flush buffer"
key_files:
  modified:
    - apps/api/src/session-manager.ts
metrics:
  duration_minutes: 5
  tasks_completed: 1
  files_modified: 1
  completed_date: "2026-03-31"
---

# Quick Task 260331-l6g: Fix kill() Soft-Delete Regression in SessionManager

## Summary

Removed `this.store?.delete(record.id)` and `this.sessions.delete(id)` from the `kill()` method in `session-manager.ts`. These two lines were a regression that turned kill() into a hard-delete, breaking the D-12 design decision ("Soft-delete: keep in Map for history replay") and causing the existing test suite's soft-delete assertions to fail.

## Tasks Completed

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Remove hard-delete lines from kill() | f45f145 | apps/api/src/session-manager.ts |

## Changes Made

**apps/api/src/session-manager.ts** — Removed two lines from kill():

Before:
```typescript
kill(id: string): boolean {
  // ...
  this.setStatus(record, 'closed')
  this.store?.flushChunks(record.id, [...record.outputBuffer])
  this.store?.delete(record.id)    // BUG: hard-deletes from store
  this.sessions.delete(id)         // BUG: removes from memory Map
  return true
}
```

After:
```typescript
kill(id: string): boolean {
  // ...
  this.setStatus(record, 'closed')
  this.store?.flushChunks(record.id, [...record.outputBuffer])
  return true
}
```

The `remove()` method (purge path, `?purge=true`) is unchanged and remains the intentional hard-delete path.

## Test Results

All 40 session-manager tests passed:
- "keeps session in Map after kill (soft-delete)" - PASSED
- "list() still includes session after kill (soft-delete)" - PASSED
- "returns true for already-closed session (soft-delete: record still in Map)" - PASSED
- No regressions in remove() or other test suites

Note: One pre-existing failure in `push-service.test.ts` ("transition to 'idle' with previousStatus='working' does NOT call sendNotification (D-14)") was present before this change and is unrelated to session-manager kill() semantics.

## Deviations from Plan

None - plan executed exactly as written.

## Self-Check: PASSED

- [x] apps/api/src/session-manager.ts modified (hard-delete lines removed)
- [x] Commit f45f145 exists
- [x] All 40 session-manager tests pass
- [x] kill() no longer calls this.store?.delete() or this.sessions.delete()
- [x] remove() (hard-delete / purge path) is unchanged
