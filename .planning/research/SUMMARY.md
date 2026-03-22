# Project Research Summary

**Project:** Claude Code Web Manager
**Domain:** Web-based PTY terminal session manager / AI CLI orchestrator
**Researched:** 2026-03-22
**Confidence:** HIGH

## Executive Summary

Claude Code Web Manager is a personal web dashboard for managing multiple Claude Code CLI sessions through a browser. This is a well-understood domain — tools like ttyd, wetty, and GoTTY establish the core architectural pattern: a long-lived Node.js backend spawns PTY processes, pipes their output over WebSocket connections, and a browser-side xterm.js instance renders the result with full ANSI fidelity. The recommended stack (Next.js 16 + Fastify 5 + node-pty 1.1.0 + @xterm/xterm 5.5) maps directly onto this pattern with excellent TypeScript support throughout. The monorepo approach (pnpm workspaces + Turborepo) with a shared `packages/types` package is both pragmatic and directly serves the project: shared discriminated union types for WebSocket messages eliminate a class of runtime bugs between frontend and backend.

The key architectural insight is that the PTY process lifecycle must be completely decoupled from the WebSocket connection lifecycle from day one. This single design decision determines whether the product is usable or not: if PTY processes are killed on WebSocket disconnect, every browser tab reload destroys active Claude Code sessions. This is not a retrofit — it must be the foundation. Similarly, the ring buffer for scrollback replay, WebSocket heartbeats for zombie process prevention, and the Fastify `preClose` shutdown hook are not polish items; they are correctness requirements that become expensive to add retroactively.

The most significant implementation risk is the Claude CLI's hard requirement for a true PTY. Claude CLI uses Ink for terminal rendering and will hang indefinitely when spawned via `child_process.spawn()` without a PTY — this is documented upstream as "not planned" to fix. The entire project therefore depends on node-pty as a non-negotiable transport, which in turn requires native compilation and restricts the backend to a Node.js (non-edge, non-serverless) runtime. This constraint is already correctly reflected in the project's architecture decision to run a separate Fastify process rather than using Next.js API routes. With that constraint accepted, the project has a clear implementation path with well-documented patterns and high-confidence tooling.

## Key Findings

### Recommended Stack

The stack is TypeScript end-to-end across a pnpm + Turborepo monorepo with two apps (`apps/web` for Next.js, `apps/server` for Fastify) and a shared `packages/types` package. This layout is not arbitrary — it enforces the correct separation between the long-lived backend PTY server and the stateless frontend UI, which cannot share a process. All version pins have hard compatibility requirements: `@fastify/websocket@^11` requires `fastify@^5`; Fastify 5 requires Node 20+; node-pty 1.1.0 prebuilts cover Node 16+ on common platforms. Node.js 22 LTS is the recommended runtime for maximum ABI stability with node-pty's native module.

**Core technologies:**
- **Next.js 16** — frontend framework with App Router + React 19; xterm.js requires `dynamic(() => ..., { ssr: false })` because it accesses `window`
- **Fastify 5** — backend HTTP + WebSocket server; the only correct choice for long-lived PTY connections that Next.js API routes cannot host
- **node-pty 1.1.0** — PTY process spawning; Microsoft-maintained; powers VS Code terminal; non-negotiable for Claude CLI compatibility
- **@xterm/xterm 5.5** — browser terminal emulator; use `@xterm/` scoped packages only (unscoped `xterm` deprecated since v5.4.0)
- **@fastify/websocket 11** — WebSocket routes in Fastify; must be v11 for Fastify v5 compatibility
- **zustand 5** — frontend session state (session list, connection status); 3 KB, no boilerplate
- **packages/types** — shared TypeScript discriminated unions for WebSocket messages; makes frontend/backend message mismatches compile errors

### Expected Features

The feature set is derived from analysis of 8+ real-world implementations (vultuk/claude-code-web, sugyan/claude-code-webui, octoally, KyleAMathews/claude-code-ui, and others). The boundary between must-have and nice-to-have is clear.

**Must have (table stakes — v1):**
- Real-time PTY output streaming via WebSocket + xterm.js — the core premise; unusable without it
- Send input to active session — without this it's a read-only log viewer
- Multi-session dashboard listing all sessions with status badges — the primary value proposition
- Create session bound to a working directory — the entry point to everything
- Kill / close a session — sessions accumulate; cleanup is mandatory
- PTY lifecycle decoupled from WebSocket — session survives tab reload; design-time decision, not a feature
- Output ring buffer (5000+ lines) with replay on reconnect — no blank terminal on reconnect
- Terminal resize sync (FitAddon → pty.resize()) — garbled output otherwise
- Smart status detection (idle / working / waiting for input / waiting for approval) — removes the need to watch terminals

