# Roadmap: Claude Code Web Manager

## Milestones

- ✅ **v1.0 MVP** — Phases 1–6 (shipped 2026-03-26)
- 🔄 **v1.1 Persistence & Notifications** — Phases 7–9 (active)

## Phases

<details>
<summary>✅ v1.0 MVP (Phases 1–6) — SHIPPED 2026-03-26</summary>

- [x] Phase 1: Foundation (4/4 plans) — completed 2026-03-24
- [x] Phase 2: Terminal Pane (2/2 plans) — completed 2026-03-26
- [x] Phase 3: Dashboard and Status (5/5 plans) — completed 2026-03-26
- [x] Phase 4: UX Polish (3/3 plans) — completed 2026-03-26
- [x] Phase 5: UX Fixes (1/1 plan) — completed 2026-03-26
- [x] Phase 6: Codebase Cleanup (1/1 plan) — completed 2026-03-26

Full details: `.planning/milestones/v1.0-ROADMAP.md`

</details>

### v1.1 Persistence & Notifications

- [x] **Phase 7: Session Persistence** — Sessions survive server restart; history replay and reopen after restart (completed 2026-03-27)
- [x] **Phase 8: PWA Installability** — App installable to home screen; service worker active and push-ready (completed 2026-03-27)
- [x] **Phase 9: Push and In-App Notifications** — Push notifications on status transitions; in-app notification log and toggle (completed 2026-03-28)

## Phase Details

### Phase 7: Session Persistence
**Goal**: Sessions survive server restart — users never return to a blank dashboard
**Depends on**: Nothing (self-contained backend addition)
**Requirements**: PERSIST-01, PERSIST-02, PERSIST-03
**Success Criteria** (what must be TRUE):
  1. After `kill && npm start`, all previously active sessions appear in the dashboard as "closed"
  2. User can click a closed session and replay its terminal history exactly as it appeared before restart
  3. User can click "Reopen" on a closed persisted session and a new live PTY session spawns with the same name, cwd, and CLI flags
  4. Server restart does not corrupt session data — ANSI escape sequences render correctly in history replay after restart
**Plans**: 3 plans

Plans:
- [x] 07-01-PLAN.md — Install better-sqlite3, create db.ts singleton and SessionStore data-access layer with unit tests
- [x] 07-02-PLAN.md — Integrate SessionStore into SessionManager: conversationId, upsert on state changes, flush on close, --resume on reopen
- [x] 07-03-PLAN.md — Wire startup load, SIGTERM flush, and lazy output route into app.ts / index.ts / sessions.ts

### Phase 8: PWA Installability
**Goal**: App is installable to the device home screen with an active service worker ready for push
**Depends on**: Phase 7
**Requirements**: PWA-01, PWA-02, PWA-03
**Success Criteria** (what must be TRUE):
  1. Chrome shows the "Install app" prompt (or address bar install icon) when visiting the dashboard
  2. Safari on iOS shows "Add to Home Screen" and the installed app opens in standalone mode (no browser chrome)
  3. Lighthouse PWA audit reports the app as installable with a passing score
  4. Service worker is registered, active, and visible in Chrome DevTools > Application > Service Workers
**Plans**: 2 plans

Plans:
- [x] 08-01-PLAN.md — Create PWA manifest, service worker, icons, SW registration, and next.config.ts headers
- [x] 08-02-PLAN.md — Create Install button (Chrome/Edge), iOS install banner, and wire into dashboard

### Phase 9: Push and In-App Notifications
**Goal**: User is notified on their device when Claude needs attention while they are away from the dashboard; all notification events are also logged in-app
**Depends on**: Phase 8 (service worker from Phase 8 handles push events)
**Requirements**: PUSH-01, PUSH-02, PUSH-03, PUSH-04, PUSH-05, PUSH-06, NOTIF-01, NOTIF-02, NOTIF-03
**Success Criteria** (what must be TRUE):
  1. When a session transitions to "waiting for input", the user's device receives a push notification within a few seconds — even when the browser tab is closed
  2. When a session transitions to "idle" (work complete), the user receives a push notification
  3. When a session exits unexpectedly (crash), the user receives a push notification
  4. User enables notifications via an in-app toggle that explains the value proposition before the native browser permission dialog appears — no browser-level permanent denial from an unexpected prompt
  5. User can disable notifications via the same toggle; disabling stops all future push deliveries
  6. Revoking browser notification permission automatically removes the stale subscription from storage — no accumulation of dead subscriptions
  7. Dashboard shows a notification bell icon with an unread count; user can open the notification log, review past status change events, and clear the history
**Plans**: 3 plans

Plans:
- [x] 09-01-PLAN.md — Backend push infrastructure: VAPID keys, subscription store, PushService, push routes, SessionManager integration
- [x] 09-02-PLAN.md — In-app notification bell UI: useNotificationLog hook, NotificationBell component, transition detection in SessionDashboard
- [x] 09-03-PLAN.md — Frontend push toggle + SW handler: sw.js push handler, usePushSubscription hook, PushToggle component, end-to-end verification

## Progress

| Phase | Milestone | Plans Complete | Status | Completed |
|-------|-----------|----------------|--------|-----------|
| 1. Foundation | v1.0 | 4/4 | Complete | 2026-03-24 |
| 2. Terminal Pane | v1.0 | 2/2 | Complete | 2026-03-26 |
| 3. Dashboard and Status | v1.0 | 5/5 | Complete | 2026-03-26 |
| 4. UX Polish | v1.0 | 3/3 | Complete | 2026-03-26 |
| 5. UX Fixes | v1.0 | 1/1 | Complete | 2026-03-26 |
| 6. Codebase Cleanup | v1.0 | 1/1 | Complete | 2026-03-26 |
| 7. Session Persistence | v1.1 | 3/3 | Complete   | 2026-03-27 |
| 8. PWA Installability | v1.1 | 2/2 | Complete   | 2026-03-27 |
| 9. Push and In-App Notifications | v1.1 | 3/3 | Complete   | 2026-03-28 |
