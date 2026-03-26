---
status: diagnosed
phase: 01-foundation
source: [01-01-SUMMARY.md, 01-02-SUMMARY.md, 01-03-SUMMARY.md]
started: 2026-03-24T00:00:00Z
updated: 2026-03-24T09:25:00Z
---

## Current Test

[testing complete]

## Tests

### 1. Cold Start Smoke Test
expected: Kill any running API server. Start the backend from scratch (`pnpm --filter @workspace/api dev` or after `turbo build`, `pnpm --filter @workspace/api start`). Server should boot without errors and log "Server listening at http://127.0.0.1:3001". Then `curl -s http://127.0.0.1:3001/sessions` should return `[]` with no errors.
result: pass

### 2. turbo build passes
expected: Run `turbo build` from the monorepo root. All 3 packages (packages/types, apps/api, apps/web) should build successfully with exit code 0.
result: pass

### 3. Create a session (POST /sessions)
expected: With the backend running, run `curl -s -X POST http://127.0.0.1:3001/sessions -H "Content-Type: application/json" -d '{"cwd":"'"$HOME"'"}'`. Should return a JSON object with an `id`, `status: "idle"`, and the `cwd` you passed in — HTTP 201.
result: issue
reported: "Response has status: 'running' instead of 'idle'. Actual response: {\"id\":\"...\",\"cwd\":\"/Users/toezbit\",\"status\":\"running\",\"createdAt\":\"...\"}"
severity: minor

### 4. List sessions (GET /sessions)
expected: After creating a session, run `curl -s http://127.0.0.1:3001/sessions`. Should return a JSON array containing the session you just created, with its `id` and `status`.
result: pass

### 5. Delete a session (DELETE /sessions/:id)
expected: Copy the session `id` from the create response and run `curl -s -X DELETE http://127.0.0.1:3001/sessions/<id>`. Should return HTTP 204 with no body. A follow-up GET should return an empty array.
result: issue
reported: "DELETE returns HTTP 204 correctly, but follow-up GET still returns the session with status: 'closed' instead of empty array []. Sessions are soft-deleted (kept in list) rather than removed."
severity: major

### 6. WebSocket PTY streaming
expected: Create a new session (POST /sessions), then connect with wscat: `wscat -c ws://127.0.0.1:3001/sessions/<id>/ws`. Within a few seconds, you should see PTY output from the claude CLI process streaming in (JSON frames with `type: "output"` and `data` containing terminal text). Typing something like `{"type":"input","data":"hello\n"}` should send it to the PTY and you should see it echoed back.
result: issue
reported: "WebSocket connects successfully but no PTY output is ever received. Sending input JSON frames also produces no response. The PTY process appears to be spawned (session status shows 'running') but output is not being forwarded to WebSocket clients."
severity: blocker

### 7. Test suite green
expected: Run `pnpm --filter @workspace/api test` from the monorepo root. All 21 tests (8 SessionManager unit + 7 REST integration + 6 WebSocket integration) should pass with exit code 0.
result: pass

## Summary

total: 7
passed: 4
issues: 3
pending: 0
skipped: 0
blocked: 0

## Gaps

- truth: "POST /sessions returns status: 'idle'"
  status: failed
  reason: "User reported: Response has status: 'running' instead of 'idle'"
  severity: minor
  test: 3
  root_cause: "Design mismatch — PTY is spawned eagerly on create(), so initial status is always 'running'. The type system has no 'idle' variant (packages/types/src/index.ts:5). Either accept eager spawning and drop 'idle' from spec, or implement lazy spawning."
  artifacts:
    - path: "apps/api/src/session-manager.ts"
      issue: "pty.spawn() called at line 19, status hardcoded to 'running' at line 31"
    - path: "packages/types/src/index.ts"
      issue: "SessionInfo.status union has no 'idle' variant at line 5"
  missing:
    - "Decision: accept 'running' as correct initial status, OR add lazy spawn with 'idle' state"
  debug_session: ".planning/debug/post-sessions-status-running.md"

- truth: "After DELETE /sessions/:id, GET /sessions returns empty array"
  status: failed
  reason: "User reported: DELETE returns HTTP 204 correctly, but follow-up GET still returns the session with status: 'closed' instead of empty array"
  severity: major
  test: 5
  root_cause: "kill() in session-manager.ts marks the session as closed but never calls this.sessions.delete(id). The Map entry persists forever. list() returns all values with no filter."
  artifacts:
    - path: "apps/api/src/session-manager.ts"
      issue: "kill() at lines 51-61 sets status: 'closed' but missing this.sessions.delete(id)"
    - path: "apps/api/src/session-manager.ts"
      issue: "list() at lines 47-49 returns all Map values with no closed-session filter"
  missing:
    - "Add this.sessions.delete(id) inside kill() after PTY is terminated"
  debug_session: ".planning/debug/delete-session-not-removed.md"

- truth: "WebSocket PTY streams output frames to connected clients"
  status: failed
  reason: "User reported: WebSocket connects successfully but no PTY output is ever received. Sending input JSON frames also produces no response."
  severity: blocker
  test: 6
  root_cause: "PTY is spawned immediately on POST /sessions. node-pty's onData is a live emitter with no buffering. By the time a WebSocket client connects, all early PTY output (startup banner, initial prompt) is already lost. The onData listener in sessions-ws.ts:19 is attached too late."
  artifacts:
    - path: "apps/api/src/session-manager.ts"
      issue: "PTY spawned eagerly at line 19 — output fires before any WS listener exists"
    - path: "apps/api/src/routes/sessions-ws.ts"
      issue: "onData listener at line 19 registered only on WS connect, missing all prior output"
  missing:
    - "Add ring buffer in SessionRecord to accumulate PTY output from spawn time"
    - "On WS connect, flush buffer to client before switching to live events"
    - "OR implement lazy spawn: defer pty.spawn() until first WS connect"
  debug_session: ".planning/debug/ws-no-output.md"