**Should have (differentiators — v1.x):**
- Tool call approval UI — inline approve/deny buttons when approval prompt detected; the biggest UX win after core works
- Session naming / label — distinguishes sessions when managing 5+
- Session list sorted by status priority (waiting-for-input bubbles to top)
- Last activity timestamp — surfaces stale sessions
- Keyboard shortcuts for session switching

**Defer (v2+):**
- Session persistence across server restarts — requires process supervision or tmux backing; complex
- Per-session scrollback search
- "Recent directories" list for session creation
- Cost/token analytics

**Explicit anti-features (never build):**
- Authentication — personal local tool; use SSH tunnel or Tailscale if remote access needed
- File browser / editor — scope creep; already have IDE
- Mobile-optimized UI — PTY interaction on mobile is poor UX; desktop-first
- Multi-user / team sessions — requires auth, RBAC, tenancy — different product

### Architecture Approach

The architecture follows the established web terminal pattern (ttyd/wetty/GoTTY) adapted for a personal multi-session manager: one `IPty` instance per session stored in a `Map<sessionId, SessionRecord>` singleton on the Fastify backend, one WebSocket connection per open terminal pane, and a JSON envelope (`{ type: 'output' | 'input' | 'resize' | 'status', ... }`) for all WebSocket messages. The shared `packages/types` package defines these message shapes as TypeScript discriminated unions that both apps import. The build order maps directly to development phases: types first (no dependencies), then backend (testable with curl/wscat before frontend exists), then frontend.

**Major components:**
1. **Session Manager** (`apps/server/src/session-manager.ts`) — `Map<string, SessionRecord>` registry; `create()`, `get()`, `list()`, `close()` methods; in-process singleton, no external store
2. **PTY Layer** (`apps/server/src/pty/spawn.ts`) — node-pty spawn wrapper; `onData` → WebSocket broadcast; `onExit` → session status update; ring buffer write-through
3. **WebSocket Route** (`apps/server/src/routes/terminal-ws.ts`) — `/sessions/:id/ws`; bridges browser to PTY instance; one connection per terminal pane
4. **REST Routes** (`apps/server/src/routes/sessions.ts`) — `POST/GET/DELETE /sessions`; session CRUD
5. **Terminal Pane** (`apps/web/components/TerminalPane.tsx`) — xterm.js + FitAddon; SSR-disabled dynamic import; `useEffect`-based lifecycle; `terminal.dispose()` on unmount
6. **Session List UI** (`apps/web/app/page.tsx`) — dashboard; zustand store for session state; status badge per session
7. **Shared Types** (`packages/types`) — `WsMessage` union; `Session`, `SessionStatus`, `SessionRecord` interfaces

### Critical Pitfalls

