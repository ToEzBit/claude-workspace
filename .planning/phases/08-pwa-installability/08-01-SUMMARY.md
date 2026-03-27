---
phase: 08-pwa-installability
plan: 01
subsystem: ui
tags: [pwa, manifest, service-worker, next.js, sharp, typescript]

# Dependency graph
requires:
  - phase: 07-session-persistence
    provides: Stable backend and frontend foundation; Next.js app structure

provides:
  - Web App Manifest served at /manifest.webmanifest with name, icons, display mode
  - Service worker registered and active via ServiceWorkerRegistrar component
  - Three maskable PNG icons (192x192, 512x512, 180x180 apple-touch-icon)
  - sw.js served with no-cache headers via next.config.ts
  - PWA-01 and PWA-02 requirements satisfied

affects: [09-push-notifications]

# Tech tracking
tech-stack:
  added: [sharp@^0.34.5 (devDep), tsx@4.21.0 (devDep)]
  patterns:
    - "Next.js app/manifest.ts (App Router root) for automatic manifest injection"
    - "'use client' + useEffect for SW registration (ServiceWorkerRegistrar pattern)"
    - "generate-icons.ts script using sharp for programmatic PNG generation from SVG"

key-files:
  created:
    - apps/web/app/manifest.ts
    - apps/web/public/sw.js
    - apps/web/public/icon-192x192.png
    - apps/web/public/icon-512x512.png
    - apps/web/public/apple-touch-icon.png
    - apps/web/scripts/generate-icons.ts
    - apps/web/src/components/ServiceWorkerRegistrar.tsx
    - apps/web/src/__tests__/manifest.test.ts
    - apps/web/src/__tests__/ServiceWorkerRegistrar.test.tsx
    - apps/web/src/__tests__/useInstallPrompt.test.ts
    - apps/web/src/__tests__/IOSInstallBanner.test.tsx
  modified:
    - apps/web/next.config.ts
    - apps/web/src/app/layout.tsx
    - apps/web/package.json

key-decisions:
  - "manifest.ts placed at apps/web/app/manifest.ts (App Router root), NOT src/app — Next.js only auto-serves manifest from app directory root"
  - "generate-icons.ts uses fileURLToPath(import.meta.url) fallback instead of import.meta.dirname — tsx runs in CJS mode where import.meta.dirname is undefined"
  - "tsx installed as devDependency for running generate-icons.ts script (was not previously in workspace)"
  - "purpose: 'maskable' cast with 'as any' — MetadataRoute.Manifest type does not include 'maskable' as a valid purpose string"
  - "ServiceWorkerRegistrar uses updateViaCache: 'none' to force browser to bypass HTTP cache for SW script updates"
  - "No fetch handler in sw.js — offline caching is explicitly out of scope for v1.2"

patterns-established:
  - "App Router manifest: place manifest.ts in apps/web/app/ (not src/app/) for Next.js auto-injection"
  - "Icon generation: use sharp + inline SVG + fileURLToPath for portable script execution"
  - "SW registration: 'use client' component with useEffect + 'serviceWorker' in navigator guard"

requirements-completed: [PWA-01, PWA-02]

# Metrics
duration: 5min
completed: 2026-03-27
---

# Phase 08 Plan 01: PWA Manifest, Service Worker, and Icons Summary

**Next.js PWA manifest at /manifest.webmanifest, service worker with skipWaiting/clients.claim, three maskable PNG icons, and ServiceWorkerRegistrar component — app now satisfies browser installability checks**

## Performance

- **Duration:** ~5 min
- **Started:** 2026-03-27T14:55:55Z
- **Completed:** 2026-03-27T15:00:25Z
- **Tasks:** 3 (Task 0, 1, 2)
- **Files modified:** 13

## Accomplishments

- Web App Manifest exported from apps/web/app/manifest.ts with correct name, icons, display mode, and theme colors (PWA-01)
- Minimal service worker at public/sw.js with install/activate/push handlers and skipWaiting + clients.claim for immediate activation (PWA-02)
- Three PNG icons generated programmatically via sharp from inline SVG (terminal `>_` symbol, teal on dark)
- ServiceWorkerRegistrar client component wired into layout.tsx to register sw.js on mount
- layout.tsx updated with PWA-compliant metadata (title, appleWebApp, theme-color, apple-touch-icon)
- sw.js served with no-cache headers via next.config.ts
- 4 test stub files covering manifest, SW registrar, useInstallPrompt, and IOSInstallBanner

