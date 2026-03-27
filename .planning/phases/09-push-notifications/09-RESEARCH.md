# Phase 9: Push and In-App Notifications - Research

**Researched:** 2026-03-27
**Domain:** Web Push API / VAPID / Service Worker Notifications / In-App Notification State
**Confidence:** HIGH

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Permission flow**
- D-01: No separate soft-prompt modal/banner — the toggle switch IS the permission entry point
- D-02: Toggle switch lives on the main dashboard (global, not per-session, not inside the dropdown)
- D-03: First time toggling on → browser permission dialog fires immediately
- D-04: If user dismisses browser dialog → toggle stays available to enable later (no re-prompting, no nag)
- D-05: If browser permission is revoked via browser settings → toggle reflects off automatically (detect via `Notification.permission === 'denied'` on mount)

**Push notification content**
- D-06: Title format: `"[session name] — [event label]"` (e.g. `"my-project — Waiting for input"`)
- D-07: Body copy: Claude's discretion — short, clear, action-oriented
- D-08: Icon: PWA app icon (`>_` terminal icon from Phase 8)
- D-09: All notifications auto-dismiss (`requireInteraction: false`) — no persistent lock-screen notifications

**Notification bell + log UI**
- D-10: Bell icon lives in the dashboard header (not in SessionHeader) — always visible regardless of which session is open
- D-11: Clicking bell opens a dropdown panel below the icon (GitHub-style)
- D-12: Each log entry shows: session name + event + timestamp — no status badge color
- D-13: Toggle switch placement: on dashboard itself, outside the dropdown — always accessible

**Notification filtering**
- D-14: `idle` push: only after `waiting for input` transition — skip idle transitions that occur mid-conversation without prior waiting state
- D-15: `waiting for input` push: once per event — no repeat even if state persists for minutes
- D-16: Push always sent regardless of whether browser tab is focused — duplicate info acceptable
- D-17: In-app log records: `waiting for input`, `idle` (post-waiting only), `closed` (unexpected exit) — `working` transitions are not logged

### Claude's Discretion
- Body copy text for each notification type
- Exact layout and styling of bell dropdown panel
- Unread count badge positioning on bell icon
- How to detect "idle after waiting" state transition in SessionManager (tracking prior status)
- VAPID key generation script and storage location (SQLite vs .env)

### Deferred Ideas (OUT OF SCOPE)
- Notification click → navigate to session (PUSH-07) — v1.2 backlog
- Per-notification-type toggles (waiting/idle/error independently, PUSH-08) — v1.2 backlog
- Offline support / background sync — v1.2 (Serwist + Turbopack compatibility needed)
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| PUSH-01 | VAPID key pair generated; push subscriptions stored in SQLite, survive server restart | VAPID key generation via `web-push` library; `push_subscriptions` table in existing SQLite via `db.ts` schema extension |
| PUSH-02 | Push notification on "waiting for input" transition | `setStatus()` hook in `session-manager.ts`; web-push `sendNotification()` call |
| PUSH-03 | Push notification on "idle" (work complete) — only after prior waiting state | Prior-status tracker on `SessionRecord`; filter in `setStatus()` hook |
| PUSH-04 | Push notification on unexpected session exit (crash/error) | `ptyProcess.onExit()` already calls `setStatus(record, 'closed')` — hook there |
| PUSH-05 | Toggle to enable/disable push; toggle IS the permission prompt entry point | `Notification.requestPermission()` called on toggle-on; permission state read on mount |
| PUSH-06 | Stale subscriptions auto-deleted when push service returns 410/404 | `sendNotification()` error handler; delete row from `push_subscriptions` on 410/404 |
| NOTIF-01 | Bell icon in dashboard header with unread count badge | Lucide `Bell` icon + shadcn `Badge`; count in Zustand or React state |
| NOTIF-02 | Notification log dropdown: session name + event + timestamp | In-memory or localStorage list; GitHub-style dropdown pattern |
| NOTIF-03 | User can clear notification history | Clear action empties the log array; unread count resets to 0 |
</phase_requirements>

---

## Summary

Phase 9 adds the full Web Push notification pipeline: VAPID key management, subscription storage, server-side push delivery, service worker display, and a client-side notification log UI. The architecture spans three layers: (1) a `PushService` class on the Fastify backend that holds the VAPID config, stores subscriptions in SQLite, and calls `web-push` when `SessionManager.setStatus()` fires; (2) a fill-in of the service worker push stub to call `showNotification()`; and (3) frontend components (push toggle + notification bell + dropdown log) added to the existing `SessionDashboard` header row.

