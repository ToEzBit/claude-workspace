# Architecture Research

**Domain:** Web-based PTY terminal session manager — v1.1 Persistence & Notifications
**Researched:** 2026-03-26
**Confidence:** HIGH — Next.js PWA docs (official, verified 2026-03-25), node:sqlite Node 22 LTS docs, better-sqlite3 maintainer discussion, web-push GitHub repo, existing v1.0 codebase examined directly

---

## What Changed from v1.0

v1.0 established a clean in-memory architecture: `SessionManager` holds a `Map<string, SessionRecord>`, PTY output streams via WebSocket, and status propagates through hook routes and PTY pattern matching.

v1.1 adds three capabilities that each touch a different layer:

| Capability | Layer Changed | New Components |
|------------|--------------|----------------|
| Session Persistence | Backend: `SessionManager` + new `PersistenceStore` | `persistence-store.ts`, SQLite db file |
| PWA / installable | Frontend: `apps/web` build config + public assets | `app/manifest.ts`, `public/sw.js`, `next.config.ts` headers |
| Web Push notifications | Backend: new `PushService` + new REST routes; Frontend: subscription registration | `push-service.ts`, `routes/push.ts`, `public/sw.js` push handler |

---

## Updated System Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                            Browser (Next.js PWA)                         │
│                                                                           │
│  ┌──────────────────┐  ┌────────────────────────────┐  ┌──────────────┐  │
│  │  Session List UI  │  │  Terminal Pane (xterm.js)  │  │ Notif Toggle │  │
│  └────────┬─────────┘  └───────────┬────────────────┘  └──────┬───────┘  │
│           │ REST (CRUD)             │ WebSocket                │ REST     │
│           │                        │                  (sub/unsub)        │
├───────────┼────────────────────────┼──────────────────────────┼──────────┤
│                              Fastify Server                               │
│                                                                           │
│  ┌──────────────────────────────────────────────────────────────────┐    │
│  │                       Session Manager                             │    │
│  │  Map<sessionId, SessionRecord>                                    │    │
│  │  - create / list / kill / reopen sessions                         │    │
│  │  - status: idle | working | waiting for input | closed            │    │
│  │  - calls PersistenceStore.save() on every mutation               │    │
│  │  - calls PushService.notify() on status transitions              │    │
│  └──────┬─────────────────────────────────────┬─────────────────────┘    │
│         │                                     │                          │
│  ┌──────▼──────────────┐           ┌──────────▼──────────────────────┐   │
│  │  PersistenceStore    │           │  PushService                    │   │
│  │  (better-sqlite3)    │           │  - web-push + VAPID             │   │
│  │  - sessions table    │           │  - stores PushSubscription      │   │
│  │  - output_chunks     │           │  - sendNotification()           │   │
│  │  - load on startup   │           │  - triggered by status changes  │   │
│  └──────────────────────┘           └─────────────────────────────────┘   │
│                                                                           │
│  ┌──────────────────────────────────────────────────────────────────┐    │
│  │                    PTY Layer (node-pty)                            │    │
│  │  IPty instance per live session                                   │    │
│  └──────────────────────────────────────────────────────────────────┘    │
│                                                                           │
│  ┌──────────────────────────────────────────────────────────────────┐    │
│  │              Hook Routes (/hooks/user-prompt, /stop, /permission) │    │
│  └──────────────────────────────────────────────────────────────────┘    │
├───────────────────────────────────────────────────────────────────────────┤
│                   Service Worker (public/sw.js — browser-side)            │
│  - push event handler: self.registration.showNotification(...)           │
│  - notificationclick: clients.openWindow('/') to focus tab               │
├───────────────────────────────────────────────────────────────────────────┤
│                   Shared Package (@workspace/types)                       │
│   Session, SessionStatus, WsMessage, PushSubscriptionPayload             │
└───────────────────────────────────────────────────────────────────────────┘
```

---

## Component Responsibilities

### Existing Components — What Changes

| Component | v1.0 Responsibility | v1.1 Change |
|-----------|--------------------|--------------------|
| `SessionManager` | In-memory `Map<string, SessionRecord>`; lifecycle management | Call `PersistenceStore.save()` after create/kill/rename/reopen; call `PersistenceStore.delete()` after hard-remove (`purge=true`); load persisted sessions from SQLite on startup |
| `session-manager.ts` - `create()` | Spawn PTY, insert into Map, return record | Also: persist new record (metadata + empty buffer) immediately via `PersistenceStore` |
| `session-manager.ts` - `setStatus()` | Update record.status, notify statusListeners | Also: persist updated status; call `PushService.notify()` for target statuses |
| `session-manager.ts` - `killAll()` (shutdown) | Hard-delete all sessions | Change: flush-persist all buffers before delete, mark status=closed in DB (sessions survive restart as closed) |
| `routes/sessions.ts` - `GET /sessions/:id/output` | Returns `record.outputBuffer` from memory | Unchanged for live sessions; for sessions loaded from disk with no live PTY, returns persisted buffer chunks |
| `app.ts` `buildApp()` | Instantiate SessionManager, register plugins and routes | Also instantiate PersistenceStore and PushService, pass to SessionManager; register new `/push` routes; call `sessions.loadPersistedSessions()` at startup |

### New Backend Components

| Component | File | Responsibility |
|-----------|------|----------------|
| `PersistenceStore` | `apps/api/src/persistence-store.ts` | SQLite abstraction over `better-sqlite3`; CRUD for session metadata and ring buffer chunks; transaction-safe writes; no PTY references |
| `PushService` | `apps/api/src/push-service.ts` | Holds VAPID config + `PushSubscription` record; exposes `subscribe()`, `unsubscribe()`, `notify(title, body)` using `web-push`; also persists subscription to SQLite so it survives server restart |
| Push routes | `apps/api/src/routes/push.ts` | `POST /push/subscribe` — stores subscription from browser; `DELETE /push/unsubscribe` — removes it; `GET /push/vapid-public-key` — exposes public key to frontend |

### New Frontend Components

| Component | File | Responsibility |
|-----------|------|----------------|
| `manifest.ts` | `apps/web/src/app/manifest.ts` | App Router file-based manifest; exports `MetadataRoute.Manifest`; sets name, icons, `display: standalone`, `theme_color` |
| `sw.js` | `apps/web/public/sw.js` | Static service worker served at root scope; handles `push` events (shows notification) and `notificationclick` events (focus app window) |
| `NotificationToggle` | `apps/web/src/components/NotificationToggle.tsx` | Client component; checks `'PushManager' in window`; registers SW, calls `pushManager.subscribe()` with VAPID public key; posts subscription to `POST /push/subscribe`; persists toggle state in `localStorage` |
| `next.config.ts` headers | `apps/web/next.config.ts` | Add `Cache-Control: no-cache` header for `/sw.js` route; without this browsers cache stale service workers |

---

## Data Flow: New Paths

### Session Persistence — Server Startup Load

```
Fastify server starts
    │
    ▼
