# Project Research Summary

**Project:** Claude Code Web Manager
**Domain:** Browser-based PTY session manager — v1.1 Session Persistence + PWA + Push Notifications
**Researched:** 2026-03-26 (v1.1 update; v1.0 original: 2026-03-22)
**Confidence:** HIGH

## Executive Summary

Claude Code Web Manager is a personal web dashboard for managing multiple Claude Code CLI sessions through a browser. v1.0 shipped the core capability: real-time PTY streaming via WebSocket (Fastify 5 + node-pty 1.1.0 + @xterm/xterm), multi-session dashboard with status badges, tool call approval detection, and in-memory history replay. The architecture is established and working. v1.1 extends it with three new capabilities: sessions that survive server restart (SQLite persistence via better-sqlite3), PWA installability (manifest + service worker), and push notifications when Claude needs attention while the user is away (VAPID + web-push from Fastify backend).

The recommended implementation sequence for v1.1 is strictly sequential: persistence first, PWA second, push third. Persistence is the foundational dependency — the PWA dashboard is most valuable when it shows historical sessions, and push notifications exist precisely because the user is away while Claude works, meaning they need to come back to recoverable state. Skipping this sequence will create integration debugging pain. The stack additions are minimal: `better-sqlite3` on the backend and a manual `public/sw.js` + `app/manifest.ts` on the frontend — no new build tooling, no webpack plugins, no PWA libraries. The existing Fastify + Next.js 16 monorepo handles all new code without changes to the build pipeline.

The highest-risk area is push notifications, specifically VAPID key management and permission UX. VAPID keys accidentally regenerated on redeploy silently break all subscriptions with no programmatic recovery — every user must re-subscribe. Notification permission requested on page load rather than behind a soft in-app toggle results in permanent browser-level denial. Both are one-way doors with no recovery path. Generate VAPID keys once before writing any push code, document their persistence requirement, and build the double-permission UX pattern before wiring any status-change triggers to the notification delivery path.

---

## Key Findings

### Recommended Stack

The v1.0 stack (Fastify 5, Next.js 16, node-pty 1.1.0, @xterm/xterm 5.5, TypeScript 5, Node.js 22 LTS, pnpm 9, Turborepo 2) requires no changes for v1.1. Two backend libraries are added. `better-sqlite3` provides SQLite persistence with a synchronous API that matches the existing single-threaded SessionManager pattern; Node 22 prebuilts are available; it is production-ready in contrast to the experimental `node:sqlite` built-in. `web-push` provides VAPID key management and encrypted push payload delivery from Fastify; it is pure JavaScript with no native compilation; it is the library referenced in the official Next.js 16 PWA guide.

**New technologies for v1.1:**
- `better-sqlite3` ^12.8.0 — SQLite persistence on Fastify backend; synchronous write-through matches existing SessionManager pattern; preferred over `node:sqlite` (experimental/RC in Node 22 as of March 2026)
- `web-push` ^3.6.7 — VAPID key management and push payload delivery from Fastify; pure JS; referenced in official Next.js PWA guide
- `app/manifest.ts` (Next.js built-in) — App Router file convention for PWA manifest; no external library; automatic correct `Content-Type`
- `public/sw.js` (static file) — service worker for push event handling; no build tool integration; Turbopack-compatible
- `@types/better-sqlite3` ^7.6.x, `@types/web-push` ^3.6.4 — TypeScript types (devDependencies in apps/api)

**Critical constraint:** Do NOT use `@serwist/next` or `next-pwa` for v1.1. Both require webpack and conflict with Next.js 16's Turbopack default dev server. Offline support is not a v1.1 requirement. The 30-line manual `public/sw.js` handles push events without any PWA library.

See `.planning/research/STACK.md` for full version compatibility matrix, alternatives considered, and v1.0 stack details.

### Expected Features

v1.0 already shipped: multi-session dashboard with status badges (idle / working / waiting / closed), real-time PTY streaming via WebSocket, tool call approval detection with inline approve/deny, session rename and filter, in-memory history replay via ring buffer, custom CLI flags on session creation. v1.1 adds three feature areas.

