---
phase: 08-pwa-installability
plan: 02
subsystem: ui
tags: [pwa, install-prompt, react-hook, ios-safari, beforeinstallprompt]

# Dependency graph
requires:
  - phase: 08-pwa-installability-01
    provides: manifest, service worker, icons — PWA foundation

provides:
  - useInstallPrompt hook capturing beforeinstallprompt and appinstalled events
  - InstallButton component for Chrome/Edge install UX
  - IOSInstallBanner component for iOS Safari Add to Home Screen instructions
  - SessionHeader wired with InstallButton
  - SessionDashboard wired with IOSInstallBanner

affects: [09-push-notifications]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "BeforeInstallPromptEvent declared locally since TypeScript lib.dom.d.ts does not include it"
    - "useEffect-based event listener pattern for browser install events"
    - "localStorage for persistent dismissal state in banner components"

key-files:
  created:
    - apps/web/src/hooks/useInstallPrompt.ts
    - apps/web/src/components/InstallButton.tsx
    - apps/web/src/components/IOSInstallBanner.tsx
  modified:
    - apps/web/src/components/SessionHeader.tsx
    - apps/web/src/components/SessionDashboard.tsx

key-decisions:
  - "BeforeInstallPromptEvent declared with local interface — not in TypeScript lib.dom.d.ts, must be typed manually"
  - "InstallButton renders null when canInstall=false — no layout impact when hidden"
  - "IOSInstallBanner uses localStorage key ios-install-banner-dismissed for persistent dismissal across sessions"
  - "standalone check uses both matchMedia display-mode and navigator.standalone for full iOS coverage"

patterns-established:
  - "Install prompt hook pattern: capture beforeinstallprompt with preventDefault, store, call prompt() on user action"
  - "Conditional null return pattern for invisible components (InstallButton, IOSInstallBanner)"

requirements-completed: [PWA-03]

# Metrics
duration: 3min
completed: 2026-03-27
---

# Phase 8 Plan 02: Install UX Summary

**PWA install UX with useInstallPrompt hook, Chrome/Edge Install button in SessionHeader, and iOS Safari Add to Home Screen banner in SessionDashboard**

## Performance

- **Duration:** 3 min
- **Started:** 2026-03-27T15:03:19Z
- **Completed:** 2026-03-27T15:06:05Z
- **Tasks:** 2 of 3 (Task 3 is human verification checkpoint)
- **Files modified:** 5

## Accomplishments

- useInstallPrompt hook captures beforeinstallprompt event and defers it for programmatic triggering; clears on appinstalled
- InstallButton component conditionally renders in SessionHeader — visible only when Chrome/Edge detects installability conditions
- IOSInstallBanner detects iOS Safari (not standalone mode), shows dismissible Add to Home Screen instructions, persists dismissal in localStorage
- Production build succeeds with TypeScript clean (pnpm --filter @workspace/web build)

## Task Commits

Each task was committed atomically:

1. **Task 1: Create useInstallPrompt hook, InstallButton, and IOSInstallBanner** - `916c74a` (feat)
2. **Task 2: Wire InstallButton into SessionHeader and IOSInstallBanner into SessionDashboard** - `c7851f5` (feat)

**Plan metadata:** (pending final commit)

## Files Created/Modified

- `apps/web/src/hooks/useInstallPrompt.ts` - Hook capturing beforeinstallprompt and appinstalled browser events; exports useInstallPrompt()
- `apps/web/src/components/InstallButton.tsx` - Conditional install button using useInstallPrompt; renders null when not installable
- `apps/web/src/components/IOSInstallBanner.tsx` - iOS-only dismissible banner with Share + Add to Home Screen instructions
- `apps/web/src/components/SessionHeader.tsx` - Added InstallButton before StatusBadge
- `apps/web/src/components/SessionDashboard.tsx` - Added IOSInstallBanner below header above filter bar

## Decisions Made

- BeforeInstallPromptEvent declared with local interface — TypeScript lib.dom.d.ts does not include this non-standard Chrome API; must be typed locally
- InstallButton renders null when canInstall=false so SessionHeader layout is unaffected when install is not available
- IOSInstallBanner uses localStorage key `ios-install-banner-dismissed` so banner stays dismissed across page reloads and tab refreshes
- navigator.standalone check cast via `(navigator as unknown as { standalone?: boolean })` to satisfy TypeScript without lib.dom override

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- PWA install UX complete; requires Task 3 human verification in Chrome DevTools
- Task 3 is a checkpoint:human-verify — user should run `pnpm dev` and check Chrome DevTools > Application > Manifest and Service Workers
- Phase 09 push notifications can proceed once install verification passes

## Self-Check: PASSED

- FOUND: apps/web/src/hooks/useInstallPrompt.ts
- FOUND: apps/web/src/components/InstallButton.tsx
- FOUND: apps/web/src/components/IOSInstallBanner.tsx
- FOUND: .planning/phases/08-pwa-installability/08-02-SUMMARY.md
- FOUND commit: 916c74a (Task 1)
- FOUND commit: c7851f5 (Task 2)

---
*Phase: 08-pwa-installability*
*Completed: 2026-03-27*
