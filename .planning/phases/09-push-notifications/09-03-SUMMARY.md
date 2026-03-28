---
phase: 09-push-notifications
plan: 03
subsystem: ui
tags: [push-notifications, service-worker, pwa, react-hooks, typescript]

# Dependency graph
requires:
  - phase: 09-push-notifications plan 01
    provides: Backend push routes (GET /push/vapid-public-key, POST /push/subscribe, DELETE /push/subscribe)
  - phase: 09-push-notifications plan 02
    provides: NotificationBell component and useNotificationLog hook in SessionDashboard
provides:
  - Service worker push event handler displaying device notifications
  - usePushSubscription hook managing permission flow and subscription lifecycle
  - PushToggle component with labeled switch and blocked state
  - SessionDashboard wired with PushToggle in header
affects: [phase-09-checkpoint, future-pwa-features]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - urlBase64ToUint8Array with explicit ArrayBuffer allocation for TypeScript strict compatibility
    - Permission gate inside onClick handler (not useEffect) per Web Push spec
    - Graceful no-nag pattern: denied/dismissed permission leaves toggle available without prompt loop

key-files:
  created:
    - apps/web/public/sw.js (overwritten — push handler now complete)
    - apps/web/src/hooks/usePushSubscription.ts
    - apps/web/src/components/PushToggle.tsx
  modified:
    - apps/web/src/lib/api.ts
    - apps/web/src/components/SessionDashboard.tsx

key-decisions:
  - "urlBase64ToUint8Array returns Uint8Array<ArrayBuffer> (explicit buffer allocation) — TypeScript strict mode rejects Uint8Array.from() because its buffer type is ArrayBufferLike which includes SharedArrayBuffer, incompatible with PushSubscriptionOptionsInit.applicationServerKey"
  - "Notification.requestPermission() called inside subscribe() which is inside onClick — satisfies browser user-gesture requirement and D-03"
  - "PushToggle placed before NotificationBell in header per UI-SPEC layout order"

patterns-established:
  - "Permission guard pattern: check Notification.permission in useEffect for initial state; call requestPermission only on explicit user interaction"
  - "Toggle blocked state: opacity-50 + disabled + aria-disabled when permissionState === denied"

requirements-completed:
  - PUSH-05

# Metrics
duration: 2min
completed: 2026-03-28
---

# Phase 9 Plan 03: Push Notification Frontend Summary

**Service worker push handler, usePushSubscription hook with permission/subscription lifecycle, and PushToggle component wired into SessionDashboard header**

## Performance

- **Duration:** ~30 min (including testing and bug-fix cycle)
- **Started:** 2026-03-28T15:18:26Z
- **Completed:** 2026-03-28T15:50:00Z
- **Tasks:** 3 of 3 (Task 3 human-verify approved)
- **Files modified:** 7 (5 plan files + 2 additional bug-fix files in 09-02)

## Accomplishments

- sw.js push event handler fills `showNotification` with title/body/icon/tag/requireInteraction from push payload
- `usePushSubscription` hook manages permission request (in user-gesture chain), PushManager subscribe/unsubscribe, and backend sync via API helpers
- `PushToggle` renders labeled toggle switch; shows "(blocked)" with opacity-50 when permission denied; hides on unsupported browsers
- SessionDashboard header updated: `[Notifications toggle] [Bell] [+ New Session]`
- `pnpm --filter @workspace/web build` passes with no TypeScript errors

## Task Commits

1. **Task 1: Fill sw.js push handler and create usePushSubscription hook with API helpers** - `6b45768` (feat)
2. **Task 2: Create PushToggle component and wire into SessionDashboard header** - `75428db` (feat)
3. **Task 3: Verify end-to-end push notification flow** - human-verify checkpoint, approved by user

**Additional bug fixes discovered during end-to-end testing:**
- `20ac07d` fix(09-03): fix PushToggle SSR hydration mismatch using mounted state
- `0ac6c19` fix(09-02): fix setState-in-render error in NotificationBell toggle
- `7fad8a8` fix(09-02): fire notification on working→idle transition, not only waiting→idle
- `14195df` feat(09-02): add notification sound via Web Audio API

## Files Created/Modified

- `apps/web/public/sw.js` - Push event handler replaced stub with full showNotification implementation
- `apps/web/src/hooks/usePushSubscription.ts` - New hook for push permission/subscription state management
- `apps/web/src/components/PushToggle.tsx` - New toggle component with permission flow and blocked state
- `apps/web/src/lib/api.ts` - Added fetchVapidPublicKey, subscribePush, unsubscribePush API helpers
- `apps/web/src/components/SessionDashboard.tsx` - Imported and placed PushToggle in header

## Decisions Made

- `urlBase64ToUint8Array` uses explicit `new ArrayBuffer` + `new Uint8Array(buffer)` pattern rather than `Uint8Array.from()` — TypeScript strict mode rejects `ArrayBufferLike` for `applicationServerKey` since `SharedArrayBuffer` is not assignable to `ArrayBuffer`
- `Notification.requestPermission()` called inside `subscribe()` callback, triggered from `onClick` — browser user-gesture chain preserved
- PushToggle hides entirely (returns null) when `'Notification' not in window` or `'serviceWorker' not in navigator`

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed Uint8Array type incompatibility with applicationServerKey**