**Must have (table stakes — P1):**
- Session metadata (id, name, cwd, flags, status, timestamps) persisted to SQLite on every mutation — survives `kill && npm start`
- Ring buffer contents flushed to SQLite on session close — history replay works after restart
- Persisted closed sessions visible in dashboard after server restart — same visual treatment as live-closed sessions
- Reopen button on closed sessions — spawns new PTY with stored cwd + flags; ring buffer cleared for fresh start
- `app/manifest.ts` with name, icons (192x192, 512x512), `display: standalone` — passes browser installability check
- Service worker (`public/sw.js`) registered — handles push events and notificationclick
- VAPID key pair generated, stored in `.env` (never committed), one-time setup
- Push subscription endpoint on Fastify — stores subscription in SQLite so it survives server restart
- Push notification when session transitions to `waiting` (needs input) or `idle` (work complete) or exits unexpectedly
- Soft permission prompt (in-app toggle with value explanation) before native browser permission dialog
- In-app enable/disable toggle for all notification types

**Should have (differentiators — P2, add after P1 pipeline is confirmed working end-to-end):**
- Per-notification-type toggles (waiting / idle / error independently)
- Notification click navigates to the correct session in the dashboard
- Atomic disk writes via `write-file-atomic` if using JSON file; SQLite transactions are inherently atomic

**Defer (v1.2+):**
- Export session history as Markdown
- Multi-pane side-by-side view
- Notification history log in-app ("you missed 3 notifications")
- Offline support (requires Serwist + webpack build; revisit for v1.2)

**Anti-features — explicitly excluded:**
- Unlimited history persistence (ring buffer cap applies to disk, same as memory)
- External push relay such as Firebase or OneSignal (self-hosted VAPID is correct for a personal tool)
- Automatic session restart on crash (context is lost on PTY exit; manual reopen is correct)
- Background sync for offline input queue (PTY sessions expire; queued input arrives at a dead session)

See `.planning/research/FEATURES.md` for full feature dependency graph, prioritization matrix, notification payload design, and UX behavior specifications.

### Architecture Approach

The v1.0 architecture is extended with two new backend services injected into the existing `SessionManager`. `PersistenceStore` wraps `better-sqlite3` and is called synchronously after every `SessionManager` mutation — no queuing, no async gaps, no risk of a crash between an in-memory update and a scheduled disk write. `PushService` wraps `web-push` and is called from `SessionManager.setStatus()` on relevant status transitions. Both services are instantiated in `buildApp()` and passed to `SessionManager`; nothing else writes to SQLite or triggers push. This keeps the integration centralized and independently testable.

**Major components:**

1. `PersistenceStore` (`apps/api/src/persistence-store.ts`) — `better-sqlite3` wrapper; owns schema creation, session CRUD, ring buffer flush on close, push subscription storage; called only from `SessionManager`
2. `PushService` (`apps/api/src/push-service.ts`) — `web-push` wrapper; VAPID config at startup; `subscribe()`, `unsubscribe()`, `notify(title, body)`; subscription persisted via `PersistenceStore`; called only from `SessionManager` on status transitions
3. `SessionManager` (modified) — gains `loadPersistedSessions()` at startup; calls `store.saveSession()` after every mutation; calls `store.saveOutputBuffer()` on session close; calls `pushService.notify()` on target status transitions
4. Push routes (`apps/api/src/routes/push.ts`) — `GET /push/vapid-public-key`, `POST /push/subscribe`, `DELETE /push/unsubscribe`
5. `app/manifest.ts` (`apps/web`) — Next.js built-in App Router manifest; name, icons, `display: standalone`
6. `public/sw.js` (`apps/web`) — static service worker; `push` event → `showNotification()`; `notificationclick` → `clients.openWindow('/')` or focus existing tab
7. `NotificationToggle` component (`apps/web`) — manages SW registration, push subscription, soft permission UX, user preference in localStorage

**SQLite schema (3 tables):** `sessions` (metadata), `output_chunks` (ring buffer chunks, seq-indexed, ON DELETE CASCADE), `push_subscription` (single row enforced via `CHECK (id = 1)`).

