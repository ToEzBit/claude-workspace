# Architecture Research

**Domain:** Web-based PTY terminal session manager (multi-session Claude Code CLI manager)
**Researched:** 2026-03-22
**Confidence:** HIGH — core patterns corroborated by node-pty docs, @fastify/websocket docs, Turborepo docs, and multiple real-world implementations (ttyd, wetty, GoTTY source analysis)

## Standard Architecture

### System Overview

```
┌──────────────────────────────────────────────────────────────────┐
│                        Browser (Next.js)                          │
│                                                                   │
│  ┌──────────────────┐       ┌───────────────────────────────┐    │
│  │  Session List UI  │       │    Terminal Pane (xterm.js)   │    │
│  │  (dashboard)      │       │    per selected session       │    │
│  └────────┬─────────┘       └──────────────┬────────────────┘    │
│           │ REST (CRUD)                     │ WebSocket           │
├───────────┼─────────────────────────────────┼────────────────────┤
│                        Fastify Server                             │
│                                                                   │
│  ┌─────────────────────────────────────────────────────────┐     │
│  │                   Session Manager                        │     │
│  │  Map<sessionId, SessionRecord>                           │     │
│  │  - create / list / close sessions                        │     │
│  │  - track status: idle | working | waiting | closed       │     │
│  └────────┬──────────────────────────────────┬─────────────┘     │
│           │ spawn / write / kill              │ onData / onExit   │
│  ┌────────▼──────────────────────────────────▼─────────────┐     │
│  │                   PTY Layer (node-pty)                    │     │
│  │  IPty instance per session                               │     │
│  │  - pty.onData  → forward to WebSocket subscribers        │     │
│  │  - pty.onExit  → mark session closed, notify browser     │     │
│  │  - pty.resize  → called on xterm FitAddon resize event   │     │
│  └────────┬─────────────────────────────────────────────────┘     │
│           │ fork subprocess                                       │
│  ┌────────▼────────────────────────────────────────────────┐     │
│  │          claude CLI processes (one per session)           │     │
│  │  each spawned in its own cwd, interactive PTY mode       │     │
│  └──────────────────────────────────────────────────────────┘     │
├──────────────────────────────────────────────────────────────────┤
│                    Shared Package (@claude-manager/types)          │
│          TypeScript types: Session, SessionStatus, WsMessage      │
└──────────────────────────────────────────────────────────────────┘
```

### Component Responsibilities

| Component | Responsibility | Implementation |
|-----------|----------------|----------------|
| Session List UI | Dashboard: list all sessions with status badges, create/close controls | Next.js page + React state, polls or subscribes to session events |
| Terminal Pane | Render PTY output with full fidelity, capture keystrokes, handle resize | xterm.js + FitAddon + AttachAddon (or manual onData wiring) |
| WebSocket Client | Bidirectional byte stream between browser and a single session's PTY | Native browser WebSocket, one connection per open terminal pane |
| Fastify HTTP Routes | REST CRUD for sessions: POST /sessions, GET /sessions, DELETE /sessions/:id | @fastify/websocket + standard Fastify routes |
| WebSocket Route | Per-session WebSocket endpoint: /sessions/:id/ws — bridges browser to PTY | @fastify/websocket route handler, maps conn to PTY instance |
| Session Manager | In-process registry: Map<string, SessionRecord> holding IPty + metadata | Singleton class in Fastify server, no external store needed (single-user) |
| PTY Layer | Fork and lifecycle-manage node-pty IPty instances | node-pty spawn(), onData, onExit, resize, kill |
| Shared Types Package | TypeScript interfaces shared between frontend and backend | packages/types — plain .ts, no build step needed with project references |

## Recommended Project Structure