## Task Commits

Each task was committed atomically:

1. **Task 0: Create stub test files for Nyquist compliance** - `b695ccb` (test)
2. **Task 1: Create manifest, service worker, icons, and next.config.ts headers** - `a36ce93` (feat)
3. **Task 2: Create ServiceWorkerRegistrar and wire into layout.tsx** - `168edc3` (feat)

**Plan metadata:** (docs commit — see below)

## Files Created/Modified

- `apps/web/app/manifest.ts` - Web App Manifest route for Next.js App Router
- `apps/web/public/sw.js` - Minimal service worker with install/activate/push handlers
- `apps/web/public/icon-192x192.png` - 192x192 maskable PNG icon
- `apps/web/public/icon-512x512.png` - 512x512 maskable PNG icon
- `apps/web/public/apple-touch-icon.png` - 180x180 PNG for iOS Safari
- `apps/web/scripts/generate-icons.ts` - Sharp-based icon generator script
- `apps/web/src/components/ServiceWorkerRegistrar.tsx` - Client component registering sw.js
- `apps/web/src/app/layout.tsx` - Updated with PWA metadata and ServiceWorkerRegistrar
- `apps/web/next.config.ts` - Added no-cache headers for sw.js
- `apps/web/package.json` - Added sharp, tsx as devDependencies
- `apps/web/src/__tests__/manifest.test.ts` - Tests for manifest name, icons, colors
- `apps/web/src/__tests__/ServiceWorkerRegistrar.test.tsx` - Tests for SW registration
- `apps/web/src/__tests__/useInstallPrompt.test.ts` - Todo stubs for install prompt hook
- `apps/web/src/__tests__/IOSInstallBanner.test.tsx` - Todo stubs for iOS install banner

## Decisions Made

- `manifest.ts` placed at `apps/web/app/manifest.ts` (App Router root), not `src/app/` — Next.js only auto-serves the manifest from the app directory root
- `generate-icons.ts` uses `fileURLToPath(import.meta.url)` for path resolution instead of `import.meta.dirname` — tsx runs in CJS mode and `import.meta.dirname` is undefined in that context
- `purpose: 'maskable'` cast with `as any` — `MetadataRoute.Manifest` type does not include `'maskable'` as a valid value for the `purpose` field
- `updateViaCache: 'none'` in SW registration — forces browser to bypass HTTP cache for the service worker script
- No `fetch` event handler in `sw.js` — offline caching is out of scope for v1.2

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Installed tsx as devDependency**
- **Found during:** Task 1 (running generate-icons.ts)
- **Issue:** tsx was not in workspace and `pnpm exec tsx` failed with "Command not found"
- **Fix:** Installed `tsx` as devDependency in `@workspace/web`
- **Files modified:** apps/web/package.json, pnpm-lock.yaml
- **Verification:** Script ran successfully, generating all 3 PNGs
- **Committed in:** `a36ce93` (Task 1 commit)

**2. [Rule 1 - Bug] Fixed import.meta.dirname undefined in tsx CJS mode**
- **Found during:** Task 1 (running generate-icons.ts)
- **Issue:** `import.meta.dirname` was `undefined` when tsx ran the script in CJS mode, causing `resolve(undefined, '../public')` to throw
- **Fix:** Replaced `import.meta.dirname` with `dirname(fileURLToPath(import.meta.url))` pattern
- **Files modified:** apps/web/scripts/generate-icons.ts
- **Verification:** Script executed cleanly, all 3 PNGs generated
- **Committed in:** `a36ce93` (Task 1 commit)

---

**Total deviations:** 2 auto-fixed (1 blocking dependency, 1 bug)
**Impact on plan:** Both fixes were necessary to run the icon generation script. No scope creep.

## Issues Encountered

None beyond the auto-fixed deviations above.

## Known Stubs

None — all created files implement their stated purpose. The `useInstallPrompt` and `IOSInstallBanner` test files contain only `it.todo()` stubs, but those are intentional placeholders for hooks/components not yet created (they're in Plan 02's scope).

## Next Phase Readiness

- PWA installability prerequisites complete — manifest, service worker, and icons in place
- Phase 09 (push notifications) can use `sw.js` as the base for push event handling (stub already present)
- DevTools > Application > Manifest should show CC Workspace with icons and standalone display mode
- DevTools > Application > Service Workers should show sw.js as active

---
*Phase: 08-pwa-installability*
*Completed: 2026-03-27*