PersistenceStore.open(dbPath)
    │ creates DB if missing, runs schema migrations
    ▼
SessionManager.loadPersistedSessions(store)
    │ SELECT * FROM sessions WHERE status != 'purged'
    │ for each row: reconstruct SessionRecord WITHOUT pty (pty = null)
    │ mark status = 'closed' (no live PTY on load)
    │ load output_chunks for ring buffer
    ▼
Map<string, SessionRecord> populated with closed sessions
    │
    ▼
GET /sessions returns both live and restored closed sessions
    │
    ▼
Frontend dashboard shows closed sessions with history replay available
```

### Session Persistence — Mutation Write Path

```
SessionManager.create() / setStatus() / updateName() / kill()
    │
    ▼
PersistenceStore.saveSession(record)   ← synchronous write (better-sqlite3)
    │  UPDATE sessions SET status=?, name=?, lastActiveAt=? WHERE id=?
    │  (or INSERT on create)
    ▼
If status transition → 'closed':
    PersistenceStore.saveOutputBuffer(id, chunks[])
    │  batch INSERT INTO output_chunks (session_id, seq, data)
    ▼
Write complete — no await needed (better-sqlite3 is synchronous)
```

### Web Push — Subscription Flow

```
User clicks "Enable Notifications" (NotificationToggle)
    │
    ▼
