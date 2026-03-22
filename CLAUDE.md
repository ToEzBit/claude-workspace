<!-- GSD:project-start source:PROJECT.md -->
## Project

**Claude Code Web Manager**

A personal web dashboard for managing multiple Claude Code CLI sessions through the browser. Users can spawn new `claude` CLI processes (each in its own working directory), send and receive messages in real-time via PTY, and monitor session status — all from a single web UI without touching a terminal.

**Core Value:** You can control any number of live Claude Code sessions from the browser, with full interactive PTY fidelity — no terminal required.

### Constraints

- **Tech Stack**: TypeScript/JavaScript throughout — both frontend (Next.js) and backend (Fastify)
- **PTY**: Must use interactive PTY mode (not `--print`) to support multi-turn conversation and tool approval
- **Compatibility**: node-pty requires native compilation — Node.js environment only (not edge/serverless)
- **Scope**: Personal tool — no need for auth, rate limiting, or multi-tenancy
<!-- GSD:project-end -->

<!-- GSD:stack-start source:research/STACK.md -->
## Technology Stack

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
## Monorepo Structure
## Installation
# Monorepo root
# Backend (apps/api)
# Frontend (apps/web)
# Shared types (packages/types)
# No runtime deps — TypeScript only
# shadcn/ui setup (in apps/web)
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
## Stack Patterns by Variant
- Define discriminated union types in `packages/types`:
- Both apps import from `packages/types`; mismatch is a compile error, not a runtime bug.
- Wrap in a `'use client'` component.
- Dynamic import with `ssr: false` because xterm accesses `window` and `document`:
- Initialize the `Terminal` instance in `useEffect`, not during render.
- One `IPty` instance per session; store in a `Map<string, IPty>` on the backend.
- Listen to `pty.onData` and forward to the associated WebSocket.
- Listen to `pty.onExit` and update session status; do not attempt to write to exited PTY.
- Throttle resize messages from the browser (debounce ~50ms) to avoid burst resize calls.
## Version Compatibility
| Package | Compatible With | Notes |
|---------|-----------------|-------|
| @fastify/websocket@^11 | fastify@^5 | Hard requirement; v10 for Fastify 4, v11 for Fastify 5 |
| @fastify/websocket@^10 | fastify@^4 | Do not use v4 Fastify — it reaches EOL June 30, 2025 |
| node-pty@1.1.0 | Node.js 16+ | Prebuilts available for common platforms; rebuild required after Node version change |
| @xterm/xterm@^5.5 | @xterm/addon-fit@^0.10 | All @xterm/* addons must be on the same major version series as the terminal |
| Next.js 16 | Node.js 18+ | Turbopack stable default; React 19 stable |
| Fastify 5 | Node.js 20+ | Hard minimum — will throw on Node 18 or lower |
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
<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->
## Conventions

Conventions not yet established. Will populate as patterns emerge during development.
<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->
## Architecture

Architecture not yet mapped. Follow existing patterns found in the codebase.
<!-- GSD:architecture-end -->

<!-- GSD:workflow-start source:GSD defaults -->
## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd:quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd:debug` for investigation and bug fixing
- `/gsd:execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->



<!-- GSD:profile-start -->
## Developer Profile

> Profile not yet configured. Run `/gsd:profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
