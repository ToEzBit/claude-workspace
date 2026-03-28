---
phase: "09-push-notifications"
plan: "01"
subsystem: "api"
tags: ["push-notifications", "web-push", "vapid", "sqlite", "session-manager"]
dependency_graph:
  requires: []
  provides:
    - "PushSubscriptionStore (SQLite CRUD for push subscriptions + VAPID key config)"
    - "PushService (VAPID init, push delivery, stale subscription cleanup)"
    - "Push API routes (vapid-public-key, subscribe, unsubscribe)"
    - "SessionManager integration (previousStatus tracking, onStatusChange hook)"
  affects:
    - "apps/api/src/session-manager.ts"
    - "apps/api/src/app.ts"
    - "apps/api/src/db.ts"
tech_stack:
  added:
    - "web-push (VAPID key gen + Web Push Protocol delivery)"
    - "@types/web-push (TypeScript types)"
  patterns:
    - "TDD: tests written first (RED), then implementation (GREEN)"
    - "INSERT OR IGNORE for idempotent VAPID key persistence"
    - "Optional constructor injection for PushService into SessionManager"
    - "Fastify app.decorate() for shared service access in routes"
key_files:
  created:
    - "apps/api/src/push-subscription-store.ts"
    - "apps/api/src/push-service.ts"
    - "apps/api/src/routes/push.ts"
    - "apps/api/src/__tests__/push-subscription-store.test.ts"
    - "apps/api/src/__tests__/push-service.test.ts"
  modified:
    - "apps/api/src/db.ts"
    - "apps/api/src/session-manager.ts"
    - "apps/api/src/app.ts"
    - "apps/api/src/types/fastify.d.ts"
    - "apps/api/tsup.config.ts"
    - "apps/api/package.json"
decisions:
  - "web-push externalized in tsup — CJS package that esbuild cannot safely bundle into ESM"
  - "INSERT OR IGNORE for setConfig ensures VAPID keys are written once and never overwritten"
  - "PushService.onStatusChange is void (not async) — sendNotification errors handled in .catch() to avoid blocking status flow"
  - "previousStatus captured before overwriting record.status in setStatus() — required for idle-after-waiting-for-input distinction"
metrics:
  duration: "~3 minutes"
  completed_date: "2026-03-28"
  tasks_completed: 2
  files_created: 5
  files_modified: 6
---

# Phase 09 Plan 01: Backend Push Notification Infrastructure Summary

Backend push notification infrastructure with VAPID key management, SQLite subscription storage, push delivery service, REST API routes, and SessionManager integration.

## One-Liner

SQLite-backed Web Push infrastructure with VAPID key persistence, status-driven delivery, and automatic stale subscription cleanup on 410/404 errors.

## Tasks Completed

| Task | Description | Commit | Files |
|------|-------------|--------|-------|
| 1 | Install web-push, create PushSubscriptionStore and PushService with TDD tests | 19d2c2b | db.ts, push-subscription-store.ts, push-service.ts, tsup.config.ts, 2 test files |
| 2 | Wire PushService into SessionManager and app.ts, create push API routes | ba45a83 | session-manager.ts, app.ts, routes/push.ts, types/fastify.d.ts |

## What Was Built

**PushSubscriptionStore** (`apps/api/src/push-subscription-store.ts`):
- `upsert(endpoint, p256dh, auth)` — stores push subscription, overwrites on conflict
- `deleteByEndpoint(endpoint)` — removes stale or unsubscribed entries
- `loadAll()` — returns all active subscriptions for bulk notification
- `getConfig(key)` / `setConfig(key, value)` — reads/writes VAPID keys using INSERT OR IGNORE (write-once semantics)

**PushService** (`apps/api/src/push-service.ts`):
- `initialize()` — generates VAPID keys once if not in config, stores persistently, calls `webpush.setVapidDetails()`
- `onStatusChange(record, previousStatus, newStatus)` — triggers push for:
  - `waiting for input` → "Waiting for input" notification
  - `idle` (after `waiting for input`) → "Task complete" notification
  - `closed` → "Session closed" notification
  - `working` or `idle` (after `working`) → no notification (D-14)
- Stale subscription auto-cleanup: 410/404 responses from push service delete the subscription from SQLite

**Push API Routes** (`apps/api/src/routes/push.ts`):
- `GET /push/vapid-public-key` — returns public key for browser subscription
- `POST /push/subscribe` — stores subscription (endpoint + keys)
- `DELETE /push/subscribe` — removes subscription by endpoint

**SessionManager Integration** (`apps/api/src/session-manager.ts`):
- Constructor extended to accept optional `PushService` as second parameter
- `setStatus()` captures `previousStatus` before overwriting, then calls `pushService?.onStatusChange()`

**Database Schema** (`apps/api/src/db.ts`):
- Added `config` table (key/value for VAPID keys)
- Added `push_subscriptions` table (endpoint, p256dh, auth, created_at)

## Test Results

- 16 new unit tests added (push-subscription-store + push-service)
- All 135 tests pass (was 101 before this phase, now 135 across the suite)
- Build succeeds: `dist/index.js` 22.35 KB

## Decisions Made

- **web-push externalized in tsup**: web-push is a CJS-only package; bundling it into ESM output causes dynamic `require()` errors at runtime
- **INSERT OR IGNORE for VAPID keys**: ensures keys are generated once and survive server restarts; subsequent calls are no-ops
- **Void return from onStatusChange**: sendNotification errors handled in `.catch()` to avoid blocking the synchronous status state machine
- **previousStatus captured before record.status overwrite**: required for the `idle` transition to distinguish "idle after waiting" (notify) vs "idle after working" (no notify)

## Deviations from Plan

None — plan executed exactly as written.

## Self-Check: PASSED

Files verified:
- apps/api/src/push-subscription-store.ts — FOUND
- apps/api/src/push-service.ts — FOUND
- apps/api/src/routes/push.ts — FOUND
- apps/api/src/__tests__/push-subscription-store.test.ts — FOUND
- apps/api/src/__tests__/push-service.test.ts — FOUND

Commits verified:
- 19d2c2b (feat(09-01): install web-push...) — FOUND
- ba45a83 (feat(09-01): wire PushService...) — FOUND
