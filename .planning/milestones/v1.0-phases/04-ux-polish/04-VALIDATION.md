---
phase: 4
slug: ux-polish
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-26
---

# Phase 4 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest |
| **Config file** | `apps/api/package.json` / `apps/web/package.json` |
| **Quick run command** | `pnpm --filter api test run` |
| **Full suite command** | `pnpm test` |
| **Estimated runtime** | ~10 seconds |

---

## Sampling Rate

- **After every task commit:** Run `pnpm --filter api test run`
- **After every plan wave:** Run `pnpm test`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 10 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 4-01-01 | 01 | 1 | STAT-02 | unit | `pnpm --filter api test run` | ❌ W0 | ⬜ pending |
| 4-01-02 | 01 | 1 | STAT-02 | unit | `pnpm --filter api test run` | ❌ W0 | ⬜ pending |
| 4-01-03 | 01 | 2 | STAT-02 | manual | browser smoke test | N/A | ⬜ pending |
| 4-02-01 | 02 | 1 | SESS-04 | unit | `pnpm --filter api test run` | ❌ W0 | ⬜ pending |
| 4-02-02 | 02 | 2 | SESS-04 | manual | browser smoke test | N/A | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `apps/api/src/__tests__/session-approval.test.ts` — stubs for STAT-02 PTY pattern detection
- [ ] `apps/api/src/__tests__/session-flags.test.ts` — stubs for SESS-04 CLI flags passthrough

*Existing vitest infrastructure is already in place; Wave 0 only adds test stubs.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Approve button sends `y\n` to PTY and approval UI disappears | STAT-02 | Requires live PTY + browser | Click Approve; verify `✓` response in xterm; badge returns to `working` |
| Deny button sends `n\n` to PTY | STAT-02 | Requires live PTY + browser | Click Deny; verify refusal message in xterm |
| Custom flags appear in spawned process argv | SESS-04 | Requires live PTY spawn | Create session with `--dangerously-skip-permissions`; verify flag present in PTY env |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 10s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