```
claude-manager/
├── apps/
│   ├── web/                          # Next.js frontend
│   │   ├── app/
│   │   │   ├── page.tsx              # Session dashboard
│   │   │   └── sessions/[id]/
│   │   │       └── page.tsx          # Terminal pane for a session
│   │   ├── components/
│   │   │   ├── SessionList.tsx       # Dashboard list component
│   │   │   ├── TerminalPane.tsx      # xterm.js wrapper
│   │   │   └── StatusBadge.tsx       # idle/working/waiting/closed
│   │   ├── lib/
│   │   │   ├── api.ts                # HTTP client for session CRUD
│   │   │   └── useTerminalSocket.ts  # WebSocket hook for terminal I/O
│   │   ├── package.json
│   │   └── tsconfig.json
│   │
│   └── server/                       # Fastify backend
│       ├── src/
│       │   ├── index.ts              # Fastify app entry, register plugins
│       │   ├── session-manager.ts    # SessionManager class (Map registry)
│       │   ├── routes/
│       │   │   ├── sessions.ts       # REST: POST/GET/DELETE /sessions
│       │   │   └── terminal-ws.ts    # WS: /sessions/:id/ws
│       │   └── pty/
│       │       └── spawn.ts          # node-pty spawn wrapper, options
│       ├── package.json
│       └── tsconfig.json
│
├── packages/
│   └── types/                        # Shared TypeScript types
│       ├── src/
│       │   ├── session.ts            # Session, SessionStatus, SessionRecord
│       │   └── ws-messages.ts        # WsMessage union type (data | resize | status)
│       ├── package.json
│       └── tsconfig.json
│
├── turbo.json
├── pnpm-workspace.yaml
├── package.json                      # root — private: true
└── tsconfig.base.json                # shared TS base config
```

### Structure Rationale

- **apps/web vs apps/server:** Keeps frontend and backend independently runnable and deployable. Next.js API routes are explicitly NOT used for PTY — they run in edge/serverless contexts incompatible with node-pty native modules.
- **packages/types:** A pure TypeScript package (no build step required when using `tsconfig.json` project references) prevents type drift between frontend API calls and backend route handlers. Both apps declare it as a workspace dependency.
- **server/routes/ split:** Separating REST routes from WebSocket routes keeps each small. WebSocket handlers have a fundamentally different lifecycle (long-lived connections) and shouldn't share a file with short-lived HTTP handlers.
- **server/pty/:** Isolates the node-pty spawn logic, making it easy to mock in tests and to adjust spawn options (env vars, cwd, cols/rows defaults) without touching session management logic.

## Architectural Patterns

### Pattern 1: One WebSocket Connection Per Session Pane

**What:** Each time the browser opens a terminal pane for session ID `X`, it opens a new WebSocket connection to `/sessions/X/ws`. The server side holds a reference to the IPty instance for `X` and wires the socket's messages to the PTY.

**When to use:** Always — for this project. This is the standard pattern used by ttyd, wetty, and GoTTY.

**Trade-offs:** Simple to reason about; no multiplexing complexity. A user with two panes open simultaneously creates two WebSocket connections, both wired to the same PTY (both see all output). This is acceptable for a single-user tool.

**Example:**
```typescript
// server/routes/terminal-ws.ts
fastify.get('/sessions/:id/ws', { websocket: true }, (connection, req) => {
  const session = sessionManager.get(req.params.id);
  if (!session) { connection.close(4004, 'Session not found'); return; }

  // PTY → browser
  const dataDisposable = session.pty.onData((data) => {
    if (connection.readyState === connection.OPEN) connection.send(data);
  });

  // browser → PTY
  connection.on('message', (msg) => {
    const parsed: WsMessage = JSON.parse(msg.toString());
    if (parsed.type === 'input') session.pty.write(parsed.data);
    if (parsed.type === 'resize') session.pty.resize(parsed.cols, parsed.rows);
  });

  connection.on('close', () => dataDisposable.dispose());
});
```

### Pattern 2: Session Manager as In-Process Singleton

**What:** A plain TypeScript class holding a `Map<string, SessionRecord>`. Provides `create()`, `get()`, `list()`, `close()` methods. Registered on the Fastify instance at startup via a plugin.

**When to use:** Single-user, single-process deployment. No Redis, no DB — sessions are ephemeral; they don't need to survive a server restart.

**Trade-offs:** Zero infrastructure overhead. Sessions are lost on server restart. Acceptable for a personal local tool; would need a persistence layer for a multi-user or production scenario.

**Example:**
```typescript
// server/session-manager.ts
export interface SessionRecord {
  id: string;
  cwd: string;
  status: SessionStatus;
  pty: IPty;
  createdAt: Date;
}

export class SessionManager {
  private sessions = new Map<string, SessionRecord>();

  create(cwd: string): SessionRecord { /* spawn PTY, insert into map */ }
  get(id: string): SessionRecord | undefined { return this.sessions.get(id); }
  list(): SessionRecord[] { return [...this.sessions.values()]; }
  close(id: string): void { /* pty.kill(), update status, keep record for history */ }
}
```