**Key architectural decision — push lives in Fastify, not Next.js:** The Next.js PWA guide demonstrates `web-push` in Server Actions, which are browser-initiated. Status transitions are triggered by PTY events and hook routes inside Fastify — server-initiated events. `web-push` must live in `apps/api`. Only `NEXT_PUBLIC_VAPID_PUBLIC_KEY` crosses the boundary (the public key is safe to expose by VAPID design; the private key stays in `apps/api/.env` only).

See `.planning/research/ARCHITECTURE.md` for full system diagram, data flow traces, file structure changes, build order, and anti-patterns.

### Critical Pitfalls

1. **ANSI escape sequences corrupt JSON-serialized ring buffer** — Raw PTY output chunks contain `\x1b` escape bytes. Storing them as plain strings risks split multi-byte sequences at chunk boundaries and silent mangling on reload. Encode each chunk as base64 on write (`chunk.toString('base64')`); decode on replay (`Buffer.from(s, 'base64')`). Never stringify the full session object — only explicitly listed plain fields. Validate by restarting mid-active-session and verifying ANSI colors intact on replay.

2. **Non-atomic disk writes corrupt sessions file on crash** — `fs.writeFile` truncates before writing; a crash between truncation and completion leaves a zero-byte file with no recovery. SQLite via `better-sqlite3` with transactions is inherently atomic and sidesteps this entirely. If using a JSON file approach, use `write-file-atomic` or the write-to-`.tmp`-then-`fs.rename()` pattern from the first commit.

3. **Ring buffer grows unboundedly on disk** — The in-memory ring buffer is bounded; the disk representation must enforce the same bound. Flush the current buffer snapshot (not a delta). Enforce the same max chunk count on the SQLite `output_chunks` table as on the in-memory buffer. Validate with a 10,000-event stress test.

4. **VAPID keys regenerated after users subscribe — all subscriptions silently broken** — VAPID keys are embedded in the push subscription endpoint negotiated with the browser. Changing them invalidates all stored subscriptions; `sendNotification()` returns HTTP 403 silently. Generate VAPID keys exactly once, commit the public key to the env example file, and document that the private key must be preserved across all deploys. Never treat VAPID keys as rotatable.

5. **Push permission requested on page load — permanently blocked** — `Notification.requestPermission()` called in a `useEffect` on mount results in browser-level denial that cannot be recovered programmatically. Always use the double-permission pattern: in-app toggle explains the value proposition, user clicks Enable, then trigger the native browser prompt. Check `Notification.permission === 'denied'` and show help text rather than a retry button.

6. **Stale push subscriptions accumulate when 410 errors are not handled** — Subscriptions become invalid when users revoke permission or clear browser data. `sendNotification()` returns HTTP 410. Without handling this, the invalid subscription stays in storage and every future push attempt throws, eventually causing unhandled rejections. Always wrap `sendNotification()` in try/catch; check `error.statusCode`; delete subscription on 410/404; use `Promise.allSettled()` not `Promise.all()` for any batch sends.

See `.planning/research/PITFALLS.md` for all 9 pitfall analyses, technical debt patterns, performance traps, security mistakes, UX pitfalls, and the "Looks Done But Isn't" verification checklist.

---

## Implications for Roadmap

Based on combined research, v1.1 is correctly structured as three sequential phases. The architecture research explicitly documents the build order constraint: Phase 1 (persistence) must come first; Phase 3 (push) depends on Phase 2 (PWA/service worker). Each phase is independently deployable and delivers standalone value.

### Phase 1: Session Persistence

**Rationale:** Everything in v1.1 depends on sessions surviving restart. The PWA dashboard is most useful when it shows historical sessions. Push notifications gain value because the user is away — they need to come back to a recoverable state. Persistence is the foundation; build and stress-test it in isolation before building on top of it. Data integrity risks (ANSI corruption, unbounded growth, non-atomic writes) are easiest to catch and fix when persistence is the only new moving part.

