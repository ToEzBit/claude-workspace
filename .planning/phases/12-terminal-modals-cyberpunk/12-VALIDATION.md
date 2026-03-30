---
phase: 12
slug: terminal-modals-cyberpunk
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-30
---

# Phase 12 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest |
| **Config file** | apps/web/vitest.config.ts (or root vitest.config.ts) |
| **Quick run command** | `pnpm --filter web test --run` |
| **Full suite command** | `pnpm --filter web test --run` |
| **Estimated runtime** | ~10 seconds |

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
| 12-01-01 | 01 | 1 | TERM-01 | visual/manual | inspect terminal header in browser | N/A | ⬜ pending |
| 12-01-02 | 01 | 1 | TERM-02 | visual/manual | inspect xterm.js theme in browser | N/A | ⬜ pending |
| 12-02-01 | 02 | 1 | MODAL-01 | visual/manual | open CreateSessionModal in browser | N/A | ⬜ pending |
| 12-02-02 | 02 | 1 | MODAL-02 | visual/manual | focus text input in modal | N/A | ⬜ pending |
| 12-02-03 | 02 | 1 | MODAL-03 | visual/manual | hover/click buttons in app | N/A | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

*Existing infrastructure covers all phase requirements. This phase is 100% CSS + xterm.js theme changes — no new test files required. Visual verification is manual.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Terminal header has no border-radius, neon teal border, pixel font | TERM-01 | CSS visual — no automated assertion | Open app, inspect terminal header in DevTools; verify `border-radius: 0`, `border: 1px solid var(--cyber-teal)`, pixel font applied |
| xterm.js dark bg, teal cursor, cyberpunk palette | TERM-02 | xterm.js renders to canvas — not DOM-testable | Open a live terminal session; verify cursor is teal, background is dark (#0d1117 or similar), no green-on-black default remnants |
| CreateSessionModal sharp corners, neon border, pixel type | MODAL-01 | shadcn Dialog renders portaled — hard to unit test visually | Open CreateSessionModal; verify no `rounded-lg` visible, neon border present, pixel typography on labels |
| Inputs glow on focus | MODAL-02 | Focus glow is CSS box-shadow — visual only | Click into any input field; verify neon teal glow appears, no default ring |
| Buttons intensify glow on hover | MODAL-03 | Hover states are CSS — visual only | Hover over all button variants; verify glow intensifies |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 10s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
