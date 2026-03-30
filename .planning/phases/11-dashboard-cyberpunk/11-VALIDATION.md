---
phase: 11
slug: dashboard-cyberpunk
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-30
---

# Phase 11 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest |
| **Config file** | apps/web/vitest.config.ts (if exists) or package.json |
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
| 11-01-01 | 01 | 1 | DASH-01 | visual/manual | inspect browser | ✅ | ⬜ pending |
| 11-01-02 | 01 | 1 | DASH-02 | visual/manual | inspect browser | ✅ | ⬜ pending |
| 11-01-03 | 01 | 1 | DASH-03 | visual/manual | inspect browser | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

*Existing infrastructure covers all phase requirements. No new test files or framework installs needed — phase 11 is a pure CSS/styling phase with no new logic to unit test.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Sharp-cornered neon cards visually match mock | DASH-01 | CSS visual rendering | Open dashboard, inspect session cards for `border-radius: 0`, neon teal border, glow |
| Pixel status badges render correct color per state | DASH-02 | Visual state inspection | Trigger each of 4 session states, verify badge color/glow matches spec |
| Glitch animation plays on active session names | DASH-03 | Animation timing | Observe idle/working sessions for periodic text jitter/flicker animation |
| Functionality regression check | DASH-01–03 | Interactive behavior | Test session select, rename, kill, history — all must work unchanged |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 10s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