**Delivers:** Sessions (metadata + ring buffer) survive `kill && npm start`. Closed sessions appear in dashboard after restart with full history replay. Reopen button spawns new PTY with stored cwd and flags.

**Addresses:** Session metadata persistence, ring buffer persistence, closed sessions visible after restart, reopen persisted session.

**Avoids:** ANSI escape corruption (base64 encode chunks); non-atomic writes (better-sqlite3 transactions are inherently atomic); unbounded ring buffer growth (cap `output_chunks` table; flush snapshot not delta; batch flush on close not on every `onData` event).

**Stack additions:** `better-sqlite3` ^12.8.0 + `@types/better-sqlite3` in `apps/api`. Add `better-sqlite3` to `onlyBuiltDependencies` in root `package.json` (same pattern as `node-pty`).

**Research flag:** Standard patterns — synchronous SQLite write-through is well-documented. Schema is fully specified in ARCHITECTURE.md. No additional research needed.

### Phase 2: PWA Installability

**Rationale:** PWA installability is a prerequisite for iOS push notifications — iOS 16.4+ only supports Web Push for PWAs added to the home screen via Safari. Phase 2 must complete before Phase 3 to ensure the full push pipeline can be tested on iOS. PWA implementation is self-contained frontend work with no backend changes and no dependency on Phase 1 (though Phase 1 should be stable first).

**Delivers:** App installable via "Add to Home Screen" on Chrome (desktop/Android) and Safari (iOS). Service worker registered, active, and handling push events with skeleton handler. Lighthouse PWA audit passes with score 100.

**Addresses:** PWA manifest + installable, service worker registration.

**Avoids:** Serwist/Turbopack conflict (use `app/manifest.ts` built-in + `public/sw.js` static file — no webpack plugin); manifest scope/start_url mismatch (serve from `app/manifest.ts` for automatic correct Content-Type); service worker caching Fastify API responses (add `Cache-Control: no-cache` for `/sw.js` in `next.config.ts`; do not register any runtime caching strategy for the Fastify backend API).

**Stack additions:** No new npm packages. `app/manifest.ts`, `public/sw.js`, two PNG icons in `public/`, `next.config.ts` header update.

**Research flag:** Standard patterns — Next.js 16 official docs provide exact implementation with code examples. No ambiguity.

### Phase 3: Web Push Notifications

**Rationale:** Push depends on the service worker from Phase 2. Push completes the AFK loop: user walks away, Claude works, session completes or needs input, user is notified on their device, user returns to a dashboard with full history available (from Phase 1). All three v1.1 capabilities combine into a coherent value proposition in this phase.

**Delivers:** Push notifications on `waiting_for_input`, `idle`, and session crash transitions. In-app enable/disable toggle with soft permission prompt. VAPID subscription persisted to SQLite (survives server restart). Stale subscriptions (410 Gone) automatically cleaned from storage.

**Addresses:** VAPID key pair + subscription endpoint, all three notification types, soft permission prompt, in-app notification toggle.

**Avoids:** VAPID key rotation breaking subscriptions (generate once, document persistence requirement, generate before writing any code); push permission requested on page load (double-permission pattern: in-app toggle first); stale subscriptions accumulating (try/catch + delete on 410/404); `Promise.all()` for sends (use `Promise.allSettled()` or sequential sends); VAPID private key in Next.js environment (keep in `apps/api/.env` only; `NEXT_PUBLIC_VAPID_PUBLIC_KEY` in `apps/web/.env`).

**Stack additions:** `web-push` ^3.6.7 + `@types/web-push` ^3.6.4 in `apps/api`. VAPID key generation: `npx web-push generate-vapid-keys` (one-time).

**Research flag:** Moderate complexity — push notification error handling is documented but iOS push behavior at install time needs empirical validation on a real device (simulators do not support push). The `notificationclick` → session navigation flow needs integration testing across browser/OS combinations.

### Phase Ordering Rationale