The critical constraint from Phase 8 is that iOS push only works when the app is installed as a PWA to the Home Screen — which Phase 8 already enables. The Phase 8 service worker stub at `apps/web/public/sw.js` is intentionally empty for the push handler; this phase fills it in. VAPID keys must be generated once and persisted (SQLite or `.env`) before any subscription can be created — regeneration silently invalidates all stored subscriptions with no recovery path.

The `web-push` npm package (v3.6.7, last published Jan 2024) is the ecosystem standard for Node.js VAPID push. It ships `@types/web-push` types (v3.6.4). The browser-side API (`PushManager.subscribe()`, `Notification.requestPermission()`, `showNotification()`) is stable across all evergreen browsers. iOS requires the app to be installed as a standalone PWA (iOS 16.4+).

**Primary recommendation:** Install `web-push` + `@types/web-push` on the API; store VAPID keys in SQLite (same singleton as sessions, consistent with project pattern); inject `PushService` into `SessionManager` via optional constructor parameter (matches `SessionStore` injection pattern already established).

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| web-push | 3.6.7 | VAPID signing, push payload encryption, sendNotification | Official web-push-libs org; standard for Node.js VAPID push; ships TypeScript types via @types/web-push |
| @types/web-push | 3.6.4 | TypeScript types for web-push | Separate DefinitelyTyped package; required since web-push ships no bundled types |

### Supporting (no new installs — already in project)
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| better-sqlite3 | 12.8.0 | VAPID key storage + push_subscriptions table | Already in API; extend schema in `db.ts` `initSchema()` |
| lucide-react | ^1.6.0 | Bell / BellOff icons | Already in web; `Bell` and `BellOff` available |
| shadcn/ui Button, Badge | installed | Toggle button, unread count badge | Already in web |
| zustand | ^5.0.12 | Notification log state (in-app) | Already in web; notification list fits naturally as a flat store slice |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| web-push (Node.js) | Firebase FCM, OneSignal | External relay, no self-hosted VAPID — explicitly out of scope per REQUIREMENTS.md |
| SQLite for VAPID keys | .env file | .env is acceptable; SQLite is consistent with existing project pattern. Both are in-scope per Claude's Discretion |

**Installation (new packages only):**
```bash
pnpm --filter @workspace/api add web-push
pnpm --filter @workspace/api add -D @types/web-push
```

**Version verification (confirmed against npm registry 2026-03-27):**
- `web-push`: 3.6.7 (published 2024-01-16)
- `@types/web-push`: 3.6.4

---

## Architecture Patterns

### Recommended Project Structure (new files only)
```
apps/api/src/
├── push-service.ts          # PushService class: VAPID config, sendPush(), stale-sub cleanup
├── push-subscription-store.ts  # PushSubscriptionStore: SQLite CRUD for subscriptions
├── routes/push.ts           # POST /push/subscribe, DELETE /push/subscribe

apps/web/src/
├── components/NotificationBell.tsx    # Bell icon + unread badge + dropdown panel
├── components/PushToggle.tsx          # Enable/disable toggle + permission flow
├── hooks/useNotificationLog.ts        # Zustand-backed notification log (add, clear, unread)
├── hooks/usePushSubscription.ts       # subscribe/unsubscribe, permission detection
```

### Pattern 1: PushService — Optional Injection into SessionManager
**What:** `PushService` is constructed with VAPID details and a `PushSubscriptionStore`; it is injected into `SessionManager` via an optional constructor param, matching the existing `SessionStore` pattern.
**When to use:** Always — keeps SessionManager testable without a push service.
```typescript
// Source: established project pattern (session-store injection in session-manager.ts)
export class SessionManager {
  constructor(
    private store?: SessionStore,
    private pushService?: PushService,  // Phase 9 addition
  ) {}

  setStatus(idOrRecord: SessionRecord | string, status: SessionStatus): void {
    // ... existing logic ...
    // Fire push hook after broadcasting to listeners
    this.pushService?.onStatusChange(record, previousStatus, status)
  }
}
```

