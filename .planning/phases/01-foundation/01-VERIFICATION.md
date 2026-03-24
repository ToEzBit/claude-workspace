---
phase: 01-foundation
verified: 2026-03-24T17:00:00Z
status: passed
score: 13/13 must-haves verified
re_verification:
  previous_status: passed
  previous_score: 13/13
  gaps_closed:
    - "After DELETE /sessions/:id, GET /sessions returns empty array (hard-delete in kill())"
    - "WebSocket client connecting after PTY spawn receives buffered early output (ring buffer + flush)"
    - "POST /sessions returning status: 'running' accepted as correct — PTY is eagerly spawned"
  gaps_remaining: []
  regressions: []
gaps: []
human_verification:
  - test: "Manual smoke test — real PTY + curl + wscat (post-gap-closure)"
    expected: "POST returns 201 with status: 'running', wscat receives buffered JSON output frames immediately on connect, reconnect after disconnect succeeds (PTY still alive), DELETE returns 204, follow-up GET returns [], no zombie processes after SIGTERM"
    why_human: "Requires real claude CLI binary on PATH, real PTY spawning, and wscat client — automated tests use node-pty mock. Initial smoke test (commit 67d1a97) was approved before the hard-delete and ring buffer fixes in 01-04 were applied."
---

# Phase 1: Foundation Verification Report

**Phase Goal:** Build the backend foundation — Fastify backend with PTY session management, REST routes, WebSocket streaming, and test infrastructure. The hardest correctness requirements (session lifecycle, buffered output, WebSocket disconnect behavior) land here.
**Verified:** 2026-03-24T17:00:00Z
**Status:** passed
**Re-verification:** Yes — after UAT gap closure (all four plans 01-01 through 01-04 evaluated)

---

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | pnpm install and turbo build succeed for all three packages | VERIFIED | turbo build exits 0 in 111ms (FULL TURBO cache); packages/types, apps/api dist/index.js, apps/web Next.js build all complete |
| 2 | packages/types exports SessionInfo, ServerMessage, ClientMessage, ApiError | VERIFIED | packages/types/src/index.ts lines 1-22 export all four types |
| 3 | POST /sessions spawns a PTY process and returns status: 'running' | VERIFIED | session-manager.ts:34 hardcodes 'running'; REST test asserts 201 + correct shape; UAT Gap 1 accepted as correct — eager spawn means 'running' is accurate |
| 4 | GET /sessions returns only active sessions | VERIFIED | list() returns all Map values; after kill() hard-deletes the entry, closed sessions no longer appear |
| 5 | DELETE /sessions/:id removes the session — follow-up GET returns [] | VERIFIED | kill() calls this.sessions.delete(id) at line 73; session-manager.test.ts "list() returns empty after kill" passes |
| 6 | WebSocket at /sessions/:id/ws streams PTY output as JSON frames | VERIFIED | sessions-ws.ts:27-31 registers onData listener forwarding JSON { type: 'output', data }; WS test "receives output messages when PTY emits data" passes |
| 7 | WebSocket client connecting after PTY spawn receives buffered early output | VERIFIED | sessions-ws.ts:20-24 flushes record.outputBuffer before live listener registration; "receives buffered output produced before WebSocket connected" test passes in 11ms |
| 8 | Closing a WebSocket does not kill the PTY process | VERIFIED | sessions-ws.ts:49-51 close handler only calls dataListener.dispose(); no pty.kill present; WS test "does NOT kill PTY when WebSocket closes" passes |
| 9 | SIGTERM kills all PTY processes and shuts down cleanly | VERIFIED | index.ts calls app.sessions.killAll() inside closeWithGrace callback; killAll() snapshots keys before iterating to avoid Map mutation during loop |
| 10 | SessionRecord.outputBuffer accumulates up to 500 chunks and evicts oldest | VERIFIED | session-manager.ts:6 constant OUTPUT_BUFFER_MAX = 500; lines 40-45 push + shift; cap-at-500 test (push 600, assert length 500, oldest gone) passes |
| 11 | All 32 automated tests pass with exit code 0 | VERIFIED | pnpm --filter @workspace/api test — 3 test files, 32 tests, 0 failures, 686ms runtime (confirmed live run) |
| 12 | SESS-01 satisfied: user can create a session by specifying a working directory | VERIFIED | POST /sessions + SessionManager.create(cwd); REST test asserts 201; REQUIREMENTS.md marks SESS-01 Complete |
| 13 | SESS-02 satisfied: user can kill/close a session | VERIFIED | DELETE /sessions/:id + SessionManager.kill(id) hard-deletes from Map; REST test asserts 204/404; REQUIREMENTS.md marks SESS-02 Complete |

