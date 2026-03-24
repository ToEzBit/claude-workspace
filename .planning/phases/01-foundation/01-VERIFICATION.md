---
phase: 01-foundation
verified: 2026-03-24T05:53:00Z
status: passed
score: 13/13 must-haves verified
re_verification: false
gaps: []
human_verification:
  - test: "Manual smoke test — real PTY + curl + wscat"
    expected: "All 8 steps pass: POST returns 201, wscat receives JSON output, reconnect after disconnect succeeds, DELETE returns 204, no zombie processes after SIGTERM"
    why_human: "Requires real claude CLI binary on PATH, real PTY spawning, and wscat client — automated tests use node-pty mock"
    note: "SUMMARY 01-03 documents all 8 steps were approved by the user on 2026-03-24. Commit 67d1a97 records this approval. Cannot re-verify without running a live server session."
---

# Phase 1: Foundation Verification Report

**Phase Goal:** Scaffold the monorepo and implement a working Fastify backend with PTY session management, REST API, and WebSocket streaming. All integration tests pass and a manual smoke test confirms real PTY output flows to WebSocket clients.
**Verified:** 2026-03-24T05:53:00Z
**Status:** passed
**Re-verification:** No — initial verification

---

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | pnpm install succeeds at monorepo root with no errors | VERIFIED | pnpm-lock.yaml present, node_modules populated, onlyBuiltDependencies configured for node-pty native compilation |
| 2 | turbo build compiles packages/types, apps/api, and apps/web without errors | VERIFIED | `pnpm build` exits 0; apps/api dist/index.js (4.14 KB ESM) produced; apps/web Next.js static build complete |
| 3 | packages/types exports SessionInfo, ServerMessage, ClientMessage, and ApiError types | VERIFIED | All four types confirmed in packages/types/src/index.ts lines 1-22 |
| 4 | apps/api can import from @workspace/types without error | VERIFIED | apps/api/package.json `"@workspace/types": "workspace:^"`; session-manager.ts imports `SessionInfo` from `@workspace/types` |
| 5 | POST /sessions with {cwd} spawns a PTY process and returns a session record | VERIFIED | sessions.ts:27-29 calls `app.sessions.create(req.body.cwd)` and replies 201; integration test passes |
| 6 | GET /sessions returns all active and closed sessions | VERIFIED | sessions.ts:33-35 lists and maps all sessions; integration test covers empty and populated cases |
| 7 | DELETE /sessions/:id kills the PTY process and returns 204 | VERIFIED | sessions.ts:39-48 calls `app.sessions.kill()`, returns 204 on success and 404+SESSION_NOT_FOUND on unknown; integration test passes |
| 8 | WebSocket at /sessions/:id/ws streams PTY output as JSON frames | VERIFIED | sessions-ws.ts:19-22 attaches `record.pty.onData` and sends `JSON.stringify({ type: 'output', data })`; WS integration test passes |
| 9 | Closing a WebSocket does not kill the PTY process | VERIFIED | sessions-ws.ts:41-43 close handler only calls `dataListener.dispose()`, no pty.kill present in file; WS test "does NOT kill PTY when WebSocket closes" passes |
| 10 | SIGTERM kills all PTY processes and shuts down cleanly | VERIFIED | index.ts:6-13 uses closeWithGrace with 3s delay calling `app.sessions.killAll()` then `app.close()` |
| 11 | Automated tests verify POST /sessions, DELETE, GET, SessionManager, and WS behavior | VERIFIED | 25 tests across 3 test files, all passing — confirmed by `pnpm --filter @workspace/api test` run |
| 12 | Manual smoke test confirms real PTY output flows to WebSocket clients | HUMAN-VERIFIED | Documented in 01-03-SUMMARY.md: all 8 steps approved, commit 67d1a97 records approval |
| 13 | SESS-01 and SESS-02 requirements satisfied | VERIFIED | SESS-01 (create session) covered by POST /sessions + SessionManager.create(); SESS-02 (kill session) covered by DELETE /sessions/:id + SessionManager.kill() |

**Score:** 13/13 truths verified (12 automated, 1 human-verified)

---

## Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `pnpm-workspace.yaml` | Monorepo workspace declaration | VERIFIED | Contains `apps/*` and `packages/*` |
| `turbo.json` | Turborepo task pipeline | VERIFIED | Contains `tasks` key (not `pipeline`) with `build`, `dev`, `test` |
| `tsconfig.base.json` | Root TypeScript compiler options | VERIFIED | `compilerOptions` with `module: Node16`, `strict: true` |
| `packages/types/src/index.ts` | Shared WS message types and SessionInfo | VERIFIED | Exports SessionInfo, ServerMessage, ClientMessage, ApiError (4 exports) |
| `apps/api/tsup.config.ts` | Backend bundler config with node-pty external | VERIFIED | `external: ['node-pty']` confirmed at line 7 |
| `apps/api/src/session-manager.ts` | SessionManager class with Map registry | VERIFIED | `export class SessionManager`, `private sessions = new Map`, create/get/list/kill/killAll/toInfo methods |
| `apps/api/src/app.ts` | Fastify app factory | VERIFIED | `export async function buildApp()`, decorates sessions, registers websocket + route plugins |
| `apps/api/src/index.ts` | Server entry with graceful shutdown | VERIFIED | `closeWithGrace`, `killAll()`, listens on port 3001 at 127.0.0.1 |
| `apps/api/src/routes/sessions.ts` | REST CRUD routes | VERIFIED | POST 201, GET 200, DELETE 204/404 with SESSION_NOT_FOUND code |
| `apps/api/src/routes/sessions-ws.ts` | WebSocket route | VERIFIED | `websocket: true`, `record.pty.onData`, `record.pty.write`, `record.pty.resize`, dispose-only on close |
| `apps/api/src/types/fastify.d.ts` | Fastify declaration merging | VERIFIED | `interface FastifyInstance { sessions: SessionManager }` |
| `apps/api/vitest.config.ts` | Vitest configuration | VERIFIED | `defineConfig`, globals: true, testTimeout: 10000 |
| `apps/api/src/__tests__/helpers/pty-mock.ts` | node-pty mock | VERIFIED | `nodePtyMock`, `mockPtyInstance`, `simulateOutput`, `simulateExit`, `resetMockPty` exported |
| `apps/api/src/__tests__/session-manager.test.ts` | SessionManager unit tests | VERIFIED | 10 test cases under `describe('SessionManager')` covering all lifecycle methods |
| `apps/api/src/__tests__/sessions.test.ts` | REST integration tests | VERIFIED | 7 test cases using `buildApp()` + `app.inject()` |
| `apps/api/src/__tests__/sessions-ws.test.ts` | WebSocket integration tests | VERIFIED | 6 test cases using `buildApp()` + `app.listen(0)` + ws client |

---

## Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `apps/api/package.json` | `packages/types` | `workspace:^` dependency | WIRED | `"@workspace/types": "workspace:^"` at line 14 |
| `apps/web/package.json` | `packages/types` | `workspace:^` dependency | WIRED | `"@workspace/types": "workspace:^"` at line 14 |
| `apps/api/src/routes/sessions.ts` | `apps/api/src/session-manager.ts` | `app.sessions` Fastify decorator | WIRED | `app.sessions.create()`, `app.sessions.list()`, `app.sessions.kill()`, `app.sessions.toInfo()` all present |
| `apps/api/src/routes/sessions-ws.ts` | `apps/api/src/session-manager.ts` | `app.sessions.get()` for PTY access | WIRED | `app.sessions.get(req.params.id)` at line 9 |
| `apps/api/src/routes/sessions-ws.ts` | `node-pty` | `record.pty.onData()` and `record.pty.write()` | WIRED | `record.pty.onData` (line 19), `record.pty.write` (line 29), `record.pty.resize` (line 31) confirmed; no `pty.kill` in this file |
| `apps/api/src/index.ts` | `apps/api/src/app.ts` | `buildApp()` factory | WIRED | `import { buildApp } from './app.js'`; `const app = await buildApp()` at line 4 |
| `apps/api/src/index.ts` | `close-with-grace` | SIGTERM handler calling `sessions.killAll()` | WIRED | `closeWithGrace({ delay: 3000 }, ...)` callback calls `app.sessions.killAll()` at line 8 |
| `apps/api/src/__tests__/sessions.test.ts` | `apps/api/src/app.ts` | `buildApp()` + `app.inject()` | WIRED | `buildApp` imported and called; `app.inject()` used in all 7 test cases |
| `apps/api/src/__tests__/sessions-ws.test.ts` | `apps/api/src/app.ts` | `buildApp()` + WebSocket client | WIRED | `buildApp` imported and called; `new WebSocket(...)` connects to live server bound on port 0 |