### Pattern 2: Prior-Status Tracking for D-14 (idle only after waiting)
**What:** Each `SessionRecord` carries a `previousStatus` field. `setStatus()` captures the old status before overwriting. `PushService.onStatusChange()` receives both and applies the D-14 filter.
**When to use:** Required for PUSH-03 correct behavior — an idle transition only sends a push if the record's previous status was `'waiting for input'`.
```typescript
// Source: pattern derived from existing setStatus() logic
onStatusChange(record: SessionRecord, from: SessionStatus, to: SessionStatus): void {
  if (to === 'waiting for input') {
    this.sendPush(record, 'Waiting for input', 'Claude needs your approval to continue.')
  } else if (to === 'idle' && from === 'waiting for input') {
    this.sendPush(record, 'Task complete', 'Claude finished and is ready for your next message.')
  } else if (to === 'closed') {
    this.sendPush(record, 'Session closed', 'The session exited unexpectedly.')
  }
}
```

### Pattern 3: VAPID Keys in SQLite (Claude's Discretion)
**What:** Store `vapid_public_key` and `vapid_private_key` as rows in a `config` key-value table in the existing SQLite DB. `PushService.initialize()` reads them on startup; if absent, generates and persists them.
**When to use:** Consistent with project's SQLite-first approach; keys survive server restarts without `.env` management.
```typescript
// Source: derived from db.ts initSchema() pattern
db.exec(`
  CREATE TABLE IF NOT EXISTS config (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`)
```

### Pattern 4: Service Worker Push Handler (fill in sw.js stub)
**What:** The existing stub at `apps/web/public/sw.js` receives `push` events. Parse JSON payload, call `showNotification()`.
**When to use:** Always — fills the Phase 8 stub.
```javascript
// Source: MDN ServiceWorkerRegistration.showNotification() docs
self.addEventListener('push', (event) => {
  const data = event.data?.json() ?? {}
  event.waitUntil(
    self.registration.showNotification(data.title ?? 'Claude Code', {
      body: data.body ?? '',
      icon: '/icons/icon-192.png',
      tag: data.sessionId,        // prevents duplicate notifications per session
      requireInteraction: false,  // D-09: auto-dismiss
      data: { sessionId: data.sessionId },
    })
  )
})
```

### Pattern 5: Frontend Subscription Flow (usePushSubscription hook)
**What:** A `'use client'` hook that reads permission state on mount (D-05), calls `PushManager.subscribe()` on toggle-on, and POSTs the subscription JSON to the backend.
**When to use:** Used by `PushToggle` component.
```typescript
// Source: MDN PushManager.subscribe() + web.dev push notifications guide
const applicationServerKey = urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
const subscription = await registration.pushManager.subscribe({
  userVisibleOnly: true,   // required — Chrome/Edge reject if absent
  applicationServerKey,
})
await fetch('/push/subscribe', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(subscription.toJSON()),
})
```

### Pattern 6: VAPID Key Conversion Utility (urlBase64ToUint8Array)
**What:** The browser `applicationServerKey` parameter requires a `Uint8Array`, but VAPID keys are URL-safe Base64 strings.
**When to use:** In the frontend `usePushSubscription` hook before calling `subscribe()`.
```typescript
// Source: web.dev push notifications guide (standard snippet, reproduced in many official examples)
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = atob(base64)
  return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)))
}
```

### Pattern 7: Stale Subscription Cleanup (PUSH-06)
**What:** When `sendNotification()` rejects with `statusCode` 404 or 410, delete the subscription from SQLite.
**When to use:** In every `sendPush()` call in `PushService`.
```typescript
// Source: web-push README + pushpad.xyz HTTP status explanation
try {
  await webpush.sendNotification(subscription, payload)
} catch (err: unknown) {
  const statusCode = (err as { statusCode?: number }).statusCode
  if (statusCode === 404 || statusCode === 410) {
    this.subscriptionStore.delete(subscription.endpoint)
  }
}
```

### Pattern 8: Notification Bell — In-App Log State
**What:** A Zustand slice (or local React state in `SessionDashboard`) holds an array of `NotificationEntry` objects. The frontend polls session status via the existing 2-second interval; when a status transition matches the log criteria (D-17), an entry is appended. Unread count is entries added since last bell open.
**When to use:** Simplest approach — no extra WebSocket message type needed, reuses existing polling.

Alternative if polling latency is unacceptable: add a `notification` server message type to the existing WS protocol and push from backend. This is LOW confidence as a needed change; polling at 2s is likely sufficient for a bell log.

### Anti-Patterns to Avoid
- **Calling `Notification.requestPermission()` outside a user gesture:** Browsers (including Safari iOS) require the call to occur synchronously inside a click/touch handler. Place it directly in the toggle's `onClick` callback, not in a `useEffect`.
- **Regenerating VAPID keys:** Regeneration silently invalidates all existing subscriptions. Generate once, store, never regenerate unless all subscriptions are also deleted.
- **Sending push without `event.waitUntil()`:** The service worker will terminate mid-delivery. Always wrap `showNotification()` in `event.waitUntil()`.
- **Missing `tag` on showNotification:** Without `tag`, Chrome delivers a separate notification for every push. Set `tag: sessionId` to coalesce duplicates per session.
- **Calling `PushManager.subscribe()` before SW is `ready`:** Use `navigator.serviceWorker.ready` (returns a Promise) before calling `subscribe()`.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| VAPID signing + payload encryption | Manual ECDH + AES-GCM + JWT | `web-push` sendNotification() | RFC 8030/8291/8292 compliance; browser push services reject non-conformant messages silently |
| Base64url VAPID key generation | Custom crypto code | `webpush.generateVAPIDKeys()` | Returns correctly formatted URL-safe Base64 that browsers accept as applicationServerKey |
| Push subscription serialization | Manual buffer extraction | `subscription.toJSON()` | PushSubscription.toJSON() returns endpoint + keys.p256dh + keys.auth in the format web-push expects |

**Key insight:** Push encryption is non-trivial (three separate RFCs); any hand-rolled implementation has silent failure modes where the push service accepts the request but the browser silently discards the message.

---

## Common Pitfalls

### Pitfall 1: VAPID Key Regeneration Breaks All Subscriptions
**What goes wrong:** Developer regenerates VAPID keys (e.g., to test key generation, or because keys were "lost"). All stored subscriptions become invalid. Push calls return 403. No error visible to the user.
**Why it happens:** The browser pairs its stored subscription cryptographic material with the server's public key. New keys = new key pair = browser rejects the signed JWT.
**How to avoid:** Generate keys exactly once. Store immediately in SQLite (or `.env`). Add a guard in `PushService.initialize()` that returns early if keys already exist.
**Warning signs:** All `sendNotification()` calls return 403 after a server restart.

### Pitfall 2: iOS Push Only Works in Installed PWA
**What goes wrong:** Push notifications never arrive on iOS despite correct VAPID setup and visible subscription.
**Why it happens:** iOS Safari does not support Web Push in the browser tab. Push only works in apps installed to the Home Screen (iOS 16.4+, standalone display mode).
**How to avoid:** Phase 8 already enables installation. Document in UI that push requires Home Screen installation on iOS. This is a known platform constraint, not a bug.
**Warning signs:** Push works on desktop/Android Chrome but never on iOS Safari browser tab.

### Pitfall 3: `userVisibleOnly: false` Rejected by Chrome/Edge
**What goes wrong:** `pushManager.subscribe()` throws `DOMException: Chrome currently only supports the Push API for subscriptions that will result in user-visible messages`.
**Why it happens:** Chrome and Edge require `userVisibleOnly: true`. The parameter was meant to be optional per the spec but in practice is mandatory.
**How to avoid:** Always pass `{ userVisibleOnly: true, applicationServerKey }` — never omit `userVisibleOnly`.

### Pitfall 4: Permission Prompt Not in User Gesture
**What goes wrong:** `Notification.requestPermission()` is called in a `useEffect` or timer, not inside a click handler. The call is silently ignored or the permission UI is suppressed.
**Why it happens:** Browsers require permission prompts to be triggered by a user gesture (click/tap).
**How to avoid:** Call `requestPermission()` directly inside the toggle's `onClick` synchronously. Do not `await` any async work before the call — this can break the gesture chain in some browsers.

### Pitfall 5: `event.waitUntil()` Not Called in Push Handler
**What goes wrong:** Service worker terminates before `showNotification()` completes. Notification never appears, especially on mobile where SW lifetime is aggressively managed.
**Why it happens:** Service workers have a short lifetime and are terminated when idle. Without `waitUntil`, the browser can terminate the SW before async work finishes.
**How to avoid:** Always wrap async work in `event.waitUntil(promise)` inside the push event handler.

### Pitfall 6: Stale Subscriptions Accumulate (PUSH-06)
**What goes wrong:** User revokes push permission in browser settings. Backend keeps sending to the dead endpoint. Push service returns 410 repeatedly. If not cleaned up, database grows unbounded.
**Why it happens:** The browser doesn't notify the server when permission is revoked. The server only learns on the next push attempt via the 410 response.
**How to avoid:** In `sendPush()`, catch errors and delete subscription row on `statusCode === 410 || statusCode === 404`.

### Pitfall 7: Toggle State Desync After Browser Permission Change
**What goes wrong:** User enables push via toggle, then revokes permission in browser settings. Toggle still shows "on". On next push attempt, subscription call fails or permission check shows "denied".
**Why it happens:** The app doesn't monitor permission state changes in real-time.
**How to avoid:** On component mount, read `Notification.permission`. If `'denied'` or `'default'` but toggle was "on", reset to off (D-05). Optionally use `navigator.permissions.query({ name: 'notifications' })` with a `change` listener for real-time detection.

---

## Code Examples

Verified patterns from official sources:

### VAPID Keys Generation (backend, run once)
```typescript
// Source: web-push npm README (web-push-libs/web-push)
import webpush from 'web-push'
const keys = webpush.generateVAPIDKeys()
// { publicKey: 'BEl62i...', privateKey: 'xxx...' }
```

### setVapidDetails (backend initialization)
```typescript
// Source: web-push npm README
webpush.setVapidDetails(
  'mailto:admin@localhost',   // subject: mailto: or https: URL
  vapidPublicKey,
  vapidPrivateKey,
)
```

### sendNotification (backend)
```typescript
// Source: web-push npm README
const payload = JSON.stringify({ title, body, sessionId })
await webpush.sendNotification(pushSubscription, payload)
// pushSubscription shape: { endpoint, keys: { p256dh, auth } }
```

### PushManager.subscribe (frontend)
```typescript
// Source: MDN PushManager.subscribe()
const reg = await navigator.serviceWorker.ready
const sub = await reg.pushManager.subscribe({
  userVisibleOnly: true,
  applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
})
```

### Notification.permission check on mount (D-05)
```typescript
// Source: MDN Notifications API
useEffect(() => {
  if (Notification.permission === 'denied' || Notification.permission === 'default') {
    setPushEnabled(false)
  }
}, [])
```

### showNotification in service worker (fills Phase 8 stub)
```javascript
// Source: MDN ServiceWorkerRegistration.showNotification()
self.addEventListener('push', (event) => {
  const { title, body, sessionId } = event.data?.json() ?? {}
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/icons/icon-192.png',
      tag: sessionId,
      requireInteraction: false,
    })
  )
})
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Firebase Cloud Messaging for web push | Self-hosted VAPID (RFC 8292) | ~2017 when browsers adopted Web Push standard | No external dependency; FCM still works but unnecessary for simple cases |
| `Notification.requestPermission(callback)` | `Notification.requestPermission()` Promise-based | Chrome 46+ | Callback form still works but deprecated; use Promise form |
| `applicationServerKey` as raw Uint8Array | `applicationServerKey` as URL-safe Base64 string | Always accepted both | web-push's `generateVAPIDKeys()` returns Base64 string; convert client-side with `urlBase64ToUint8Array()` |

**Deprecated/outdated:**
- `xpush` and legacy push libraries: replaced by `web-push` as the standard
- Callback form of `Notification.requestPermission(callback)`: use Promise form

---

## Open Questions

1. **VAPID key storage: SQLite vs .env**
   - What we know: Both work; .env is the conventional choice for secrets; SQLite is consistent with the project's existing data pattern; CONTEXT.md leaves this to Claude's Discretion
   - What's unclear: Neither introduces a security risk for a personal single-user local tool
   - Recommendation: Use SQLite with a `config` key-value table — avoids `.env` file management overhead and is consistent with how sessions are stored. Add a `scripts/generate-vapid.ts` script that populates the table if empty.

2. **In-app notification log state location: Zustand vs localStorage**
   - What we know: Zustand is already used for session state; localStorage is used for the iOS banner dismissal; the log should survive page refresh per typical bell behavior
   - What's unclear: Whether the log needs to survive a full page reload (localStorage) or can be reset on page load (Zustand ephemeral)
   - Recommendation: Store in Zustand with a `useEffect` that persists to localStorage on change. On mount, rehydrate from localStorage. This matches the `ios-install-banner-dismissed` pattern already in the codebase.

3. **Bell log data source: frontend-only vs synced from backend**
   - What we know: The backend fires `statusListeners` for all status changes; the frontend polls every 2s; notifications should match push events (D-17)
   - What's unclear: Whether push events fired while the tab is closed should appear in the log when the tab reopens
   - Recommendation: Log entries are frontend-only, appended during the current browser session when status transitions are observed. Entries for events missed while tab was closed do not appear (acceptable for a personal tool).

---

## Validation Architecture

nyquist_validation is enabled in .planning/config.json.

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 4.x |
| Config file | `apps/api/vitest.config.ts` / `apps/web/vitest.config.ts` (inferred from existing test files) |
| Quick run command (API) | `pnpm --filter @workspace/api test` |
| Quick run command (Web) | `pnpm --filter @workspace/web test` |
| Full suite command | `pnpm turbo test` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| PUSH-01 | PushSubscriptionStore: upsert, load, delete subscriptions; VAPID keys persisted in config table | unit | `pnpm --filter @workspace/api test -- push-subscription-store` | ❌ Wave 0 |
| PUSH-02 | PushService.onStatusChange fires sendNotification on 'waiting for input' | unit (mock web-push) | `pnpm --filter @workspace/api test -- push-service` | ❌ Wave 0 |
| PUSH-03 | PushService sends 'idle' push only when previous status was 'waiting for input' | unit (mock web-push) | `pnpm --filter @workspace/api test -- push-service` | ❌ Wave 0 |
| PUSH-04 | PushService sends 'closed' push on unexpected exit | unit (mock web-push) | `pnpm --filter @workspace/api test -- push-service` | ❌ Wave 0 |
| PUSH-05 | Toggle enables push: permission granted → subscribe() called → POST /push/subscribe | manual (requires browser permission UI) | N/A — manual only | N/A |
| PUSH-06 | 410/404 response deletes stale subscription from store | unit | `pnpm --filter @workspace/api test -- push-service` | ❌ Wave 0 |
| NOTIF-01 | Bell icon unread count increments when notification log entry added | unit (React Testing Library) | `pnpm --filter @workspace/web test -- NotificationBell` | ❌ Wave 0 |
| NOTIF-02 | Notification log shows session name + event + timestamp entries | unit (React Testing Library) | `pnpm --filter @workspace/web test -- NotificationBell` | ❌ Wave 0 |
| NOTIF-03 | Clear action resets log to empty and unread count to 0 | unit (React Testing Library) | `pnpm --filter @workspace/web test -- NotificationBell` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `pnpm --filter @workspace/api test` (API tasks) or `pnpm --filter @workspace/web test` (web tasks)
- **Per wave merge:** `pnpm turbo test`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `apps/api/src/__tests__/push-subscription-store.test.ts` — covers PUSH-01
- [ ] `apps/api/src/__tests__/push-service.test.ts` — covers PUSH-02, PUSH-03, PUSH-04, PUSH-06
- [ ] `apps/web/src/__tests__/NotificationBell.test.tsx` — covers NOTIF-01, NOTIF-02, NOTIF-03

---

## Sources

### Primary (HIGH confidence)
- MDN Web API docs — `PushManager.subscribe()`, `ServiceWorkerRegistration.showNotification()`, `Notification.permission`, `Push API` — verified 2026-03-27
- web-push npm README (github.com/web-push-libs/web-push) — `generateVAPIDKeys()`, `setVapidDetails()`, `sendNotification()` API signatures — verified 2026-03-27
- CONTEXT.md (phase 9) — locked decisions D-01 through D-17
- Existing codebase: `session-manager.ts`, `session-store.ts`, `db.ts`, `app.ts`, `sw.js`, `SessionDashboard.tsx` — integration points verified by direct file reads

### Secondary (MEDIUM confidence)
- web.dev push notifications guide — subscription flow, `urlBase64ToUint8Array` pattern — multiple consistent sources
- pushpad.xyz — 410/404 status code semantics for stale subscriptions — consistent with web-push README error behavior
- pwa.io, Apple Developer docs — iOS 16.4+ Web Push requirements (standalone PWA only) — multiple consistent sources

### Tertiary (LOW confidence)
- npm view web-push (registry query) — version 3.6.7, published 2024-01-16 — directly verified against npm registry

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — `web-push` v3.6.7 verified against npm registry; `@types/web-push` v3.6.4 verified
- Architecture: HIGH — Integration points verified by direct codebase reads; patterns match established project conventions
- Push API browser behavior: HIGH — Verified against MDN official docs
- iOS specifics: MEDIUM — Multiple consistent third-party sources; empirical device testing remains a known risk (STATE.md)
- Pitfalls: HIGH — Verified against MDN, web-push README, and browser behavior documentation

**Research date:** 2026-03-27
**Valid until:** 2026-04-27 (stable spec; web-push package is slow-moving)
