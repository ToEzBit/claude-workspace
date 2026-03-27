---
phase: 8
slug: pwa-installability
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-27
---

# Phase 8 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest |
| **Config file** | vitest.config.ts (workspace root or apps/web) |
| **Quick run command** | `pnpm --filter web test --run` |
| **Full suite command** | `pnpm --filter web test --run && pnpm --filter api test --run` |
| **Estimated runtime** | ~10 seconds |

---

## Sampling Rate

- **After every task commit:** Run `pnpm --filter web test --run`
- **After every plan wave:** Run `pnpm --filter web test --run && pnpm --filter api test --run`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 15 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 8-01-01 | 01 | 0 | PWA-01 | manual | `ls apps/web/public/icons/icon-192x192.png` | ❌ W0 | ⬜ pending |
| 8-01-02 | 01 | 1 | PWA-01 | manual | `curl -s http://localhost:3000/manifest.webmanifest \| jq .` | ❌ W0 | ⬜ pending |
| 8-01-03 | 01 | 1 | PWA-02 | manual | `ls apps/web/public/sw.js` | ❌ W0 | ⬜ pending |
| 8-02-01 | 02 | 2 | PWA-02 | unit | `pnpm --filter web test --run` | ❌ W0 | ⬜ pending |
| 8-02-02 | 02 | 2 | PWA-03 | manual | browser DevTools > Application > Service Workers | N/A | ⬜ pending |
| 8-03-01 | 03 | 3 | PWA-03 | manual | Chrome install prompt visible on dashboard | N/A | ⬜ pending |
| 8-03-02 | 03 | 3 | PWA-03 | manual | iOS Safari "Add to Home Screen" opens in standalone mode | N/A | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `apps/web/public/` directory created
- [ ] `apps/web/public/icons/` directory with icon PNGs (192x192, 512x512, maskable)
- [ ] `apps/web/public/apple-touch-icon.png` (180x180)
- [ ] `apps/web/public/sw.js` stub file
- [ ] Vitest configured if not already present

*If none: "Existing infrastructure covers all phase requirements."*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Chrome install prompt appears | PWA-03 | Requires browser interaction with `BeforeInstallPromptEvent` | Visit dashboard in Chrome, check address bar for install icon or banner |
| iOS Add to Home Screen | PWA-03 | Requires physical iOS device or Safari | Open on iOS Safari, tap Share > Add to Home Screen; confirm standalone mode |
| Lighthouse PWA installability | PWA-01 | Lighthouse PWA category deprecated; use Chrome DevTools | Open Chrome DevTools > Application > Manifest, verify no errors |
| Service worker active | PWA-02 | Requires browser DevTools | Chrome DevTools > Application > Service Workers, verify status = "activated and running" |

*Note: Lighthouse PWA category is deprecated as of 2025. Use Chrome DevTools Application panel for installability verification.*

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 15s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