---

## Requirements Coverage

| Requirement | Source Plans | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| SESS-01 | 01-01, 01-02, 01-03 | User can create a new session by specifying a working directory path | SATISFIED | `POST /sessions` with `{cwd}` body spawns PTY via `SessionManager.create(cwd)`, returns 201 with SessionInfo. Covered by REST integration test (201 shape, 400 on missing/empty cwd). Manual smoke test step 2 verified with real claude CLI. |
| SESS-02 | 01-01, 01-02, 01-03 | User can kill/close an active session from the dashboard or terminal view | SATISFIED | `DELETE /sessions/:id` calls `SessionManager.kill(id)`, returns 204 on success, 404+SESSION_NOT_FOUND on unknown. Covered by REST integration test. Manual smoke test step 7 verified. |

**Orphaned requirements check:** REQUIREMENTS.md traceability table maps SESS-01 and SESS-02 to Phase 1 only. No other Phase 1 requirements exist. No orphaned requirements.

---

## Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| — | — | — | — | No anti-patterns found in backend source files |

Scan result: zero TODO/FIXME/PLACEHOLDER comments, zero empty handler stubs, no hardcoded empty arrays returned from routes, no `pty.kill` in the WebSocket close handler. The `apps/web/src/app/page.tsx` placeholder page is intentional — Phase 1 scope explicitly defers frontend to Phase 2.

---

## Human Verification Required

### 1. Manual Smoke Test — Real PTY Streaming End-to-End

**Test:** Start the API server (`pnpm --filter @workspace/api start`), run all 8 steps from 01-03-PLAN.md Task 2: POST a session, connect wscat to the WebSocket URL, observe JSON output frames, send input, disconnect and reconnect (PTY still alive), DELETE the session, stop the server and verify no zombie processes.
**Expected:** HTTP 201 on POST with correct JSON shape; `{ "type": "output", "data": "..." }` frames visible in wscat; wscat reconnect succeeds (WS close does not kill PTY); HTTP 204 on DELETE; `ps aux | grep claude` shows no zombie processes after Ctrl+C.
**Why human:** Requires real `claude` CLI binary on PATH, real PTY spawn (not the vi.mock), actual WebSocket client (wscat), and process observation. Automated tests exercise all the same code paths but with a mocked PTY — they cannot confirm that node-pty's native binary correctly interfaces with the claude CLI binary at runtime.
**Current status:** Documented as approved in 01-03-SUMMARY.md. Commit 67d1a97 ("test(01-03): manual smoke test passed — all 8 steps approved") records the human approval on 2026-03-24.

---

## Gaps Summary

No gaps. All automated must-haves are fully verified in the codebase. The phase goal is achieved:

- Monorepo scaffolded with pnpm + Turborepo 2.x; `turbo build` passes for all three packages.
- Shared types (SessionInfo, ServerMessage, ClientMessage, ApiError) are defined in `packages/types` and importable from both apps via `workspace:^`.
- Fastify backend implements all required routes: `POST /sessions` (SESS-01), `GET /sessions`, `DELETE /sessions/:id` (SESS-02), and `GET /sessions/:id/ws` WebSocket.
- PTY lifecycle is correctly decoupled from WebSocket lifecycle — the WS close handler disposes only the data listener, never kills the PTY process.
- Graceful shutdown via close-with-grace kills all PTY sessions before closing the HTTP server.
- 25 automated tests pass across session-manager unit tests, REST integration tests, and WebSocket integration tests.
- Manual smoke test was approved by the user and recorded in git (commit 67d1a97).
- Requirements SESS-01 and SESS-02 are fully satisfied with both automated and manual evidence.

---

_Verified: 2026-03-24T05:53:00Z_
_Verifier: Claude (gsd-verifier)_