- Persistence first because it carries the only irreversible data integrity risk in v1.1. If persistence is built last, there is pressure to ship without thorough validation. Build it in isolation and stress-test it before anything depends on it.
- PWA before push because iOS push requires an installed PWA. Testing push without Phase 2 complete means testing on Android/desktop only — missing the iOS use case entirely.
- Push last because it integrates with both prior phases (service worker from Phase 2, PersistenceStore subscription storage from Phase 1) plus the existing Fastify status hook infrastructure. Having both foundations stable makes Phase 3 integration testing tractable.
- Each phase delivers standalone user value: Phase 1 alone fixes the "blank dashboard after restart" problem; Phase 1+2 gives an installable app; Phase 1+2+3 delivers the full AFK notification loop.

### Research Flags

Needs empirical validation during implementation:
- **Phase 3 (iOS push behavior):** iOS 16.4+ Web Push requires the PWA to be added to the home screen first. The exact install → subscribe → receive push notification flow needs manual testing on a real iOS device. Exact timing of when the service worker becomes push-eligible after install is not reliably documented.
- **Phase 3 (notification click navigation):** The `clients.openWindow('/?session=<id>')` flow in the service worker behaves differently depending on whether the app tab is closed, backgrounded, or foregrounded. Cross-browser behavior (Chrome, Safari, Firefox) needs empirical testing.

Standard patterns (skip research-phase):
- **Phase 1:** `better-sqlite3` synchronous write-through with schema creation on startup is a well-documented pattern. Full schema and file structure specified in ARCHITECTURE.md.
- **Phase 2:** Next.js 16 App Router manifest (`app/manifest.ts`) and static service worker (`public/sw.js`) covered in official Next.js docs with exact code. No ambiguity.

---

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | All version numbers verified from official GitHub releases and npm. `better-sqlite3` Node 22 support confirmed by maintainer discussion. `web-push` referenced in official Next.js 16 PWA guide (2026-03-25). `@serwist/next` exclusion confirmed by Serwist GitHub issue tracker. `node:sqlite` experimental status confirmed from Node.js v22 docs. |
| Features | HIGH | Feature set derived from official Next.js PWA guide, MDN Web Push API, Claude Code hooks documentation, and real-world AI workflow notification implementations. Feature dependency graph validated against architectural constraints. Anti-features reasoned from project scope (personal single-user tool). |
| Architecture | HIGH | Patterns verified against existing v1.0 codebase (examined directly). Data flow for all three new capability areas traced end-to-end. Schema design matches better-sqlite3 synchronous API constraints. Push-in-Fastify-not-Next.js decision is well-reasoned from framework architecture differences. |
| Pitfalls | HIGH (PWA/push) / MEDIUM (ring buffer ANSI) | PWA and push pitfalls sourced from official Chrome docs, MDN, Pushpad error documentation, and the npm/write-file-atomic maintainer. Ring buffer ANSI serialization pitfall is derived from node-pty behavior analysis — plausible but empirical validation during Phase 1 testing is recommended. |

**Overall confidence:** HIGH

### Gaps to Address

- **Ring buffer storage format:** Research recommends base64 encoding for chunk safety across chunk boundaries. Whether the existing `outputBuffer: string[]` in v1.0 already stores strings (not raw Buffers) affects this decision. Inspect `apps/api/src/session-manager.ts` before writing the persistence flush path. If chunks are already decoded strings, plain UTF-8 storage may be sufficient with a full-buffer atomic flush.
- **iOS push empirical behavior:** iOS 16.4+ Web Push requirement is documented but real-device testing will surface nuances — notification timing, permission prompt wording, background delivery reliability — that cannot be predicted from documentation alone. Plan for an empirical testing checkpoint in Phase 3.
- **Lazy buffer flush trade-off:** Architecture recommends flushing the ring buffer only on session close (not on every `onData` event). If the server is `SIGKILL`-ed mid-session, the active session's buffer for that session is lost (metadata survives; only buffer is lost). This is acceptable for a personal tool — document this limitation clearly, e.g., "History for sessions active at shutdown may be incomplete."

---

## Sources