navigator.serviceWorker.register('/sw.js')
    │
    ▼
registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: NEXT_PUBLIC_VAPID_PUBLIC_KEY  ← from env
})
    │ returns PushSubscription object
    ▼
POST /push/subscribe  { endpoint, keys: { p256dh, auth } }
    │
    ▼
PushService.subscribe(subscription)
    │ PersistenceStore.saveSubscription(subscription)
    ▼
200 OK — subscription active
```

### Web Push — Notification Trigger Flow

```
SessionManager.setStatus(record, newStatus)
    │
    ▼
status in ['waiting for input', 'idle', 'closed'] ?
    │ YES
    ▼
PushService.notify(title, body)
    │  webpush.sendNotification(subscription, JSON.stringify({ title, body, icon }))
    ▼
Browser Push Service (e.g. FCM, Mozilla Push)
    │ delivers encrypted payload
    ▼
Service Worker push event fires (even if app tab is not visible)
    │ self.registration.showNotification(title, options)
    ▼
OS notification shown to user
    │
User clicks notification
    ▼
notificationclick → clients.openWindow('/') or focus existing tab
```

### PWA Manifest — Installability

```
Browser fetches GET /manifest.webmanifest
    │ (auto-generated by Next.js from app/manifest.ts)
    ▼
Manifest provides: name, icons (192, 512), display: standalone, start_url: /
    │
    ▼
Browser criteria met (manifest + HTTPS or localhost + SW registered)
    │
    ▼
"Add to Home Screen" prompt available (Chrome/Edge) or manual (Safari iOS)
```

---

## Recommended File Structure Changes

### Backend additions (apps/api/src/)

```
apps/api/src/
├── session-manager.ts        MODIFY — add PersistenceStore + PushService wiring
├── persistence-store.ts      NEW — better-sqlite3 wrapper; schema + CRUD
├── push-service.ts           NEW — web-push wrapper; VAPID config; notify()
├── routes/
│   ├── sessions.ts           MODIFY — loadPersistedSessions on startup (in app.ts)
│   ├── sessions-ws.ts        UNCHANGED
│   ├── hooks.ts              UNCHANGED
│   └── push.ts               NEW — POST /push/subscribe, DELETE /push/unsubscribe, GET /push/vapid-public-key
└── db/
    └── schema.sql            NEW (optional) — SQL schema for documentation reference
```

### Frontend additions (apps/web/)

```
apps/web/
├── src/
│   ├── app/
│   │   ├── manifest.ts       NEW — MetadataRoute.Manifest export
│   │   └── layout.tsx        MODIFY — add SW registration meta or move to root component
│   └── components/
│       └── NotificationToggle.tsx  NEW — subscribe/unsubscribe UI + SW registration
├── public/
│   └── sw.js                 NEW — push event handler; notificationclick handler
│   └── icon-192x192.png      NEW — required for PWA installability
│   └── icon-512x512.png      NEW — required for PWA installability
└── next.config.ts            MODIFY — add /sw.js Cache-Control: no-cache header
```

### Shared types additions (packages/types/src/index.ts)

```typescript
// New types for v1.1
export interface PushSubscriptionPayload {
  endpoint: string
  keys: {
    p256dh: string
    auth: string
  }
}

