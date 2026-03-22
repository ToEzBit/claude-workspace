# Stack Research

**Domain:** Terminal-in-browser / PTY session manager (Claude Code Web Manager)
**Researched:** 2026-03-22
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
```

**node-pty native compilation note:** node-pty requires `node-gyp`. On macOS this needs Xcode Command Line Tools (`xcode-select --install`). On Linux: `build-essential python3`. Run `pnpm rebuild node-pty` after Node version changes. The `1.1.0` stable release ships prebuilt binaries for common platforms via `node-pre-gyp` — compilation is only triggered on unsupported platforms/versions.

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

---

## Sources

- https://github.com/microsoft/node-pty — latest stable v1.1.0 (Dec 2025); TypeScript types built-in confirmed; not thread-safe warning in README — HIGH confidence
- https://github.com/xtermjs/xterm.js/releases — `xterm` package deprecated since v5.4.0; `@xterm/xterm` is canonical; latest @xterm/xterm is 5.5.0 / 6.0.0 — HIGH confidence
- https://github.com/fastify/fastify-websocket/releases — @fastify/websocket v11.2.0 supports Fastify ^5.0.0 confirmed — HIGH confidence
- https://releasebot.io/updates/fastify — Fastify latest ~5.8.2; v5 stable — HIGH confidence
- https://nextjs.org/blog/next-16-2 — Next.js 16.2.1 latest; Turbopack stable; React Compiler stable — HIGH confidence
- https://ui.shadcn.com/docs/changelog — shadcn/ui CLI v4 (March 2026); active maintenance — HIGH confidence
- https://medium.com/@deysouvik700/efficient-and-scalable-usage-of-node-js-pty-with-socket-io-for-multiple-users-402851075c4a — session manager Map pattern; thread-safety warning — MEDIUM confidence
- https://github.com/vercel/next.js/discussions/22409 — xterm.js requires `ssr: false` in Next.js confirmed — HIGH confidence (official Next.js discussion)
- WebSearch: Turborepo vs Nx for small monorepo — Turborepo preferred under 15 packages — MEDIUM confidence (multiple consistent sources)
- WebSearch: zustand as go-to client state for React 2025 — MEDIUM confidence (community consensus, multiple articles)

---

*Stack research for: Claude Code Web Manager — terminal-in-browser PTY session manager*
*Researched: 2026-03-22*