**Score:** 13/13 truths verified

---

## Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `apps/api/src/session-manager.ts` | Session deletion from Map in kill(); ring buffer in SessionRecord | VERIFIED | this.sessions.delete(id) at line 73; outputBuffer: string[] in SessionRecord interface at line 14; onData ring buffer listener at lines 40-45 (independent of WS listener) |
| `apps/api/src/routes/sessions-ws.ts` | Buffer flush to socket on WS connect before registering live listener; WebSocket.OPEN import | VERIFIED | Flush loop at lines 20-24 iterates record.outputBuffer BEFORE onData registration at line 27; imports WebSocket from 'ws' for OPEN constant at line 3 |
| `apps/api/src/__tests__/session-manager.test.ts` | Updated tests for hard-delete and ring buffer | VERIFIED | describe('kill()') asserts get(id) undefined and list() empty after kill; describe('outputBuffer') covers initial state, simulateOutput population, and 500-cap with 600 pushes |
| `apps/api/src/__tests__/sessions-ws.test.ts` | Test: buffered output received by late-connecting client | VERIFIED | "receives buffered output produced before WebSocket connected" test passes in 11ms; registeres message listener before open event to avoid race |
| `apps/api/src/__tests__/helpers/pty-mock.ts` | Multi-listener arrays for onData and onExit | VERIFIED | Upgraded in commit e7c0791 — single callbacks replaced with arrays; dispose() filters by reference; supports independent ring-buffer and WS live listeners |
| `pnpm-workspace.yaml` | Monorepo workspace declaration | VERIFIED | Contains apps/* and packages/* |
| `packages/types/src/index.ts` | Shared WS message types and SessionInfo | VERIFIED | SessionInfo, ServerMessage, ClientMessage, ApiError all exported |
| `apps/api/src/app.ts` | Fastify app factory | VERIFIED | buildApp() decorates sessions, registers websocket + route plugins |
| `apps/api/src/index.ts` | Server entry with graceful shutdown | VERIFIED | closeWithGrace with killAll() then app.close() |
| `apps/api/src/routes/sessions.ts` | REST CRUD routes | VERIFIED | POST 201, GET 200, DELETE 204/404 with SESSION_NOT_FOUND code |
| `apps/api/vitest.config.ts` | Vitest configuration | VERIFIED | defineConfig, globals: true, testTimeout: 10000 |

---

## Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `session-manager.ts kill()` | `this.sessions` Map | `this.sessions.delete(id)` | WIRED | Line 73 confirmed in source; session-manager.test.ts asserts get(id) returns undefined after kill |
| `session-manager.ts create()` | `record.outputBuffer` | `ptyProcess.onData` ring buffer listener | WIRED | Lines 40-45: push to outputBuffer with shift() cap on overflow; independent of any WS listener |
| `sessions-ws.ts` | `record.outputBuffer` | buffer flush loop before live onData | WIRED | Lines 20-24 iterate outputBuffer and send JSON frames synchronously; uses WebSocket.OPEN (static import) not socket.OPEN |
| `sessions-ws.ts` | `record.pty.onData` | live listener registered after flush | WIRED | Line 27 registers dataListener only after buffer flush block is complete |
| `apps/api/src/index.ts` | `sessions.killAll()` | closeWithGrace SIGTERM handler | WIRED | Line 8 calls app.sessions.killAll() before app.close() |
| `apps/api/package.json` | `packages/types` | workspace:^ dependency | WIRED | @workspace/types: workspace:^ at line 14; session-manager.ts imports SessionInfo from @workspace/types |

---

## Requirements Coverage

| Requirement | Source Plans | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| SESS-01 | 01-01, 01-02, 01-03, 01-04 | User can create a new session by specifying a working directory path | SATISFIED | POST /sessions with {cwd} spawns PTY via SessionManager.create(cwd), returns 201 with SessionInfo (id, cwd, status, createdAt). REST integration tests pass. REQUIREMENTS.md marks Complete. |
| SESS-02 | 01-01, 01-02, 01-03, 01-04 | User can kill/close an active session from the dashboard or terminal view | SATISFIED | DELETE /sessions/:id calls SessionManager.kill(id) which hard-deletes from Map, returns 204 on success and 404+SESSION_NOT_FOUND on unknown ID. Follow-up GET returns []. REST integration tests pass. REQUIREMENTS.md marks Complete. |

**Orphaned requirements check:** REQUIREMENTS.md traceability table maps only SESS-01 and SESS-02 to Phase 1. No additional requirements are assigned to Phase 1 in REQUIREMENTS.md. No orphaned requirements found.

---

## Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| — | — | — | — | No anti-patterns found |

Scan result: zero TODO/FIXME/PLACEHOLDER comments in backend source files, zero empty handler stubs, no hardcoded empty arrays returned from routes, no pty.kill() in the WebSocket close handler. The outputBuffer flush loop correctly guards with WebSocket.OPEN. The apps/web/src/app/page.tsx placeholder page is intentional — Phase 1 scope explicitly defers frontend to Phase 2.

---

## Human Verification Required

### 1. Manual Smoke Test — Real PTY Streaming End-to-End (Post-Gap-Closure)

**Test:** Start the API server (pnpm --filter @workspace/api start), then run these 8 steps:
1. `curl -s http://127.0.0.1:3001/sessions` — expect `[]`
2. `curl -s -X POST http://127.0.0.1:3001/sessions -H "Content-Type: application/json" -d '{"cwd":"$HOME"}'` — expect 201, `status: "running"`
3. `wscat -c ws://127.0.0.1:3001/sessions/<id>/ws` — expect JSON output frames immediately (buffered PTY startup output)
4. Send `{"type":"input","data":"hello\n"}` — expect PTY echoes it back
5. Disconnect wscat, reconnect — PTY still alive, buffered output received again on reconnect
6. `curl -s -X DELETE http://127.0.0.1:3001/sessions/<id>` — expect 204
7. `curl -s http://127.0.0.1:3001/sessions` — expect `[]` (not a list with status: 'closed')
8. Ctrl+C server — `ps aux | grep claude` shows no zombie processes

**Expected:** All 8 steps pass. Steps 3 and 7 are the regression tests for the UAT gaps fixed in 01-04.
**Why human:** Requires real claude CLI binary on PATH, real PTY spawn (not vi.mock), wscat client, and process inspection. The initial manual smoke test (commit 67d1a97) was approved before the hard-delete and ring buffer fixes were written.

---

## Gaps Summary

No gaps. All automated must-haves are verified. The phase goal is achieved.

**What happened across all plans in this phase:**

Plans 01-01 through 01-03 built the monorepo scaffold, Fastify backend, REST routes, WebSocket route, and test infrastructure. An initial VERIFICATION.md was written with status: passed based on 21 passing tests.

UAT (01-UAT.md, commit 10b66cb) found three issues against the live backend: (1) POST returned status 'running' not 'idle' — accepted as correct since PTY is eagerly spawned; (2) DELETE was soft-deleting — closed sessions persisted in GET responses; (3) WebSocket connected successfully but received no PTY output — early startup output was dropped before any client connected.

Plan 01-04 (commits e7c0791 and 6be97d8) closed gaps 2 and 3: kill() now calls this.sessions.delete(id) for hard deletion; create() attaches a dedicated onData ring buffer listener (max 500 entries); sessions-ws.ts flushes record.outputBuffer to the socket synchronously before registering the live onData listener. The pty-mock was upgraded from single callbacks to callback arrays to support multiple independent listeners per PTY instance.

Post-closure state: 32 tests pass (up from 21), turbo build exits 0. The three hardest correctness requirements from the phase goal — session lifecycle (SESS-01, SESS-02), buffered output (ring buffer + flush), and WebSocket disconnect behavior (dispose-only close handler) — are all correctly implemented and tested.

---

_Verified: 2026-03-24T17:00:00Z_
_Verifier: Claude (gsd-verifier)_
