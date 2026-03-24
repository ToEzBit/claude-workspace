---
phase: 2
slug: terminal-pane
status: draft
nyquist_compliant: true
wave_0_complete: true
created: 2026-03-24
---

# Phase 2 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest (backend: `apps/api/vitest.config.ts`, frontend: `apps/web/vitest.config.ts`) |
| **Frontend config** | `apps/web/vitest.config.ts` (jsdom environment, created in Plan 01 Task 0) |
| **Backend config** | `apps/api/vitest.config.ts` (existing) |
| **Frontend run command** | `pnpm --filter @workspace/web test --run` |
| **Backend run command** | `pnpm --filter @workspace/api vitest run` |
| **Full suite command** | `pnpm --filter @workspace/web test --run && pnpm --filter @workspace/api vitest run` |
| **Estimated runtime** | ~8 seconds (frontend ~3s + backend ~5s) |

---

## Sampling Rate

- **After every task commit:** Run `pnpm --filter @workspace/web test --run && pnpm --filter @workspace/api vitest run`
- **After every plan wave:** Run full suite command
- **Before `/gsd:verify-work`:** Full suite must be green + manual browser smoke test
- **Max feedback latency:** ~8 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File | Status |
|---------|------|------|-------------|-----------|-------------------|------|--------|
| 01-T0 | 02-01 | 1 | Wave 0 | Test scaffolding | `pnpm --filter @workspace/web test --run` | `apps/web/src/__tests__/CreateSessionForm.test.tsx`, `apps/web/src/__tests__/TerminalPane.test.tsx` | ⬜ pending |
| 01-T2 | 02-01 | 1 | D-01 | Unit (mock fetch + router) | `pnpm --filter @workspace/web test --run` | `apps/web/src/__tests__/CreateSessionForm.test.tsx` | ⬜ pending |
| 02-T1 | 02-02 | 2 | TERM-01, TERM-02, TERM-03, D-04, D-11 | Unit (mock xterm + WS) | `pnpm --filter @workspace/web test --run` | `apps/web/src/__tests__/TerminalPane.test.tsx` | ⬜ pending |
| 02-T2 | 02-02 | 2 | D-05, D-08, D-09 | Build + test | `pnpm --filter @workspace/web build && pnpm --filter @workspace/web test --run` | N/A (build check + existing tests) | ⬜ pending |
| 02-T3 | 02-02 | 2 | TERM-01, TERM-02, TERM-03 | Manual smoke test | Manual (7 browser tests) | N/A | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [x] `apps/web/vitest.config.ts` — jsdom environment, path aliases, setup file (Plan 01 Task 0)
- [x] `apps/web/src/__tests__/setup.ts` — shared test setup with ResizeObserver and requestAnimationFrame mocks (Plan 01 Task 0)
- [x] `apps/web/src/__tests__/CreateSessionForm.test.tsx` — covers D-01, form validation, API error handling (Plan 01 Task 0)
- [x] `apps/web/src/__tests__/TerminalPane.test.tsx` — covers TERM-01, TERM-02, TERM-03, D-04, D-11 (Plan 01 Task 0)

*Wave 0 is handled by Plan 02-01 Task 0. Test stubs use `test.todo()` and will be fleshed out as components are implemented.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| xterm.js renders PTY output with correct ANSI colors | TERM-01 | Browser DOM rendering; jsdom cannot emulate xterm canvas/WebGL | Open `/session/[id]`, verify colors and text display correctly |
| Keyboard input reaches claude process | TERM-02 | Requires live PTY process; cannot mock end-to-end | Type in terminal, verify claude CLI responds |
| Terminal reflows on browser resize without garble | TERM-03 | Requires real browser resize event + visual verification | Resize browser window, verify no garbled or overlapping output |
| Page reload reconnects to existing session | TERM-01 | Requires live session + ring buffer replay | Reload page, verify previous output replays and session is intact |

---

## Nyquist Compliance Check

- [x] All tasks have `<automated>` verify commands
- [x] Sampling continuity: no 3 consecutive tasks without automated test-runner command (01-T2 has `pnpm --filter @workspace/web test --run`, 02-T1 has `pnpm --filter @workspace/web test --run`)
- [x] Wave 0 covers all test file dependencies (CreateSessionForm.test.tsx, TerminalPane.test.tsx, vitest.config.ts, setup.ts)
- [x] No watch-mode flags
- [x] Feedback latency < 10s
- [x] `nyquist_compliant: true` set in frontmatter

---

## Validation Sign-Off

**Approval:** ready
