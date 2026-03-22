---
phase: 1
slug: foundation
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-22
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest 4.x |
| **Config file** | apps/api/vitest.config.ts (Wave 0 installs) |
| **Quick run command** | `pnpm --filter api test --run` |
| **Full suite command** | `pnpm --filter api test --run --coverage` |
| **Estimated runtime** | ~10 seconds |

---

## Sampling Rate

- **After every task commit:** Run `pnpm --filter api test --run`
- **After every plan wave:** Run `pnpm --filter api test --run --coverage`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 15 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 1-01-01 | 01 | 0 | SESS-01 | unit stub | `pnpm --filter api test --run` | ❌ W0 | ⬜ pending |
| 1-01-02 | 01 | 1 | SESS-01 | unit | `pnpm --filter api test --run src/session-manager.test.ts` | ❌ W0 | ⬜ pending |
| 1-01-03 | 01 | 1 | SESS-01 | integration | `pnpm --filter api test --run src/routes/sessions.test.ts` | ❌ W0 | ⬜ pending |
| 1-02-01 | 02 | 1 | SESS-02 | integration | `pnpm --filter api test --run src/routes/ws.test.ts` | ❌ W0 | ⬜ pending |
| 1-02-02 | 02 | 2 | SESS-01 | e2e-manual | curl + wscat smoke test | N/A | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `apps/api/src/__tests__/helpers/pty-mock.ts` — node-pty mock to avoid real subprocess in CI
- [ ] `apps/api/src/__tests__/helpers/ws-client.ts` — WebSocket test client helper
- [ ] `apps/api/src/session-manager.test.ts` — stubs for SESS-01 (create, delete, get)
- [ ] `apps/api/src/routes/sessions.test.ts` — stubs for REST CRUD (SESS-01)
- [ ] `apps/api/src/routes/ws.test.ts` — stubs for WebSocket streaming (SESS-02)
- [ ] `apps/api/vitest.config.ts` — vitest config with coverage

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| PTY lifecycle independent of WS | SESS-02 | Requires real claude CLI process + real WS reconnect | 1. `wscat -c ws://localhost:3001/sessions/:id/ws` 2. Close wscat 3. Reconnect — PTY still running |
| SIGTERM clean shutdown | SESS-01 | OS signal + process lifecycle | 1. Start server 2. `kill -SIGTERM <pid>` 3. Verify no zombie processes with `ps aux` |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 15s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
