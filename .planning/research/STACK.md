# Stack Research

**Domain:** Terminal-in-browser / PTY session manager (Claude Code Web Manager)
**Researched:** 2026-03-22 (v1.0) · Updated 2026-03-26 (v1.1 additions)
**Confidence:** HIGH (core stack verified via official GitHub releases and npm; version numbers confirmed from source)

---

## Recommended Stack

### Core Technologies

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| Next.js | 16.x (latest: 16.2.1) | Frontend framework | App Router + React 19 stable; Turbopack default in v16; shadcn/ui targets it natively. Use `dynamic(() => ..., { ssr: false })` for xterm.js since it requires `window`. |
| Fastify | 5.x (latest: ~5.8.2) | Backend HTTP + WebSocket server | Fastest Node.js framework; schema-based validation; first-class TypeScript; `@fastify/websocket` v11 is its official WS plugin; correct fit for long-lived PTY + WS connections that Next.js API routes cannot host. |
| node-pty | 1.1.0 (stable) | PTY process spawning | Microsoft-maintained; powers VS Code terminal; the only production-grade PTY library for Node.js; ships built-in TypeScript types (`typings/node-pty.d.ts`); requires native compilation (node-gyp). |
| @xterm/xterm | 5.5.0 (or latest ^5) | Browser terminal emulator | Official scoped package (unscoped `xterm` is deprecated since v5.4.0). Powers VS Code, Hyper, Theia. Pure TypeScript; renders ANSI/VT correctly. Use `@xterm/` namespace for all addons. |
| TypeScript | 5.x | Language | End-to-end type safety; node-pty and @xterm/xterm ship types; Fastify has full TS generics. |
| Node.js | 22 LTS | Runtime | Fastify v5 requires Node 20+; node-pty v1.1.0 requires Node 16+. Node 22 is the current LTS and provides best native module ABI stability. |

### Supporting Libraries

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @fastify/websocket | ^11.2.0 | WebSocket routes in Fastify | Wraps the `ws` library; adds `websocket: true` route option; required for PTY-to-browser streaming. v11 supports Fastify 5 only — do not mix with v10. |
| @xterm/addon-fit | ^0.10.0 | Resize terminal to container | Always use; fires resize events that must be forwarded to node-pty's `pty.resize(cols, rows)`. |
| @xterm/addon-attach | ^0.11.x | Attach xterm to WebSocket | Handles binary/text framing between xterm and a raw WS. Use when your WS sends raw PTY bytes; skip if you handle message framing yourself. |
| @xterm/addon-web-links | ^0.11.x | Clickable URLs in terminal | Minimal cost; improves UX for file paths and URLs in claude output. |
| @xterm/addon-webgl | ^0.18.x | GPU-accelerated rendering | Use for heavy output; falls back to DOM renderer automatically on unsupported browsers. |
| zustand | ^5.x | Frontend session state | 3 KB; no boilerplate; manages session list (id, status, cwd, connection state) as a flat store. Preferable to React context for cross-component session registry. |
| uuid | ^11.x | Session ID generation | Generate stable PTY session IDs on the backend. Built-in `crypto.randomUUID()` is also fine on Node 19+. |
| tsup | ^8.x | Bundle the Fastify backend | esbuild-backed; zero-config TypeScript compilation for the backend service; `tsup --watch` for dev. Do not use ts-node in production. |
| pnpm | 9.x | Package manager + workspaces | Fastest; workspace protocol (`workspace:^`) for shared types package; Turborepo works on top of pnpm. |
| Turborepo | ^2.x | Monorepo task orchestration | Handles `dev`/`build` across `apps/web` (Next.js) and `apps/api` (Fastify) with caching. Small project — Turborepo, not Nx. |

### Development Tools

| Tool | Purpose | Notes |
|------|---------|-------|
| tsup | Fastify backend bundler | `tsup src/index.ts --watch` for dev; `tsup src/index.ts` for prod. Handles node native modules correctly via `--external node-pty`. |
| Turborepo | Monorepo task runner | `turbo dev` runs both apps in parallel; `turbo build` with caching. Config in `turbo.json`. |
| tsx | TypeScript script runner | Use for one-off scripts and seeding. Faster than ts-node; uses esbuild. |
| vitest | Unit + integration testing | Works with the monorepo setup; ESM-native; no Jest config pain. |
| eslint + @typescript-eslint | Linting | Use `@typescript-eslint/recommended-type-checked` ruleset. Share config via `packages/eslint-config`. |

---

