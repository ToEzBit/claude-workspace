# Phase 9: Push and In-App Notifications - Context

**Gathered:** 2026-03-27
**Status:** Ready for planning

<domain>
## Phase Boundary

User is notified on their device when Claude needs attention while they are away from the dashboard; all notification events are also logged in-app. Push delivery uses VAPID (self-hosted, no external relay). Service worker from Phase 8 handles push events. In-app log is a bell dropdown on the dashboard with unread count and clear action.

</domain>

<decisions>
## Implementation Decisions

### Permission flow
- **D-01:** No separate soft-prompt modal/banner — the toggle switch IS the permission entry point
- **D-02:** Toggle switch lives on the main dashboard (global, not per-session, not inside the dropdown)
- **D-03:** First time toggling on → browser permission dialog fires immediately
- **D-04:** If user dismisses browser dialog → toggle stays available to enable later (no re-prompting, no nag)
- **D-05:** If browser permission is revoked via browser settings → toggle reflects off automatically (detect via `Notification.permission === 'denied'` on mount)

### Push notification content
- **D-06:** Title format: `"[session name] — [event label]"` (e.g. `"my-project — Waiting for input"`)
- **D-07:** Body copy: Claude's discretion — short, clear, action-oriented
- **D-08:** Icon: PWA app icon (`>_` terminal icon from Phase 8)
- **D-09:** All notifications auto-dismiss (`requireInteraction: false`) — no persistent lock-screen notifications

### Notification bell + log UI
- **D-10:** Bell icon lives in the dashboard header (not in SessionHeader) — always visible regardless of which session is open
- **D-11:** Clicking bell opens a dropdown panel below the icon (GitHub-style)
- **D-12:** Each log entry shows: session name + event + timestamp — no status badge color
- **D-13:** Toggle switch placement: on dashboard itself, outside the dropdown — always accessible

### Notification filtering
- **D-14:** `idle` push: only after `waiting for input` transition — skip idle transitions that occur mid-conversation without prior waiting state
- **D-15:** `waiting for input` push: once per event — no repeat even if state persists for minutes
- **D-16:** Push always sent regardless of whether browser tab is focused — user sees status badge in dashboard anyway, duplicate info is acceptable
- **D-17:** In-app log records: `waiting for input`, `idle` (post-waiting only), `closed` (unexpected exit) — matches push events exactly; `working` transitions are not logged

### Claude's Discretion
- Body copy text for each notification type
- Exact layout and styling of bell dropdown panel
- Unread count badge positioning on bell icon
- How to detect "idle after waiting" state transition in SessionManager (tracking prior status)
- VAPID key generation script and storage location (SQLite vs .env)

</decisions>

<specifics>
## Specific Ideas

- Toggle switch on dashboard is the only affordance — no modal, no explainer banner, no value-prop copy
- Notification click behavior (navigate to session) is explicitly deferred to v1.2 (PUSH-07)
- Per-notification-type toggles (waiting/idle/error independently) are deferred to v1.2 (PUSH-08)
- iOS push behavior needs empirical testing on real device (simulators don't support push) — noted as known risk in STATE.md

</specifics>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Requirements
- `.planning/REQUIREMENTS.md` §Push Notifications — PUSH-01 through PUSH-06 definitions
- `.planning/REQUIREMENTS.md` §In-App Notifications — NOTIF-01, NOTIF-02, NOTIF-03 definitions
- `.planning/ROADMAP.md` §Phase 9 — Success criteria (7 criteria including tab-closed delivery, toggle flow, bell log)

### Out of scope (read to avoid scope creep)
- `.planning/REQUIREMENTS.md` §Future Requirements — PUSH-07 (click→navigate), PUSH-08 (per-type toggles) are v1.2

### Phase 8 handoff (SW stub left for this phase)
- `.planning/phases/08-pwa-installability/8-CONTEXT.md` — D-11: SW push event handler stub left empty for Phase 9 to fill

### Existing backend integration points
- `apps/api/src/session-manager.ts` — `setStatus()` is where push notifications must be triggered; `statusListeners` Set is the existing broadcast mechanism
- `apps/api/src/app.ts` — `buildApp()` wires SessionManager + SessionStore; push service must be injected here
- `apps/api/src/db.ts` — SQLite singleton; push subscriptions table goes here
- `apps/api/src/session-store.ts` — Pattern for data-access layer; push subscription store should follow same pattern

### Existing frontend integration points
- `apps/web/src/components/SessionDashboard.tsx` — Bell icon + toggle switch go here (dashboard header area)
- `apps/web/src/components/SessionHeader.tsx` — Bell does NOT go here (dashboard-level, not session-level)
- `apps/web/public/sw.js` — Push event handler stub lives here (filled in this phase)

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `SessionManager.setStatus()`: already fires `statusListeners` Set — push notification hook can be added here without structural changes
- `SessionStore` (session-store.ts): data-access pattern to follow for `PushSubscriptionStore`
- `getDb()` (db.ts): SQLite singleton — add `push_subscriptions` table in same migration pattern
- shadcn/ui `Button`, `Badge` components available — use for bell icon button and unread count badge
- Lucide React (`lucide-react ^1.6.0`) — `Bell` and `BellOff` icons available for toggle state

### Established Patterns
- `'use client'` + `useEffect` for browser-only APIs (SW registration in `ServiceWorkerRegistrar.tsx`) — same pattern for push subscription management
- Optional constructor injection (`SessionStore` injected into `SessionManager`) — inject push service the same way for testability
- localStorage for persistent UI state (`ios-install-banner-dismissed`) — use for bell dropdown state if needed

### Integration Points
- `apps/api/src/app.ts`: inject `PushService` into `SessionManager` (or pass as callback to `setStatus`)
- `apps/web/public/sw.js`: fill in `push` event handler stub with `showNotification()` call
- `apps/web/src/components/SessionDashboard.tsx`: add bell icon + toggle to header row; dropdown anchors to bell

</code_context>

<deferred>
## Deferred Ideas

- Notification click → navigate to session (PUSH-07) — v1.2 backlog
- Per-notification-type toggles (waiting/idle/error independently, PUSH-08) — v1.2 backlog
- Offline support / background sync — v1.2 (Serwist + Turbopack compatibility needed)

</deferred>

---

*Phase: 09-push-notifications*
*Context gathered: 2026-03-27*
