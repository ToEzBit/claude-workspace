---
phase: 7
slug: session-persistence
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-27
---

# Phase 7 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest |
| **Config file** | `apps/api/vitest.config.ts` |
| **Quick run command** | `pnpm --filter @workspace/api test --run` |
| **Full suite command** | `pnpm --filter @workspace/api test --run && pnpm --filter @workspace/web test --run` |
| **Estimated runtime** | ~15 seconds |

---

## Sampling Rate

- **After every task commit:** Run `pnpm --filter @workspace/api test --run`
- **After every plan wave:** Run `pnpm --filter @workspace/api test --run && pnpm --filter @workspace/web test --run`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 15 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 7-01-01 | 01 | 1 | PERSIST-01 | unit | `pnpm --filter @workspace/api test --run` | ❌ W0 | ⬜ pending |
| 7-01-02 | 01 | 1 | PERSIST-01 | unit | `pnpm --filter @workspace/api test --run` | ❌ W0 | ⬜ pending |
| 7-02-01 | 02 | 2 | PERSIST-01 | unit | `pnpm --filter @workspace/api test --run` | ❌ W0 | ⬜ pending |
| 7-02-02 | 02 | 2 | PERSIST-01 | unit | `pnpm --filter @workspace/api test --run` | ❌ W0 | ⬜ pending |
| 7-03-01 | 03 | 2 | PERSIST-02 | unit | `pnpm --filter @workspace/api test --run` | ❌ W0 | ⬜ pending |
| 7-03-02 | 03 | 2 | PERSIST-03 | unit | `pnpm --filter @workspace/api test --run` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `apps/api/src/__tests__/persistence-manager.test.ts` — stubs for SQLite schema, upsert, chunk flush, load
- [ ] `apps/api/src/__tests__/session-manager-persist.test.ts` — stubs for startup load, shutdown flush, prune

*Existing vitest infrastructure covers test runner and configuration.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Server restart → closed sessions appear in dashboard | PERSIST-02 | Requires live server restart with real SQLite file | 1. Create sessions 2. `kill && pnpm dev` 3. Verify dashboard shows closed sessions |
| History replay after restart renders ANSI correctly | PERSIST-02 | Visual ANSI rendering requires browser + xterm.js | Open history modal on restarted session, verify terminal output renders correctly |
| Reopen spawns new PTY with `--resume` flag | PERSIST-03 | Requires live Claude CLI and PTY | Click Reopen, verify new session starts with Claude context restored |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 15s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