### Pattern 3: JSON Envelope for WebSocket Messages

**What:** All WebSocket messages (both directions) are JSON with a `type` discriminant. Raw PTY output bytes are base64-encoded or sent as strings.

**When to use:** Always — avoids the complexity of binary framing and makes client-side handling straightforward with TypeScript discriminated unions.

**Trade-offs:** ~33% size overhead for base64 vs raw binary. Irrelevant at the scale of a personal tool with <10 sessions. Binary framing (like ttyd's protocol) would be an over-engineering choice here.

**Example:**
```typescript
// packages/types/src/ws-messages.ts
export type WsMessage =
  | { type: 'input'; data: string }         // browser → server
  | { type: 'resize'; cols: number; rows: number }  // browser → server
  | { type: 'output'; data: string }        // server → browser (PTY data)
  | { type: 'status'; status: SessionStatus }  // server → browser (state change)
```

## Data Flow

### PTY Output → Browser (the critical path)

```
claude CLI process
    │ writes to stdout/stderr
    ▼
node-pty IPty.onData(data: string)
    │ fires on every chunk of output
    ▼
SessionManager event handler
    │ optionally: parse ANSI output to infer SessionStatus change
    ▼
Fastify WebSocket route handler
    │ checks connection.readyState === OPEN
    │ wraps in { type: 'output', data }
    ▼
WebSocket frame sent over TCP
    ▼
Browser WebSocket.onmessage
    │ parse JSON envelope
    ▼
xterm.js term.write(data)
    │
    ▼
Terminal rendered in browser
```

### Browser Keystroke → PTY (user input path)

```
User types in xterm.js
    │ xterm onData event fires
    ▼
useTerminalSocket hook
    │ JSON.stringify({ type: 'input', data })
    ▼
WebSocket.send()
    ▼
Fastify WebSocket route handler
    │ parse message, route by type
    ▼
session.pty.write(data)
    ▼
claude CLI process stdin
```

### Session Status Tracking

```
PTY onData output chunk
    │
    ▼
Heuristic parser (strip ANSI, match patterns)
    │  "? Do you want to proceed" → waiting_for_input
    │  Spinner/activity chars     → working
    │  Shell prompt returned      → idle
    ▼
SessionRecord.status updated
    │
    ▼
Broadcast { type: 'status', status } over WebSocket
    │ (and to any GET /sessions poll)
    ▼
Browser StatusBadge re-renders
```

**Note (MEDIUM confidence):** Claude Code CLI does not expose a structured status API. Status must be inferred from PTY output heuristics — ANSI-stripped text pattern matching. The exact prompts and spinner sequences should be validated empirically during implementation.

### Session Creation (REST flow)

```
Browser POST /sessions { cwd: '/path/to/project' }
    ▼
Fastify route handler
    │ validate cwd exists
    ▼
sessionManager.create(cwd)
    │ pty.spawn('claude', [], { cwd, cols: 220, rows: 50 })
    │ assign UUID, set status: 'idle'
    │ register onExit cleanup handler
    ▼
Return { id, status, cwd, createdAt }
    ▼
Browser adds session to list, can now open /sessions/:id WebSocket
```

## Scaling Considerations

This is a personal, single-user local tool. The following is for completeness, not a recommendation to over-engineer.

| Scale | Architecture Adjustments |
|-------|--------------------------|
| 1-10 sessions (target) | In-process Map, single Fastify process, no external deps — current design |
| 10-50 sessions | node-pty is not thread-safe; stay single-threaded, but watch memory per IPty instance |
| Multi-user / remote | Add Redis session store, authentication, and per-user session isolation — out of scope |

### Scaling Priorities

1. **First bottleneck:** node-pty memory per session — each IPty instance holds a PTY buffer. Mitigate by enforcing a maximum concurrent session limit and auto-closing idle sessions.
2. **Second bottleneck:** WebSocket connection overhead — negligible for <20 sessions on local hardware.

## Anti-Patterns

### Anti-Pattern 1: Using Next.js API Routes for PTY

**What people do:** Put the Fastify/node-pty logic inside Next.js `app/api/` route handlers.

**Why it's wrong:** Next.js API routes can run in edge/serverless runtimes that do not support native Node.js modules. Even in Node.js mode, API routes are not designed for long-lived connections or persistent subprocess management. A server restart wipes all PTY state with no clean shutdown.

**Do this instead:** Run a separate Fastify process (`apps/server/`) as a long-lived Node.js server. The Next.js frontend is purely a UI layer that talks to it over HTTP and WebSocket.

### Anti-Pattern 2: One Shared WebSocket for All Sessions

**What people do:** Open a single WebSocket from the browser and multiplex all sessions over it using a session ID in the message envelope.

**Why it's wrong:** Adds multiplexing complexity (message ordering, backpressure per session) with no benefit for a single-user tool. If one session produces a burst of output, it delays messages for other sessions.

**Do this instead:** One WebSocket connection per terminal pane. Simple 1:1 mapping. The browser opens a new connection when a user switches to a session pane, closes it when they navigate away.

### Anti-Pattern 3: Storing PTY Buffer in the Session Record

**What people do:** Accumulate all PTY output in a string/buffer on the SessionRecord so late-connecting clients can replay history.

**Why it's wrong:** Unbounded memory growth. A long Claude Code session can produce megabytes of output.

**Do this instead:** Store only a fixed-size ring buffer (e.g., last 10,000 lines) for reconnect replay, or use xterm.js's built-in scrollback buffer on the client side. For this personal tool, losing history on reconnect is acceptable.

### Anti-Pattern 4: Killing the PTY on WebSocket Disconnect

**What people do:** Call `pty.kill()` when the WebSocket connection closes.

**Why it's wrong:** The browser may disconnect due to a page refresh or navigation, not because the user intended to stop the Claude Code session. Killing the PTY abandons a running job.

**Do this instead:** Keep the PTY alive when the WebSocket disconnects. The session status continues to be tracked in the SessionManager. A new WebSocket connection to the same session ID reconnects to the live PTY. Explicit `DELETE /sessions/:id` is the only way to kill the process.

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| claude CLI | node-pty spawn as subprocess | Must be in PATH; version compatibility with interactive PTY mode should be validated at startup |
| xterm.js | npm package in apps/web | Use FitAddon for responsive resize; do NOT use AttachAddon (it expects raw WebSocket binary, not JSON envelope) |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| apps/web ↔ apps/server (REST) | HTTP JSON over localhost | Use a shared base URL env var (NEXT_PUBLIC_API_URL) |
| apps/web ↔ apps/server (streaming) | WebSocket over localhost | ws:// in dev; upgrade to wss:// if deployed behind TLS proxy |
| apps/server ↔ packages/types | TypeScript import (workspace dep) | No build step needed if tsconfig uses `paths` or project references |
| apps/web ↔ packages/types | TypeScript import (workspace dep) | Same types used for fetch() response shapes and WsMessage parsing |

## Build Order Implications

Dependencies constrain what can be built independently:

1. **packages/types** — No dependencies. Build first. All other packages depend on it.
2. **apps/server** — Depends only on packages/types. Can be built and tested with `curl`/`wscat` before the frontend exists.
3. **apps/web** — Depends on packages/types and needs apps/server running to function. Build last.

This maps directly to a phase-by-phase roadmap: backend PTY + REST first, WebSocket streaming second, frontend UI third.

## Sources

- node-pty TypeScript interface: https://www.jsdocs.io/package/node-pty
- node-pty usage examples and thread-safety note: https://deepwiki.com/microsoft/node-pty/6-usage-examples
- @fastify/websocket route pattern and connection lifecycle: https://betterstack.com/community/guides/scaling-nodejs/fastify-websockets/
- @fastify/websocket npm package: https://www.npmjs.com/package/@fastify/websocket
- xterm.js + node-pty + WebSocket data flow: https://ashishpoudel.substack.com/p/web-terminal-with-xtermjs-node-pty
- ttyd architecture (xterm.js + libwebsockets): https://tsl0922.github.io/ttyd/
- GoTTY architecture (WebSocket relay pattern): https://github.com/sorenisanerd/gotty
- Turborepo monorepo structure (apps/ + packages/): https://turborepo.dev/docs/crafting-your-repository/structuring-a-repository
- pnpm workspaces: https://pnpm.io/workspaces

---
*Architecture research for: Web-based multi-session Claude Code CLI manager*
*Researched: 2026-03-22*