## v1.1 Additions: Session Persistence + PWA + Push Notifications

> New packages added for v1.1. Existing stack unchanged.

### New Core Technologies (v1.1)

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| better-sqlite3 | ^12.8.0 | Session metadata + ring buffer persistence on Fastify backend | Synchronous API fits the existing single-threaded session manager pattern; fastest Node.js SQLite library; Node 22 prebuilts available; 12.8.0 published March 2026 — actively maintained. Types via `@types/better-sqlite3`. |
| web-push | ^3.6.7 | VAPID key management + sending push payloads from Fastify | Official Web Push Protocol implementation; used in the official Next.js 16 PWA guide; handles encryption, TTL, and VAPID headers; the only production-grade Node.js Web Push library; pure JS (no native compile). |

### New Supporting Libraries (v1.1)

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @types/better-sqlite3 | ^7.6.x | TypeScript types for better-sqlite3 | Always — better-sqlite3 ships no built-in types; install as devDependency in apps/api |
| @types/web-push | ^3.6.4 | TypeScript types for web-push | Always — web-push ships no built-in types; install as devDependency in apps/api |

### No New Dev Tools Required (v1.1)

The existing tsup + Turborepo + pnpm workspace pipeline handles all new code without changes. The Fastify backend already compiles via tsup with `--external better-sqlite3` (native module). The Next.js frontend needs no new build tooling — PWA manifest and service worker are static files.

---

## v1.1 Architecture Integration Points

### Session Persistence (apps/api)

- better-sqlite3 runs on the Fastify backend, main thread, same process as the session manager
- Three tables: `sessions` (id, name, cwd, flags JSON, status, created_at, updated_at), `scrollback` (session_id, seq INT, chunk TEXT), `push_subscriptions` (endpoint, keys JSON, created_at)
- Synchronous API (`db.prepare().run()`, `db.prepare().all()`) is safe — the session manager is already synchronous in structure; no async waterfall needed
- On startup: `SELECT * FROM sessions` loads all persisted records into the in-memory Map as `status: 'closed'`
- On ring buffer write: INSERT to scrollback table; cap with `DELETE FROM scrollback WHERE session_id = ? AND seq < (SELECT MAX(seq) - 2000 FROM scrollback WHERE session_id = ?)`
- On session status change: UPDATE sessions SET status = ?, updated_at = ?
- tsup config: add `--external better-sqlite3` alongside existing `--external node-pty`

### PWA Manifest (apps/web)

Next.js 16 App Router has **built-in manifest support** — no third-party plugin required.

- Create `app/manifest.ts` exporting `MetadataRoute.Manifest` — Next.js serves it at `/manifest.webmanifest` automatically
- Add 192x192 and 512x512 PNG icons to `public/`
- This satisfies the browser installability criteria (manifest + HTTPS) for "Add to Home Screen" (Android Chrome) and "Add to Dock" (macOS Safari)
- No webpack plugin, no `next.config` wrapping, no Serwist required for installability alone

For **push event handling**, create `public/sw.js` as a plain static file. Next.js serves it at `/sw.js` automatically. The service worker listens for `push` events and calls `self.registration.showNotification()`. Registration happens client-side in a `useEffect` via `navigator.serviceWorker.register('/sw.js')`.

### Push Notifications (split: frontend subscribe + backend send)

**Frontend (apps/web):**
- Register service worker in `useEffect`: `navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })`
- Subscribe to push: `registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: NEXT_PUBLIC_VAPID_PUBLIC_KEY })`
- POST the serialized `PushSubscription` to `POST /push/subscribe` on the Fastify backend
- Persist subscription presence in Zustand; re-check on mount via `pushManager.getSubscription()`
- Toggle UI calls `POST /push/unsubscribe` + `subscription.unsubscribe()`

**Backend (apps/api):**
- `webpush.setVapidDetails(mailto:..., publicKey, privateKey)` called once on startup; keys loaded from env
- `POST /push/subscribe` — upsert to `push_subscriptions` table
- `POST /push/unsubscribe` — DELETE from `push_subscriptions` by endpoint
- `webpush.sendNotification(sub, JSON.stringify({ title, body, icon }))` called inside existing status hooks: `/hooks/user-prompt` (waiting_for_input), `/hooks/stop` (idle), PTY `onExit` error handler
- Handle 410 Gone response from push service by deleting the expired subscription from SQLite

**VAPID key generation (one-time setup):**
```bash
npx web-push generate-vapid-keys
# Copy output to .env:
# NEXT_PUBLIC_VAPID_PUBLIC_KEY=...
# VAPID_PRIVATE_KEY=...
```

