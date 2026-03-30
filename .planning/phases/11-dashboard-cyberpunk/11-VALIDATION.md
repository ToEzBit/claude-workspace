---
phase: 11
slug: dashboard-cyberpunk
status: draft
nyquist_compliant: true
wave_0_complete: true
created: 2026-03-30
---

# Phase 11 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest |
| **Config file** | apps/web/vitest.config.ts |
| **Quick run command** | `pnpm --filter web test --run` |
| **Full suite command** | `pnpm --filter web test --run` |
| **Estimated runtime** | ~5 seconds |

---

## Sampling Rate

- **After every task commit:** Run `pnpm --filter web test --run`
- **After every plan wave:** Run `pnpm --filter web test --run`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 10 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 11-01-00 | 01 | 0 | DASH-01, DASH-02, DASH-03 | unit (stubs) | `pnpm --filter web test --run` | Wave 0 creates | pending |
| 11-01-01 | 01 | 1 | DASH-01 | unit + visual | `pnpm --filter web test --run` + grep | pending | pending |
| 11-01-02 | 01 | 1 | DASH-01, DASH-02, DASH-03 | unit + visual | `pnpm --filter web test --run` + grep | pending | pending |
| 11-01-03 | 01 | 1 | DASH-01, DASH-02, DASH-03 | visual/manual | inspect browser | n/a | pending |

*Status: pending · green · red · flaky*

---

## Wave 0 Requirements

| Test File | Requirement | Behaviors Covered |
|-----------|-------------|-------------------|
| `apps/web/src/__tests__/SessionCard.test.tsx` | DASH-01, DASH-03 | session-card class, active class on working, glitch class on working name wrapper, no glitch on idle |
| `apps/web/src/__tests__/StatusBadge.test.tsx` | DASH-02 | badge + state class for all 4 states (idle/working/waiting/closed), badge-dot element present |

Wave 0 task (Task 0 in 11-01-PLAN.md) creates both test files. Tests assert target state and will fail (RED) until Tasks 1+2 implement the classes.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Sharp-cornered neon cards visually match mock | DASH-01 | CSS visual rendering | Open dashboard, inspect session cards for `border-radius: 0`, neon teal border, glow |
| Pixel status badges render correct color per state | DASH-02 | Visual state inspection | Trigger each of 4 session states, verify badge color/glow matches spec |
| Glitch animation plays on active session names | DASH-03 | Animation timing | Observe idle/working sessions for periodic text jitter/flicker animation |
| Functionality regression check | DASH-01-03 | Interactive behavior | Test session select, rename, kill, history — all must work unchanged |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 10s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** ready