- **Found during:** Task 2 (build verification)
- **Issue:** `Uint8Array.from()` returns `Uint8Array<ArrayBufferLike>` which TypeScript strict mode rejects for `PushSubscriptionOptionsInit.applicationServerKey` (expects `ArrayBuffer`)
- **Fix:** Rewrote `urlBase64ToUint8Array` to explicitly allocate `new ArrayBuffer` and return `Uint8Array<ArrayBuffer>`
- **Files modified:** `apps/web/src/hooks/usePushSubscription.ts`
- **Verification:** `pnpm --filter @workspace/web build` exits 0
- **Committed in:** `75428db` (Task 2 commit)

**2. [Rule 1 - Bug] Fixed PushToggle SSR hydration mismatch**

- **Found during:** Task 3 (end-to-end testing)
- **Issue:** PushToggle checked `typeof window === 'undefined'` at render time causing server HTML to differ from client, triggering React hydration error
- **Fix:** Added `mounted` state via `useState(false)` + `useEffect(() => setMounted(true))`. Component returns null until mounted
- **Files modified:** `apps/web/src/components/PushToggle.tsx`
- **Verification:** No hydration warnings; toggle renders correctly post-mount
- **Committed in:** `20ac07d` (fix commit)

**3. [Rule 1 - Bug] Fixed setState-in-render error in NotificationBell toggle**

- **Found during:** Task 3 (end-to-end testing) — in 09-02 component
- **Issue:** NotificationBell was calling setState during the render phase, triggering React warning and unstable behavior
- **Fix:** Moved state update out of render path into proper event handler
- **Files modified:** `apps/web/src/components/NotificationBell.tsx`
- **Committed in:** `0ac6c19` (fix commit)

**4. [Rule 1 - Bug] Fixed missing notification on working→idle transition**

- **Found during:** Task 3 (end-to-end testing) — in 09-02 hook
- **Issue:** useNotifications only fired on waiting→idle; the working→idle transition (Claude finishes a task) was not triggering any notification
- **Fix:** Extended transition detection to also handle working→idle as a notification-worthy event
- **Files modified:** `apps/web/src/hooks/useNotifications.ts`
- **Committed in:** `7fad8a8` (fix commit)

**5. [Rule 2 - Enhancement] Added Web Audio API notification sound**

- **Found during:** Task 3 (end-to-end testing) — in 09-02 hook
- **Issue:** Silent notifications were easy to miss when the tab was backgrounded
- **Fix:** Added subtle notification tone via Web Audio API oscillator (no external audio files required)
- **Files modified:** `apps/web/src/hooks/useNotifications.ts`
- **Committed in:** `14195df` (feat commit)

---

**Total deviations:** 5 (4 auto-fixed bugs + 1 enhancement, all discovered during end-to-end testing)
**Impact on plan:** All fixes required for correct operation. Audio enhancement improves usability for the primary use case (background tab monitoring). No scope creep.

## Issues Encountered

- SSR hydration: any Next.js App Router component reading browser APIs at render time needs a mounted guard. Applied `useState(false)` + `useEffect` pattern as the lightweight solution (vs `dynamic` with `ssr: false`).
- Notification transitions: initial 09-02 logic only covered waiting→idle; real-world testing showed working→idle is the more common "Claude finished" signal and needed inclusion.

## User Setup Required

None — no external service configuration required for this plan. VAPID keys were set up in Plan 01.

## Next Phase Readiness

Phase 09 (push-notifications) is fully complete across all three plans:
- Plan 01: Backend push infrastructure (VAPID, subscriptions table, PushService, push API routes)
- Plan 02: Notification bell UI (NotificationBell, useNotifications hook, in-browser notification log)
- Plan 03: Push subscription frontend (sw.js handler, usePushSubscription, PushToggle, header wiring)

End-to-end push notification system is operational. Ready for next milestone.

## Self-Check: PASSED

- FOUND: apps/web/public/sw.js
- FOUND: apps/web/src/hooks/usePushSubscription.ts
- FOUND: apps/web/src/components/PushToggle.tsx
- FOUND: .planning/phases/09-push-notifications/09-03-SUMMARY.md
- FOUND commit: 6b45768 (feat(09-03): fill sw.js push handler and create usePushSubscription hook)
- FOUND commit: 75428db (feat(09-03): create PushToggle component and wire into SessionDashboard header)
- FOUND commit: 20ac07d (fix(09-03): fix PushToggle SSR hydration mismatch using mounted state)
- FOUND commit: 0ac6c19 (fix(09-02): fix setState-in-render error in NotificationBell toggle)
- FOUND commit: 7fad8a8 (fix(09-02): fire notification on working→idle transition, not only waiting→idle)
- FOUND commit: 14195df (feat(09-02): add notification sound via Web Audio API)

---
*Phase: 09-push-notifications*
*Completed: 2026-03-28*