---

## Monorepo Structure

```
workspace/
  apps/
    web/          # Next.js 16 (shadcn/ui frontend)
    api/          # Fastify 5 (PTY + WebSocket server)
  packages/
    types/        # Shared TypeScript types (WS message shapes, session DTOs)
    eslint-config/
    tsconfig/
  pnpm-workspace.yaml
  turbo.json
  package.json
```

The `packages/types` package is the most important shared artifact — it defines the WebSocket message protocol that both the Fastify backend (sender) and Next.js frontend (receiver) depend on. This eliminates a class of runtime bugs.

---

## Installation

```bash
# Monorepo root
pnpm add -w turbo

# Backend (apps/api)
pnpm add fastify @fastify/websocket node-pty uuid
pnpm add -D typescript tsup @types/node tsx

# Frontend (apps/web)
pnpm add next react react-dom @xterm/xterm @xterm/addon-fit @xterm/addon-attach @xterm/addon-web-links zustand
pnpm add -D typescript @types/node @types/react @types/react-dom

# Shared types (packages/types)
# No runtime deps — TypeScript only

# shadcn/ui setup (in apps/web)
npx shadcn@latest init

# v1.1 additions — Backend (apps/api)
pnpm add better-sqlite3 web-push
pnpm add -D @types/better-sqlite3 @types/web-push

# v1.1 additions — Frontend (apps/web)
# NO new npm packages needed for manifest or sw.js
# app/manifest.ts = built-in Next.js 16 App Router file convention
# public/sw.js = static file, served by Next.js automatically
```

**node-pty native compilation note:** node-pty requires `node-gyp`. On macOS this needs Xcode Command Line Tools (`xcode-select --install`). On Linux: `build-essential python3`. Run `pnpm rebuild node-pty` after Node version changes. The `1.1.0` stable release ships prebuilt binaries for common platforms via `node-pre-gyp` — compilation is only triggered on unsupported platforms/versions.

**better-sqlite3 native compilation note:** Same pattern as node-pty — add `better-sqlite3` to `onlyBuiltDependencies` in `package.json` (pnpm). Run `pnpm rebuild better-sqlite3` after Node version changes. Prebuilts available for Node 22.

---

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| @fastify/websocket | socket.io | Only if you need rooms, namespaces, and automatic reconnection for multi-client broadcast. Overkill for a single-user PTY proxy; adds ~35 KB to bundle and a custom protocol that complicates native WS clients. |
| @fastify/websocket | ws (raw) | If you want minimal deps and are comfortable managing upgrade handling and route registration manually. @fastify/websocket is ws under the hood with Fastify integration added. |
| @xterm/xterm | react-xtermjs | react-xtermjs is a thin wrapper; adds React dependency to the terminal component but does not add functionality. Use it if you prefer a hook-based API. Both ship the same @xterm/xterm core. |
| node-pty | @lydell/node-pty | @lydell is a fork with prebuilt binaries for non-standard platforms. Use if node-pty native compilation consistently fails in your environment. Drop-in API replacement. |
| Turborepo | Nx | Use Nx if you have 30+ packages or need project graph analysis for affected builds. For a 2-app monorepo, Nx's setup overhead is not justified. |
| pnpm workspaces | npm workspaces | npm workspaces work but pnpm's strict node_modules layout prevents phantom dependency bugs, which matter when native modules like node-pty are involved. |
| zustand | TanStack Query | TanStack Query is for server state (fetching, caching). Use it alongside zustand if you add REST endpoints — not instead of zustand for local session state. |
| tsup | ts-node / tsx in prod | Never use ts-node or tsx in production. Compile to JS first. tsup produces a single CJS or ESM bundle. |
| better-sqlite3 | Node.js built-in `node:sqlite` | Node 22 built-in sqlite is experimental/RC status as of March 2026; still requires `--experimental-sqlite` in Node 22; breaking changes still possible. Use when it reaches stable (likely v1.2+). |
| better-sqlite3 | lowdb (JSON flat file) | No schema, no indexed queries, full JSON rewrite on every write — ring buffer capped deletes become expensive; no transaction support; not appropriate for structured session + scrollback data. |
| better-sqlite3 | keyv with file adapter | Designed for simple key-value; no relational queries; ring buffer cap requires manual management; no atomic multi-table transactions. |
| Manual `public/sw.js` | @serwist/next | Serwist requires webpack (incompatible with Turbopack default in Next.js 16 dev). Offline support is out of v1.1 scope. A 30-line manual sw.js handles push events without any build plugin. |
| Manual `public/sw.js` | @ducanh2912/next-pwa | Same webpack requirement; adds build complexity for no benefit when offline caching is not needed. |
| Manual `public/sw.js` | shadowwalker/next-pwa | Unmaintained — no commits since 2022; no Next.js App Router support. Do not use. |
| web-push | Firebase Cloud Messaging | Requires Google account, FCM SDK on client, vendor lock-in — overkill for a personal single-user tool. |

