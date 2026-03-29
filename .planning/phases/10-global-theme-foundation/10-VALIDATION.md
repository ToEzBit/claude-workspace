---
phase: 10
slug: global-theme-foundation
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-29
---

# Phase 10 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest + jsdom + @vitejs/plugin-react |
| **Config file** | `apps/web/vitest.config.ts` |
| **Quick run command** | `pnpm --filter web test --run` |
| **Full suite command** | `pnpm --filter web test --run` |
| **Estimated runtime** | ~5 seconds |

---

## Sampling Rate

- **After every task commit:** Run `pnpm --filter web test --run`
- **After every plan wave:** Run `pnpm --filter web test --run`
- **Before `/gsd:verify-work`:** Full suite must be green + visual inspection complete
- **Max feedback latency:** ~5 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 10-W0-01 | 01 | 0 | UI-04 | unit | `pnpm --filter web test --run SessionDashboard` | ❌ W0 | ⬜ pending |
| 10-01-01 | 01 | 1 | UI-01, UI-02, UI-03 | manual-only | visual inspection | N/A | ⬜ pending |
| 10-01-02 | 01 | 1 | UI-02 | manual-only | visual inspection | N/A | ⬜ pending |
| 10-01-03 | 01 | 1 | UI-03 | manual-only | visual inspection | N/A | ⬜ pending |
| 10-01-04 | 01 | 1 | UI-04 | unit | `pnpm --filter web test --run SessionDashboard` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `apps/web/src/__tests__/SessionDashboard.test.tsx` — stub test for UI-04 (ASCII divider `══╡ SESSIONS ╞══` presence in rendered output)

*Wave 0 must create this file before any Wave 1 tasks touch SessionDashboard.tsx.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Scanline overlay visible across full viewport | UI-01 | jsdom does not render CSS pseudo-elements or gradients | Open app in browser; verify horizontal stripe pattern overlays entire viewport |
| Press Start 2P applied to headings, labels, buttons | UI-02 | jsdom does not load fonts or compute font-family | Open app; inspect DevTools computed styles for `h1`, `h2`, `h3`; confirm `--font-pixel` resolves |
| Neon glow teal/cyan borders visible on panels | UI-03 | jsdom does not render box-shadow visual effects | Open app; verify teal glow halo around panel/card borders against dark background |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 10s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