### Primary (HIGH confidence)
- https://nextjs.org/docs/app/guides/progressive-web-apps — Next.js 16 official PWA guide (verified 2026-03-25); `app/manifest.ts`, `public/sw.js`, `web-push`, VAPID setup
- https://github.com/microsoft/node-pty — v1.1.0 stable; built-in TypeScript types; thread-safety constraint; PTY lifecycle patterns
- https://github.com/xtermjs/xterm.js/releases — `@xterm/xterm` canonical (unscoped `xterm` deprecated v5.4.0+); v5.5.0 latest
- https://github.com/fastify/fastify-websocket/releases — @fastify/websocket v11.2.0 for Fastify v5 (hard requirement)
- https://github.com/WiseLibs/better-sqlite3 — Node 22 support confirmed; production-ready
- https://github.com/WiseLibs/better-sqlite3/discussions/1245 — `node:sqlite` experimental/RC status in Node 22 vs better-sqlite3 production recommendation
- https://nodejs.org/api/sqlite.html — Node.js built-in sqlite experimental status confirmed
- https://www.npmjs.com/package/web-push — v3.6.7; stable; used in official Next.js PWA guide
- https://developer.mozilla.org/en-US/docs/Web/API/Push_API/Best_Practices — soft prompt rationale; permission timing
- https://web.dev/articles/push-notifications-permissions-ux — double-permission pattern (official Google guidance)
- https://web.dev/articles/push-notifications-common-notification-patterns — tag deduplication, notificationclick, payload structure
- https://pushpad.xyz/blog/web-push-errors-explained-with-http-status-codes — 410/404/429/5xx error handling patterns
- https://pushpad.xyz/blog/web-push-error-410-the-push-subscription-has-expired-or-the-user-has-unsubscribed — delete-on-410 pattern
- https://serwist.pages.dev/docs/next/getting-started — webpack requirement confirmed; Turbopack dev support status
- https://github.com/npm/write-file-atomic — atomic write-then-rename pattern; concurrent write serialization
- https://github.com/nodejs/help/issues/2346 — `fs.writeFile` race condition on high-frequency writes
- https://developer.chrome.com/docs/lighthouse/pwa/installable-manifest — installability criteria; Content-Type; scope rules
- https://github.com/anthropics/claude-code/issues/9026 — Claude CLI hangs without PTY; "not planned" fix (v1.0 context)
- https://github.com/fastify/fastify-websocket/issues/45 — Fastify WebSocket shutdown hang; preClose hook fix (v1.0 context)

### Secondary (MEDIUM confidence)
- https://www.clauderc.com/blog/2026-02-28-push-notifications-for-ai-coding-workflows/ — real-world AI workflow notification trigger events; single practitioner source but directly relevant domain
- https://dev.to/aureus_c_b3ba7f87cc34d74d49/persistence-patterns-for-ai-agents-that-survive-restarts-59ck — handoff protocol; file-based storage patterns; atomic write concerns
- https://medium.com/@deysouvik700/efficient-and-scalable-usage-of-node-js-pty-with-socket-io-for-multiple-users-402851075c4a — session manager Map pattern; thread-safety warning
- https://pqvst.com/2023/11/21/web-push-notifications/ — subscription persistence; VAPID for Chrome/Safari; expirationTime field
- https://blog.logrocket.com/nextjs-16-pwa-offline-support/ — Serwist + Turbopack/webpack bundler split
- Community consensus: Turborepo preferred over Nx for monorepos under 15 packages; zustand as standard for React client state in 2025-2026
- https://nimbalyst.com/blog/best-session-managers-for-claude-code-and-codex/ — feature landscape across existing Claude CLI web UIs (v1.0 context)

### Tertiary (LOW confidence — validate during implementation)
- rewindtty GitHub Issue #1 — ANSI byte serialization when recording PTY streams; informs base64 encoding recommendation; needs local validation against actual v1.0 outputBuffer format
- https://github.com/anthropics/claude-code/issues/13024 — feature request for structured "waiting for input" signal from Claude CLI; not merged; monitor for updates (v1.0 context)

---
*Research completed: 2026-03-26*
*Ready for roadmap: yes*