---

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| `xterm` (unscoped npm package) | Deprecated since v5.4.0 (2023); no longer maintained; new features and bugfixes go to `@xterm/xterm` only. | `@xterm/xterm` |
| `xterm-addon-*` (unscoped) | Same deprecation — all addon packages moved to `@xterm/addon-*` scope. | `@xterm/addon-fit`, `@xterm/addon-attach`, etc. |
| Next.js API routes for PTY | API routes run in short-lived serverless-style handlers. node-pty spawns long-lived processes. The process would be killed at request end. WebSocket upgrades are also unsupported in Next.js API routes without a custom server. | Fastify backend as a separate process |
| `@fastify/websocket` v10 with Fastify v5 | v10 only supports Fastify 4; v11 only supports Fastify 5. Mixing causes plugin registration errors. | Pin `@fastify/websocket@^11` with `fastify@^5` |
| Socket.io for this use case | Adds custom protocol overhead, requires matching client lib, complicates raw PTY binary passthrough. The WS binary frame is a better fit for PTY streams. | `ws` / `@fastify/websocket` directly |
| NestJS | Significant overhead and abstraction for a personal single-binary backend tool. Fastify with a thin service layer achieves the same structure with zero framework ceremony. | Fastify |
| Running node-pty across Node.js worker_threads | node-pty is explicitly not thread-safe. All PTY operations must run on the main thread or a dedicated single-threaded child process. | Main thread session manager pattern |
| `shadowwalker/next-pwa` | Unmaintained since 2022; no Next.js 13+ App Router support. | Manual `app/manifest.ts` + `public/sw.js` |
| `@serwist/next` (v1.1) | Requires webpack; breaks Turbopack dev server. Offline support is not a v1.1 requirement. | Manual `public/sw.js` for push; revisit for v1.2 if offline support added. |
| Node.js `node:sqlite` | Experimental/RC in Node 22 as of March 2026; not recommended for production; may have breaking changes. | `better-sqlite3` ^12.8.0 |
| Storing VAPID private key in source code | Security exposure even in a personal tool. | `.env` file excluded from git; document in `.env.example` |
| Storing `PushSubscription` only in memory | Lost on Fastify restart — push breaks until user re-subscribes in browser. | `push_subscriptions` table in SQLite via better-sqlite3 |

---

## Stack Patterns by Variant

**For the WebSocket message protocol (shared types):**
- Define discriminated union types in `packages/types`:
  ```typescript
  type ServerMessage =
    | { type: 'output'; sessionId: string; data: string }
    | { type: 'session_status'; sessionId: string; status: 'idle' | 'working' | 'closed' }
  type ClientMessage =
    | { type: 'input'; sessionId: string; data: string }
    | { type: 'resize'; sessionId: string; cols: number; rows: number }
  ```
- Both apps import from `packages/types`; mismatch is a compile error, not a runtime bug.

**For xterm.js in Next.js (App Router):**
- Wrap in a `'use client'` component.
- Dynamic import with `ssr: false` because xterm accesses `window` and `document`:
  ```typescript
  const TerminalPanel = dynamic(() => import('@/components/TerminalPanel'), { ssr: false })
  ```
- Initialize the `Terminal` instance in `useEffect`, not during render.

**For PTY session lifecycle:**
- One `IPty` instance per session; store in a `Map<string, IPty>` on the backend.
- Listen to `pty.onData` and forward to the associated WebSocket.
- Listen to `pty.onExit` and update session status; do not attempt to write to exited PTY.
- Throttle resize messages from the browser (debounce ~50ms) to avoid burst resize calls.

**If offline support is added in v1.2:**
- Add `@serwist/next ^9.x` and `serwist` (devDep) to apps/web
- Current release: @serwist/next 9.5.4, serwist 9.5.7 (March 2026)
- Must force webpack in next.config for dev; production builds use webpack regardless
- Not needed for v1.1 — push notifications work without offline caching

