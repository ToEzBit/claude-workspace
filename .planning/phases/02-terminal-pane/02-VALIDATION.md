---
phase: 2
slug: terminal-pane
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-24
---

# Phase 2 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest (existing in `apps/api/vitest.config.ts`) |
| **Config file** | `apps/api/vitest.config.ts` |
| **Quick run command** | `pnpm --filter @workspace/api vitest run` |
| **Full suite command** | `pnpm --filter @workspace/api vitest run` |
| **Estimated runtime** | ~5 seconds |

---

## Sampling Rate

- **After every task commit:** Run `pnpm --filter @workspace/api vitest run`
- **After every plan wave:** Run `pnpm --filter @workspace/api vitest run`
- **Before `/gsd:verify-work`:** Full suite must be green + manual browser smoke test
- **Max feedback latency:** ~5 seconds (backend), manual for browser

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 02-xx-01 | TBD | 1 | TERM-01 | Integration (backend WS) | `pnpm --filter @workspace/api vitest run sessions-ws` | ✅ `apps/api/src/__tests__/sessions-ws.test.ts` | ⬜ pending |
| 02-xx-02 | TBD | 1 | TERM-02 | Integration (backend WS) | `pnpm --filter @workspace/api vitest run sessions-ws` | ✅ same file | ⬜ pending |
| 02-xx-03 | TBD | 1 | TERM-03 | Integration (backend WS) | `pnpm --filter @workspace/api vitest run sessions-ws` | ✅ same file | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] Verify `@xterm/xterm/css/xterm.css` imports successfully with Turbopack (smoke test in Wave 1, Task 1)

*Existing infrastructure (`apps/api/src/__tests__/sessions-ws.test.ts`) covers all automated TERM-0x test cases. No new test files needed.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| xterm.js renders PTY output with correct ANSI colors | TERM-01 | Browser DOM rendering; jsdom cannot emulate xterm canvas/WebGL | Open `/session/[id]`, verify colors and text display correctly |
| Keyboard input reaches claude process | TERM-02 | Requires live PTY process; cannot mock end-to-end | Type in terminal, verify claude CLI responds |
| Terminal reflows on browser resize without garble | TERM-03 | Requires real browser resize event + visual verification | Resize browser window, verify no garbled or overlapping output |
| Page reload reconnects to existing session | TERM-01 | Requires live session + ring buffer replay | Reload page, verify previous output replays and session is intact |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 10s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