1. **Claude CLI hangs without a true PTY** — always spawn via node-pty, never `child_process.spawn()`; set `TERM=xterm-256color` and `COLORTERM=truecolor` in spawn env; validate in the very first prototype before anything else is built
2. **PTY zombie processes on WebSocket disconnect** — implement server-side heartbeat (ping every 25–30s, terminate on 2 missed pongs); register `preClose` Fastify hook to kill all PTYs on shutdown; never rely on WebSocket `close` event alone (doesn't fire for network drops or tab crashes)
3. **Fastify WebSocket server never shuts down cleanly** — documented issue (`fastify/fastify-websocket#45`); `fastify.close()` hangs when active WebSocket connections exist; fix with `preClose` hook that explicitly closes all clients + process signal handlers with a hard 5-second exit timeout
4. **Binary/text WebSocket frame corruption for PTY data** — PTY output contains raw ANSI bytes that may be split mid-sequence across chunks; send as `Buffer` (binary frames); receive as `ArrayBuffer` on xterm.js side; never use `ws.send(data.toString())`
5. **xterm.js initialized against hidden DOM element** — `terminal.open()` silently fails if the container has zero dimensions; guard with `offsetWidth > 0` check; defer with `requestAnimationFrame` if needed; always call `terminal.dispose()` in `useEffect` cleanup

## Implications for Roadmap

The architecture's build order (types → backend → frontend) and the pitfall-to-phase mapping from PITFALLS.md converge on a clear 4-phase structure. The most critical correctness properties (PTY lifecycle independence, shutdown safety, binary framing) must all land in Phase 1 — they cannot be retrofitted without rewrites. The feature progression follows the dependency graph from FEATURES.md: session creation before session management, streaming before status detection, status detection before approval UI.

### Phase 1: Foundation — Monorepo, Types, and Core Backend

**Rationale:** The shared types package and Fastify backend are prerequisites for everything else. The architecture's build order is explicit: types first, backend second, frontend last. Every critical pitfall related to correctness (zombie processes, shutdown hang, binary framing, Claude CLI PTY requirement) belongs here because they are architectural — fixing them later requires rewrites.

**Delivers:** A working Fastify server that can spawn `claude` CLI via node-pty, maintain a session registry, expose REST CRUD for sessions, stream PTY output over WebSocket with correct binary framing, and shut down cleanly. Testable with `curl` and `wscat` before any frontend exists.

**Addresses:** Create session, kill session, real-time PTY output (backend side), PTY lifecycle decoupled from WebSocket

**Avoids:**
- Claude CLI PTY requirement (use node-pty from the start)
- PTY zombie processes (heartbeat + preClose hook in this phase)
- Fastify WebSocket shutdown hang (preClose hook wired before any session management built on top)
- Binary/text frame corruption (binary frames from the first implementation)

### Phase 2: Terminal Pane — xterm.js Frontend + WebSocket Integration

**Rationale:** Backend can be tested independently; frontend requires the backend to function. xterm.js initialization pitfalls (hidden DOM, dispose on unmount) must be addressed before multi-session UI is built on top, since multi-session switching will trigger exactly those edge cases.

**Delivers:** A browser page that opens a WebSocket to a specific session, renders PTY output in xterm.js with correct ANSI rendering, accepts keyboard input and forwards it to PTY stdin, and syncs terminal dimensions on resize.

**Addresses:** Real-time PTY output streaming (browser side), send input to session, terminal resize sync

**Avoids:**
- xterm.js on hidden DOM (guard with `offsetWidth` check before multi-session panel switching is added)
- Missing `terminal.dispose()` (wire cleanup before lifecycle becomes complex)

### Phase 3: Session Dashboard + Status Detection

**Rationale:** Multi-session management requires a working single-session terminal pane to build on. Status detection is the core UX differentiator and must precede the approval UI (which depends on the status detector identifying the "waiting for approval" state).

**Delivers:** Full session dashboard with status badges, session creation form (working directory input), multi-session switching, output ring buffer with reconnect replay, and smart status detection parsing PTY output for Claude-specific prompt patterns.

**Addresses:** Multi-session dashboard, session status indicators, working directory display, output scrollback, reconnect without losing session, smart status detection

**Avoids:**
- No scrollback on reconnect (ring buffer and replay wired in this phase, not as an afterthought)
- Status shown as "idle" while Claude is active (output-pattern-based detection, not polling)

### Phase 4: UX Polish — Approval UI and Power User Features

**Rationale:** Tool call approval is the most impactful UX feature after core works, but depends entirely on Phase 3's status detection correctly identifying the "waiting for approval" state. Power user features (keyboard shortcuts, session sorting, labels) add polish without architectural risk.

**Delivers:** Inline approve/deny UI when Claude's tool approval prompt is detected, session naming and labels, status-priority sorting (waiting-for-input bubbles to top), last activity timestamps, keyboard shortcuts for session switching.

**Addresses:** Tool call approval affordance, session naming, session list sort priority, last activity timestamp, keyboard shortcuts

**Avoids:** (no new architectural risks — builds on stable foundation)

### Phase Ordering Rationale

- **Types and backend before frontend:** Build order mandated by the dependency graph; backend is independently testable, which accelerates validation of the hardest parts (PTY lifecycle, binary framing)
- **Correctness requirements in Phase 1:** Zombie prevention, shutdown safety, and binary framing are architectural constraints that become rewrites if deferred — they are not features to add later
- **Status detection before approval UI:** The approval affordance depends on status detection having already classified the PTY output stream state; they cannot be built in the same phase without one blocking the other
- **Ring buffer planned from Phase 1, implemented in Phase 3:** The `SessionRecord` data model should include a `buffer` field from the start (Phase 1) even if replay is not wired until Phase 3 — avoids a data model migration mid-project

### Research Flags

Phases likely needing deeper research during planning:
- **Phase 3 (status detection):** Claude Code CLI does not expose a structured status API. Status must be inferred from PTY output via ANSI-stripped pattern matching. The exact prompt strings, spinner sequences, and approval prompt patterns need empirical validation against the actual Claude CLI version in use. This is documented as MEDIUM confidence in ARCHITECTURE.md.

Phases with standard patterns (skip research):
- **Phase 1 (backend foundation):** Fastify + node-pty + WebSocket pattern is well-documented; ttyd, wetty, and GoTTY serve as reference implementations. No novel patterns.
- **Phase 2 (xterm.js frontend):** xterm.js + React + Next.js integration is thoroughly documented in official xterm.js docs and the Next.js community. The `ssr: false` dynamic import pattern is confirmed via official Next.js discussions.
- **Phase 4 (UX polish):** All features are additive enhancements to stable components; no novel integration patterns.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | All version numbers verified against official GitHub releases and npm; version compatibility constraints confirmed from source (Fastify v5/WS v11 hard coupling, etc.) |
| Features | HIGH | Based on direct analysis of 8+ real-world implementations in the same domain; feature boundaries are well-established |
| Architecture | HIGH | Core patterns (one WS per pane, session manager as Map singleton, JSON envelope) corroborated by ttyd, wetty, GoTTY source analysis and node-pty + @fastify/websocket official docs |
| Pitfalls | HIGH | All critical pitfalls verified against specific GitHub issues (node-pty#382, claude-code#9026, fastify-websocket#45, xterm.js#1158, etc.) |

**Overall confidence:** HIGH

### Gaps to Address

- **Claude CLI prompt patterns for status detection:** The exact strings, ANSI sequences, and timing of Claude Code's "waiting for input", "working", and "approval prompt" states must be validated empirically during Phase 3. Approach: build a test harness that logs raw PTY output during a real Claude Code session, then derive regex patterns from observation. The feature request to expose structured status (anthropics/claude-code#13024) should be monitored — if merged, it would eliminate this gap entirely.
- **node-pty native compilation in target environment:** node-pty v1.1.0 ships prebuilts for common platforms/Node versions but falls back to compilation on others. Validate `pnpm rebuild node-pty` succeeds in the development environment before Phase 1 ends. If it fails, the fallback is `@lydell/node-pty` (drop-in API replacement with broader prebuilt coverage).

## Sources

### Primary (HIGH confidence)
- https://github.com/microsoft/node-pty — v1.1.0 stable; TypeScript types; not thread-safe warning; PTY lifecycle patterns
- https://github.com/xtermjs/xterm.js — `@xterm/xterm` canonical package (unscoped deprecated); FitAddon, AttachAddon; DOM initialization requirements
- https://github.com/fastify/fastify-websocket — v11 for Fastify 5; `preClose` shutdown pattern; WebSocket connection lifecycle
- https://nextjs.org/blog/next-16-2 — Next.js 16.2.1; Turbopack stable; `ssr: false` dynamic import for browser-only modules
- https://github.com/anthropics/claude-code/issues/9026 — Claude CLI hangs without PTY; "not planned" upstream fix confirmed
- https://github.com/fastify/fastify-websocket/issues/45 — Fastify WebSocket shutdown hang; documented known issue
- https://tsl0922.github.io/ttyd/ — ttyd architecture reference (xterm.js + WebSocket relay pattern)
- https://github.com/sorenisanerd/gotty — GoTTY architecture reference (WebSocket relay pattern)

### Secondary (MEDIUM confidence)
- https://nimbalyst.com/blog/best-session-managers-for-claude-code-and-codex/ — feature landscape analysis across existing tools
- https://github.com/vultuk/claude-code-web — multi-session, reconnect, output buffering implementation reference
- https://github.com/KyleAMathews/claude-code-ui — 4-state session status machine, kanban approach
- https://www.ksred.com/managing-multiple-claude-code-sessions-building-a-real-time-dashboard/ — observation-first MVP rationale
- https://clauderc.com/blog/2026-02-28-tmux-architecture-and-session-persistence/ — PTY session persistence architecture, ring buffer design
- https://medium.com/@deysouvik700/efficient-and-scalable-usage-of-node-js-pty-with-socket-io-for-multiple-users-402851075c4a — session manager Map pattern
- WebSearch consensus: Turborepo preferred over Nx for <15 package monorepos; zustand as standard React client state in 2025-2026

### Tertiary (LOW confidence)
- https://github.com/anthropics/claude-code/issues/13024 — feature request for structured "waiting for input" signal from Claude CLI; not merged; monitor for updates

---
*Research completed: 2026-03-22*
*Ready for roadmap: yes*