**If multiple browsers/devices need push:**
- `push_subscriptions` table already supports multiple rows per user — no schema change needed
- Send to all subscriptions on status change; handle 410 Gone response by deleting expired subscription

---

## Version Compatibility

| Package | Compatible With | Notes |
|---------|-----------------|-------|
| @fastify/websocket@^11 | fastify@^5 | Hard requirement; v10 for Fastify 4, v11 for Fastify 5 |
| @fastify/websocket@^10 | fastify@^4 | Do not use v4 Fastify — it reaches EOL June 30, 2025 |
| node-pty@1.1.0 | Node.js 16+ | Prebuilts available for common platforms; rebuild required after Node version change |
| @xterm/xterm@^5.5 | @xterm/addon-fit@^0.10 | All @xterm/* addons must be on the same major version series as the terminal |
| Next.js 16 | Node.js 18+ | Turbopack stable default; React 19 stable |
| Fastify 5 | Node.js 20+ | Hard minimum — will throw on Node 18 or lower |
| better-sqlite3@^12.8.0 | Node.js 22 LTS | Prebuilts for Node 22; add to `onlyBuiltDependencies` in pnpm package.json |
| web-push@^3.6.7 | Node.js 16+ | Pure JavaScript; no native compilation; no rebuild needed |
| @serwist/next@^9.5.4 | Next.js 13+ (webpack) | Requires webpack mode; incompatible with Turbopack dev server |

---

## Sources

- https://github.com/microsoft/node-pty — latest stable v1.1.0 (Dec 2025); TypeScript types built-in confirmed; not thread-safe warning in README — HIGH confidence
- https://github.com/xtermjs/xterm.js/releases — `xterm` package deprecated since v5.4.0; `@xterm/xterm` is canonical; latest @xterm/xterm is 5.5.0 / 6.0.0 — HIGH confidence
- https://github.com/fastify/fastify-websocket/releases — @fastify/websocket v11.2.0 supports Fastify ^5.0.0 confirmed — HIGH confidence
- https://releasebot.io/updates/fastify — Fastify latest ~5.8.2; v5 stable — HIGH confidence
- https://nextjs.org/blog/next-16-2 — Next.js 16.2.1 latest; Turbopack stable; React Compiler stable — HIGH confidence
- https://ui.shadcn.com/docs/changelog — shadcn/ui CLI v4 (March 2026); active maintenance — HIGH confidence
- https://nextjs.org/docs/app/guides/progressive-web-apps — Official Next.js 16 PWA guide (updated 2026-03-25); recommends `app/manifest.ts` + manual `public/sw.js` + `web-push`; Serwist mentioned only for optional offline support — HIGH confidence
- https://www.npmjs.com/package/better-sqlite3 — version 12.8.0, published March 2026; Node 22 compatible — HIGH confidence
- https://github.com/WiseLibs/better-sqlite3/discussions/1245 — Node.js built-in sqlite vs better-sqlite3; built-in still experimental/RC in Node 22 as of March 2026; better-sqlite3 recommended for production — HIGH confidence
- https://nodejs.org/api/sqlite.html — Node.js built-in sqlite experimental/RC status confirmed — HIGH confidence
- https://www.npmjs.com/package/web-push — version 3.6.7; last published ~2 years ago but stable and used in official Next.js guide — HIGH confidence
- https://www.npmjs.com/package/@types/web-push — version 3.6.4 — HIGH confidence
- https://www.npmjs.com/package/@serwist/next — version 9.5.4, published March 2026 — HIGH confidence
- https://serwist.pages.dev/docs/next/getting-started — Serwist requires webpack; install: `npm i @serwist/next && npm i -D serwist` — MEDIUM confidence (docs don't state Next.js 16 explicitly; community sources confirm compatibility)
- https://medium.com/@deysouvik700/efficient-and-scalable-usage-of-node-js-pty-with-socket-io-for-multiple-users-402851075c4a — session manager Map pattern; thread-safety warning — MEDIUM confidence
- https://github.com/vercel/next.js/discussions/22409 — xterm.js requires `ssr: false` in Next.js confirmed — HIGH confidence (official Next.js discussion)
- WebSearch: Turborepo vs Nx for small monorepo — Turborepo preferred under 15 packages — MEDIUM confidence (multiple consistent sources)
- WebSearch: zustand as go-to client state for React 2025 — MEDIUM confidence (community consensus, multiple articles)

---

*Stack research for: Claude Code Web Manager — terminal-in-browser PTY session manager*
*v1.0 researched: 2026-03-22 | v1.1 additions researched: 2026-03-26*