// SessionInfo gains a new optional field:
export interface SessionInfo {
  id: string
  name: string
  cwd: string
  flags: string[]          // NEW — needed for reopen() after persistence load
  status: SessionStatus
  createdAt: string
  lastActiveAt: string
  hasPersistedBuffer: boolean  // NEW — tells frontend whether GET /output will return data
}
```

---

## Schema Design (better-sqlite3)

```sql
-- sessions: session metadata
CREATE TABLE IF NOT EXISTS sessions (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  cwd           TEXT NOT NULL,
  flags         TEXT NOT NULL DEFAULT '[]',  -- JSON array
  status        TEXT NOT NULL DEFAULT 'closed',
  created_at    TEXT NOT NULL,
  last_active_at TEXT NOT NULL
);

-- output_chunks: ring buffer chunks, ordered by seq
CREATE TABLE IF NOT EXISTS output_chunks (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  seq        INTEGER NOT NULL,
  data       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_output_chunks_session ON output_chunks(session_id, seq);

-- push_subscription: single-user, one row maximum
CREATE TABLE IF NOT EXISTS push_subscription (
  id         INTEGER PRIMARY KEY CHECK (id = 1),  -- enforces single-row
  endpoint   TEXT NOT NULL,
  p256dh     TEXT NOT NULL,
  auth       TEXT NOT NULL,
  created_at TEXT NOT NULL
);
```

**Rationale for schema choices:**
- `flags` stored as JSON text — avoids a separate flags table for a personal tool; `JSON.parse` on load is acceptable
- `output_chunks` with `seq` integer — preserves insertion order reliably without relying on SQLite rowid ordering
- `push_subscription` with `CHECK (id = 1)` — enforces the single-user constraint at the DB level; no application code needed to prevent duplicates
- `ON DELETE CASCADE` for output_chunks — when a session is hard-purged, chunks are automatically removed

---

## Architectural Patterns

### Pattern 1: PersistenceStore as a Synchronous Write-Through Layer

**What:** `PersistenceStore` wraps `better-sqlite3` and is called synchronously after every `SessionManager` mutation. No queuing, no async gaps.

**When to use:** Always for this project. The synchronous API of `better-sqlite3` means no `await` in the hot path, and no risk of a crash happening between an in-memory update and a scheduled write.

**Trade-offs:** Disk write on every status change. Acceptable for personal tool with <20 sessions. Would need write-batching at scale.

**Example:**
```typescript
// In SessionManager.setStatus():
this.setStatus(record, status)
record.status = status
record.statusListeners.forEach((fn) => fn(status))
this.store?.saveSession(record)  // synchronous, no await needed
```

### Pattern 2: Lazy Buffer Persistence (Flush on Close)

**What:** The ring buffer (`outputBuffer: string[]`) stays in memory while a session is live. It is persisted to `output_chunks` only when a session transitions to `closed` (either from `kill()` or `pty.onExit()`).

**When to use:** Always. Persisting every PTY chunk to SQLite in real-time would create thousands of small writes per second during active Claude output. Batch-flush on close is the correct trade-off.

**Trade-offs:** If the server crashes mid-session (not clean shutdown), the buffer for that active session is lost. This is acceptable — only metadata (name, cwd, status) survives hard crashes; buffer is a best-effort.

**Prevention for metadata:** Metadata (name, cwd, status, lastActiveAt) IS written synchronously on every change, so even a crash preserves the session's existence with its last known status.

### Pattern 3: VAPID Keys as Environment Variables, Subscription in SQLite

**What:** VAPID public/private key pair is generated once (`web-push generate-vapid-keys`), stored in `.env`, and loaded at server startup. The browser's `PushSubscription` object (endpoint + keys) is stored in the `push_subscription` SQLite table so it survives server restart.

**When to use:** Always. If the subscription is only in memory, the user must re-subscribe every time the server restarts — poor UX.

**Trade-offs:** VAPID keys must not change after initial setup. If they change, all existing subscriptions become invalid and users must re-subscribe.

### Pattern 4: Push Notification Sent from Fastify, Not from Next.js

**What:** The Next.js official docs demonstrate using Server Actions (`app/actions.ts`) to call `webpush.sendNotification()`. For this project, push notifications must be triggered by server-side status transitions (hook routes, PTY onExit) — not by user actions in the browser. Therefore, `web-push` lives in `apps/api` (Fastify), not `apps/web` (Next.js).

**When to use:** Always in this architecture. Next.js Server Actions are browser-initiated; Fastify route handlers are server-initiated.

**Trade-offs:** `NEXT_PUBLIC_VAPID_PUBLIC_KEY` must be exposed to the Next.js frontend (it is public by design). `VAPID_PRIVATE_KEY` stays in `apps/api` environment only — never sent to the browser.

---

## Integration Points

### New: Fastify ↔ PersistenceStore

| Operation | When | Method | Notes |
|-----------|------|--------|-------|
| Schema creation | Server startup | `store.init()` | Idempotent; `CREATE TABLE IF NOT EXISTS` |
| Session load | Server startup | `store.loadAll()` | Returns `StoredSession[]`; SessionManager reconstructs without PTY |
| Session save (metadata) | create / setStatus / updateName | `store.saveSession(record)` | Synchronous UPDATE/INSERT |
| Buffer flush | kill / pty.onExit | `store.saveOutputBuffer(id, chunks)` | Batch INSERT; replaces existing chunks for session |
| Session purge | DELETE /sessions/:id?purge=true | `store.deleteSession(id)` | Cascades to output_chunks |
| Subscription save | POST /push/subscribe | `store.savePushSubscription(sub)` | UPSERT (single row) |
| Subscription delete | DELETE /push/unsubscribe | `store.deletePushSubscription()` | DELETE WHERE id=1 |

### New: Fastify ↔ PushService

| Operation | When | Notes |
|-----------|------|-------|
| `pushService.subscribe(sub)` | POST /push/subscribe | Stores in memory + persists to SQLite |
| `pushService.notify(title, body)` | `SessionManager.setStatus()` — only for 'waiting for input', 'idle', 'closed' | Only fires if subscription is active; errors are caught and logged (expired subscription = silently ignored) |
| VAPID setup | `buildApp()` server startup | `webpush.setVapidDetails(email, pubKey, privKey)` — called once |

### New: Next.js Frontend ↔ Fastify Push Routes

| Endpoint | Direction | When |
|----------|-----------|------|
| `GET /push/vapid-public-key` | Frontend → Fastify | On NotificationToggle mount; needed to call `pushManager.subscribe()` |
| `POST /push/subscribe` | Frontend → Fastify | After browser creates PushSubscription |
| `DELETE /push/unsubscribe` | Frontend → Fastify | When user disables notifications |

### Existing: service worker scope

The service worker (`public/sw.js`) is registered with `scope: '/'` via `navigator.serviceWorker.register('/sw.js', { scope: '/' })`. It must be served at the root of the Next.js app (not inside `src/`) to have root-level scope. Next.js automatically serves files in `public/` at the root URL.

---

## Anti-Patterns to Avoid

### Anti-Pattern 1: Using Node.js Built-in `node:sqlite` for Persistence

**What people do:** Use the built-in `node:sqlite` module (available since Node 22.5.0) to avoid an external dependency.

**Why it's wrong:** The Node.js SQLite module is **experimental** (Stability 1.1) and explicitly not recommended for production use by the Node.js maintainers as of Node 22 LTS. `better-sqlite3` is production-ready, has prebuilt binaries for common platforms (reducing CI complexity), and shares the same synchronous API style — making migration seamless when `node:sqlite` eventually stabilizes.

**Do this instead:** Use `better-sqlite3`. It supports Node.js 22, works with pnpm's `onlyBuiltDependencies` pattern (same as `node-pty`), and is the production recommendation from its maintainer.

### Anti-Pattern 2: Persisting PTY Chunks in Real-Time

**What people do:** Call `store.saveChunk(id, data)` inside `pty.onData()` — the same hot path used for WebSocket forwarding.

**Why it's wrong:** `pty.onData` fires tens to hundreds of times per second during active Claude output. Each call creates a database write. The ring buffer already caps memory usage; the disk write should happen only at session close.

**Do this instead:** Buffer in memory (existing `outputBuffer: string[]`), flush to SQLite atomically when the session transitions to `closed`.

### Anti-Pattern 3: Calling `webpush.sendNotification()` from Next.js Server Actions

**What people do:** Follow the Next.js PWA guide exactly and put `web-push` in `apps/web/app/actions.ts`.

**Why it's wrong:** Status transitions are triggered by PTY events and hook routes inside `apps/api`. Next.js Server Actions are invoked by browser interactions. A Server Action cannot react to a background PTY event.

**Do this instead:** Keep `web-push` in `apps/api`. Only the push subscription registration (browser → Fastify) and VAPID public key retrieval (Fastify → browser) cross the boundary.

### Anti-Pattern 4: Storing VAPID Private Key in Next.js Environment

**What people do:** Put `VAPID_PRIVATE_KEY` in `apps/web/.env` alongside `NEXT_PUBLIC_VAPID_PUBLIC_KEY`.

**Why it's wrong:** Next.js bundles env vars prefixed without `NEXT_PUBLIC_` into the server bundle, but the Next.js server and Fastify are separate processes. The private key is only needed by the Fastify process. Putting it in the Next.js env risks accidental exposure in build artifacts or logs.

**Do this instead:** Store `VAPID_PRIVATE_KEY` only in `apps/api/.env`. Store `NEXT_PUBLIC_VAPID_PUBLIC_KEY` in `apps/web/.env` (public key is safe to expose by VAPID design).

### Anti-Pattern 5: Re-loading Sessions as Live on Startup

**What people do:** On server startup, attempt to `reopen()` all persisted sessions automatically.

**Why it's wrong:** The original claude processes are dead. The user may not want them all active. Auto-reopening would spawn unexpected processes and consume API quota.

**Do this instead:** Load persisted sessions as `closed` with their metadata and buffer. The user explicitly triggers reopen via the dashboard.

---

## Build Order for v1.1

Dependencies between the three feature areas constrain sequencing:

### Phase 1: Session Persistence (backend-only)

**Must come first.** Everything else depends on sessions surviving restart.

1. Add `better-sqlite3` to `apps/api` dependencies (requires `onlyBuiltDependencies` in root `package.json`, same as `node-pty`)
2. Implement `PersistenceStore` class (`persistence-store.ts`) with schema, `init()`, `saveSession()`, `saveOutputBuffer()`, `loadAll()`, `deleteSession()`
3. Modify `SessionManager`: inject `PersistenceStore`, add `loadPersistedSessions()`, add `store.save*()` calls in `create()`, `setStatus()`, `updateName()`, `kill()`, `killAll()` (graceful shutdown path)
4. Update `buildApp()` to instantiate `PersistenceStore`, call `sessions.loadPersistedSessions()`
5. Update `GET /sessions/:id/output` to serve from persisted buffer when session has no live PTY
6. Update `packages/types` — add `flags` and `hasPersistedBuffer` to `SessionInfo`
7. Tests: persistence round-trip (create → restart → load), buffer flush on kill, purge cascade

**Dependency note:** `better-sqlite3` is a native module like `node-pty`. Add it to `onlyBuiltDependencies` in root `package.json` to allow pnpm to run its build scripts.

### Phase 2: PWA (frontend-only, no backend changes)

**Can be done independently of Push.** Installability does not require push.

1. Create `apps/web/src/app/manifest.ts` with app name, icons, `display: standalone`, dark `theme_color`
2. Add PWA icons (192x192, 512x512) to `apps/web/public/`
3. Create `apps/web/public/sw.js` with skeleton `push` and `notificationclick` handlers (push handler can be a no-op placeholder until Phase 3)
4. Update `apps/web/next.config.ts` — add `Cache-Control: no-cache` for `/sw.js`
5. Register service worker in a `useEffect` in `apps/web/src/app/layout.tsx` (or a dedicated `PwaInit` client component)
6. Test: `next dev --experimental-https`, Lighthouse PWA audit passes, "Add to Home Screen" available in Chrome

**Note:** iOS 16.4+ requires the app to be installed to home screen before push notifications work. Installability (this phase) is a prerequisite for iOS push, not just nice-to-have.

### Phase 3: Web Push Notifications

**Depends on Phase 2** (service worker must be registered and handling push events). Does not depend on Phase 1, but Phases 1+2 should complete first so VAPID key generation and subscription can be tested on a stable foundation.

1. Generate VAPID keys: `pnpm web-push generate-vapid-keys` (one-time, store in `.env` files)
2. Add `web-push` + `@types/web-push` to `apps/api` dependencies
3. Implement `PushService` class (`push-service.ts`): `setVapidDetails()` at init, `subscribe()`, `unsubscribe()`, `notify(title, body)`, subscription persisted via `PersistenceStore`
4. Add `PersistenceStore.savePushSubscription()` / `loadPushSubscription()` / `deletePushSubscription()` methods (extend Phase 1 schema)
5. Implement `apps/api/src/routes/push.ts`: `GET /push/vapid-public-key`, `POST /push/subscribe`, `DELETE /push/unsubscribe`
6. Update `buildApp()` to instantiate `PushService`, register push routes, restore subscription from DB
7. Wire `SessionManager.setStatus()` → `PushService.notify()` for target statuses
8. Update `apps/web/public/sw.js` push handler to show real notifications
9. Implement `NotificationToggle` React component
10. Add `NEXT_PUBLIC_VAPID_PUBLIC_KEY` to `apps/web` env, `VAPID_PRIVATE_KEY` to `apps/api` env
11. Tests: subscription storage, notification dispatch on status change, unsubscribe clears subscription

---

## Confidence Assessment

| Area | Confidence | Basis |
|------|------------|-------|
| Next.js manifest.ts (App Router) | HIGH | Official docs verified 2026-03-25 |
| service worker registration pattern | HIGH | Official Next.js PWA guide (exact code) |
| VAPID + web-push library API | HIGH | GitHub repo + multiple implementation articles |
| web-push in Fastify (not Next.js) | HIGH | Framework-agnostic library; constraint is architecture logic, not library limitation |
| better-sqlite3 for persistence | HIGH | Maintainer confirmed Node 22 support; production-ready vs node:sqlite experimental |
| Lazy buffer flush on close | MEDIUM | Architectural recommendation based on write volume analysis; validate in phase tests |
| Push subscription iOS behavior | MEDIUM | iOS 16.4+ requirement documented; exact UX on first install needs empirical validation |

---

## Sources

- Next.js official PWA guide (verified 2026-03-25): https://nextjs.org/docs/app/guides/progressive-web-apps
- Node.js v22 sqlite module status (experimental, no flag needed since v22.13.0): https://nodejs.org/docs/latest-v22.x/api/sqlite.html
- better-sqlite3 vs node:sqlite production recommendation: https://github.com/WiseLibs/better-sqlite3/discussions/1245
- better-sqlite3 GitHub (Node 22 support confirmed): https://github.com/WiseLibs/better-sqlite3
- web-push GitHub repo: https://github.com/web-push-libs/web-push
- @types/web-push on npm (v3.6.4): https://www.npmjs.com/package/@types/web-push
- v1.0 codebase — SessionManager, routes, types examined directly

---
*Architecture research for: v1.1 Persistence & Notifications — Session Persistence + PWA + Web Push integration with existing Fastify + Next.js architecture*
*Researched: 2026-03-26*
