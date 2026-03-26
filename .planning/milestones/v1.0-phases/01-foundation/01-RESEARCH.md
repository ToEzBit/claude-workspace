# Phase 1: Foundation - Research

**Researched:** 2026-03-22
**Domain:** Fastify 5 backend, node-pty session management, pnpm + Turborepo monorepo scaffolding, WebSocket JSON framing
**Confidence:** HIGH

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Monorepo Scaffolding**
- D-01: Full skeleton created in Phase 1: `apps/web` (Next.js stub), `apps/api` (Fastify), `packages/types` (shared TS types). Phase 2 adds code to an already-structured repo — no restructuring needed.
- D-02: Shared PTY message types live in `packages/types/src/index.ts`. Both apps import from it. Single source of truth; compile-time safety across the WS boundary.
- D-03: Full `turbo.json` configured in Phase 1. `turbo dev` runs both apps in parallel. `turbo build` works with caching. Phase 2 just adds to this.
- D-04: Root `tsconfig.base.json` with project references. Each app extends the base. `packages/types` is a project reference. Consistent compiler settings across all packages.

**WebSocket Message Protocol**
- D-05: All WebSocket messages are JSON-framed. Single protocol handles all message types over one bidirectional connection per session.
  - PTY output → `{ type: 'output', data: string }` (string payload, UTF-8)
  - Keyboard input → `{ type: 'input', data: string }` (client → server)
  - Terminal resize → `{ type: 'resize', cols: number, rows: number }` (client → server)
- D-06: Input and output share the same WebSocket connection. Client sends `{ type: 'input' }` upstream; server writes to PTY. One connection per session, fully bidirectional.
- D-07: No protocol versioning in Phase 1. Personal tool — protocol changes will be coordinated. Add versioning only if it becomes a pain point.

**Session REST API Contract**
- D-08: `POST /sessions` accepts `{ cwd: string }` only. Name and CLI flags are Phase 3/4 additions. Terminal size sent via resize message after WS connect.
- D-09: `POST /sessions` success response: `{ id: string (uuid), cwd: string, status: 'running', createdAt: string (ISO8601) }`. Client has everything needed to connect to WS immediately.
- D-10: `GET /sessions` returns a flat array: `[{ id, cwd, status, createdAt }]`. No pagination wrapper — personal tool with <20 sessions.
- D-11: Standard HTTP status codes + JSON error body. `404` for unknown session, `400` for bad request. Error shape: `{ error: string, code: string }`. Example: `{ error: 'Session not found', code: 'SESSION_NOT_FOUND' }`.

### Claude's Discretion
- PTY default cols/rows (suggest 80×24 as initial size before first resize message)
- In-memory Map for session registry (no disk persistence in Phase 1 — server restart = sessions lost)
- node-pty spawn args for `claude` CLI (e.g., `['--no-color', ...]` vs defaults)
- Graceful shutdown timeout before force-killing PTY processes on SIGTERM

### Deferred Ideas (OUT OF SCOPE)
- Output buffering / scrollback ring buffer — Phase 3 (TERM-04)
- Session name/label — Phase 3 (SESS-03)
- Custom CLI flags on session creation — Phase 4 (SESS-04)
- Tool call approval via WebSocket — Phase 4 (STAT-02)
- Status detection (idle/working/waiting) — Phase 3 (STAT-01)
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| SESS-01 | User can create a new session by specifying a working directory path | POST /sessions handler; node-pty spawn pattern; uuid generation; in-memory Map registry |
| SESS-02 | User can kill/close an active session from the dashboard or terminal view | DELETE /sessions/:id; pty.kill() with SIGTERM then SIGKILL fallback; session status update to 'closed' |
</phase_requirements>

---

## Summary

Phase 1 is a backend-only milestone: scaffold the monorepo, implement the Fastify API server, integrate node-pty for Claude Code process management, expose REST CRUD and WebSocket streaming, and shut down cleanly. No browser UI is needed — curl and wscat are the acceptance test tools.

The stack is fully specified in CLAUDE.md and the CONTEXT.md decisions. All library choices are locked: Fastify 5 + `@fastify/websocket` v11 for the HTTP/WS layer, node-pty 1.1.0 for PTY spawning, pnpm workspaces + Turborepo 2.x for monorepo orchestration, tsup for backend bundling, and vitest for testing. The research focus is on verifying correct API usage, integration patterns, and shutdown behavior — not on selecting libraries.

The key architectural insight for this phase is that PTY lifecycle must be completely decoupled from WebSocket lifecycle. A WebSocket connection is a view into a running PTY; closing the connection must not kill the process. This requires the session registry (a `Map<string, SessionRecord>`) to be the authoritative store of PTY instances, with WebSocket connections registered and deregistered independently.

**Primary recommendation:** Implement the session manager as a singleton service class owning the `Map<string, IPty>`, plug it into Fastify as a decorated instance, and handle SIGTERM by iterating the map and calling `pty.kill()` on each entry before closing the server.

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| fastify | 5.8.2 | HTTP server + route framework | Fastest Node.js framework; schema validation; first-class TS generics; required for long-lived PTY connections |
| @fastify/websocket | 11.2.0 | WebSocket route support | Official Fastify plugin wrapping `ws`; `{ websocket: true }` route option; v11 required for Fastify 5 |
| node-pty | 1.1.0 | PTY process spawning | Microsoft-maintained; powers VS Code terminal; only production-grade PTY library for Node.js; ships TypeScript types |
| uuid | 13.0.0 | Session ID generation | Stable UUIDs for session keys; `crypto.randomUUID()` (Node 19+) is also acceptable |
| close-with-grace | 2.5.0 | Graceful SIGTERM handling | Fastify-team recommended; handles SIGTERM/SIGINT; delays exit until cleanup completes |
| typescript | 5.x | Language | End-to-end type safety; all core libraries ship types |
| tsup | 8.5.1 | Backend bundler (esbuild) | Zero-config TS compilation; `--external node-pty` handles native modules; `--watch` for dev |
| turbo | 2.8.20 | Monorepo task orchestration | `turbo dev` parallel; `turbo build` with caching; `persistent: true` for dev tasks |
| pnpm | 10.x | Package manager + workspaces | `pnpm-workspace.yaml` declares `apps/*` and `packages/*`; strict layout prevents phantom dep bugs with native modules |
| vitest | 4.1.0 | Unit + integration testing | ESM-native; works with pnpm monorepo; no Jest config overhead |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| next | 16.2.1 | Frontend stub (Phase 1 scaffold only) | Create `apps/web` skeleton now so Phase 2 adds code without restructuring |
| @types/ws | ^8 | TypeScript types for ws socket | Required by @fastify/websocket in TypeScript projects |
| @types/node | ^22 | Node.js types | Required for process, Buffer, signal handling |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| close-with-grace | Manual process.on('SIGTERM') | Manual approach works but close-with-grace handles edge cases (double signal, uncaught errors during shutdown); worth the dependency |
| uuid | crypto.randomUUID() | Built-in on Node 19+; uuid package is more portable if Node version constraint changes |

**Installation (apps/api):**
```bash
pnpm add fastify @fastify/websocket close-with-grace uuid
pnpm add -D typescript @types/node @types/ws tsup vitest
# native module — requires node-gyp
pnpm add node-pty
```

**Installation (root/monorepo):**
```bash
pnpm add -D turbo typescript
```

**Version verification (confirmed 2026-03-22):**
```
fastify: 5.8.2
@fastify/websocket: 11.2.0
node-pty: 1.1.0
uuid: 13.0.0
close-with-grace: 2.5.0
vitest: 4.1.0
next: 16.2.1
turbo: 2.8.20
pnpm: 10.32.1
tsup: 8.5.1
```

---

## Architecture Patterns

### Recommended Project Structure
```
workspace/                        # monorepo root
├── pnpm-workspace.yaml           # declares apps/* and packages/*
├── package.json                  # root — private, turbo scripts
├── turbo.json                    # pipeline: build, dev, test
├── tsconfig.base.json            # shared compiler options
├── apps/
│   ├── api/                      # Fastify backend
│   │   ├── package.json
│   │   ├── tsconfig.json         # extends ../../tsconfig.base.json
│   │   ├── tsup.config.ts        # external: ['node-pty']
│   │   └── src/
│   │       ├── index.ts          # server entry: register plugins, listen, SIGTERM
│   │       ├── app.ts            # fastify instance factory (testable without HTTP)
│   │       ├── session-manager.ts # Map<string, SessionRecord>, PTY lifecycle
│   │       └── routes/
│   │           ├── sessions.ts   # POST, GET, DELETE /sessions
│   │           └── sessions-ws.ts# GET /sessions/:id/ws { websocket: true }
│   └── web/                      # Next.js stub (Phase 1: skeleton only)
│       ├── package.json
│       ├── tsconfig.json
│       └── src/app/page.tsx      # placeholder "Coming in Phase 2"
└── packages/
    └── types/                    # shared TypeScript types only
        ├── package.json          # no runtime deps
        └── src/index.ts          # WsMessage union type, SessionRecord, etc.
```

### Pattern 1: Fastify App Factory (testable separation)
**What:** Export a `buildApp()` function that creates and configures the Fastify instance without calling `listen()`. Server entry `index.ts` calls `buildApp()` then `app.listen()`. Tests call `buildApp()` and use `app.inject()` — no port needed.
**When to use:** Always. This is the canonical Fastify testing pattern.
**Example:**
```typescript
// Source: https://fastify.dev/docs/latest/Reference/TypeScript/
// apps/api/src/app.ts
import Fastify from 'fastify'
import websocket from '@fastify/websocket'
import { sessionRoutes } from './routes/sessions.js'
import { sessionWsRoutes } from './routes/sessions-ws.js'
import { SessionManager } from './session-manager.js'

export async function buildApp() {
  const app = Fastify({ logger: true })
  const sessions = new SessionManager()

  app.decorate('sessions', sessions)

  await app.register(websocket)
  await app.register(sessionRoutes)
  await app.register(sessionWsRoutes)

  return app
}
```

### Pattern 2: Session Manager (Map registry, PTY ownership)
**What:** A class that owns `Map<string, SessionRecord>`. PTY instances live here, not in route handlers. WebSocket connections are stored separately and cleaned up on close without touching the PTY.
**When to use:** Core pattern for PTY lifecycle decoupling.
**Example:**
```typescript
// Source: node-pty API + pattern adapted from CLAUDE.md
// apps/api/src/session-manager.ts
import * as pty from 'node-pty'
import type { IPty } from 'node-pty'
import { randomUUID } from 'crypto'

interface SessionRecord {
  id: string
  pty: IPty
  cwd: string
  status: 'running' | 'closed'
  createdAt: string
}

export class SessionManager {
  private sessions = new Map<string, SessionRecord>()

  create(cwd: string): SessionRecord {
    const id = randomUUID()
    const ptyProcess = pty.spawn('claude', [], {
      name: 'xterm-256color',
      cols: 80,
      rows: 24,
      cwd,
      env: process.env as Record<string, string>,
    })

    const record: SessionRecord = {
      id,
      pty: ptyProcess,
      cwd,
      status: 'running',
      createdAt: new Date().toISOString(),
    }

    ptyProcess.onExit(() => {
      record.status = 'closed'
    })

    this.sessions.set(id, record)
    return record
  }

  get(id: string): SessionRecord | undefined {
    return this.sessions.get(id)
  }

  list(): SessionRecord[] {
    return Array.from(this.sessions.values())
  }

  kill(id: string): boolean {
    const record = this.sessions.get(id)
    if (!record || record.status === 'closed') return false
    try {
      record.pty.kill('SIGTERM')
    } catch {
      try { record.pty.kill('SIGKILL') } catch { /* already dead */ }
    }
    record.status = 'closed'
    return true
  }

  killAll(): void {
    for (const [id] of this.sessions) {
      this.kill(id)
    }
  }
}
```

### Pattern 3: WebSocket Route with JSON framing
**What:** Register `{ websocket: true }` route. Attach `pty.onData` listener that sends `{ type: 'output', data }` JSON frames. Parse incoming messages to route `input` and `resize` to PTY. Detach listener on socket close — PTY keeps running.
**When to use:** The only WS route pattern for this project (D-05, D-06).
**Example:**
```typescript
// Source: @fastify/websocket README + node-pty API
// apps/api/src/routes/sessions-ws.ts
import type { FastifyPluginAsync } from 'fastify'
import type { IDisposable } from 'node-pty'

export const sessionWsRoutes: FastifyPluginAsync = async (app) => {
  app.get<{ Params: { id: string } }>(
    '/sessions/:id/ws',
    { websocket: true },
    (socket, req) => {
      const record = app.sessions.get(req.params.id)
      if (!record || record.status === 'closed') {
        socket.close(1008, 'Session not found or closed')
        return
      }

      // Forward PTY output → browser
      const dataListener: IDisposable = record.pty.onData((data) => {
        if (socket.readyState === socket.OPEN) {
          socket.send(JSON.stringify({ type: 'output', data }))
        }
      })

      // Forward browser input → PTY
      socket.on('message', (raw) => {
        try {
          const msg = JSON.parse(raw.toString())
          if (msg.type === 'input') {
            record.pty.write(msg.data)
          } else if (msg.type === 'resize') {
            record.pty.resize(msg.cols, msg.rows)
          }
        } catch { /* malformed JSON — ignore */ }
      })

      // Detach listener on close — PTY keeps running
      socket.on('close', () => {
        dataListener.dispose()
      })
    }
  )
}
```

**CRITICAL:** Attach all `socket.on()` listeners synchronously within the handler body. Any async gap before listener attachment risks dropped messages. This is documented in the @fastify/websocket README.

### Pattern 4: Graceful Shutdown
**What:** Use `close-with-grace` to register a shutdown handler. On SIGTERM: call `sessions.killAll()`, then `app.close()`. Use `onClose` hook for cleanup.
**When to use:** Always — prevents zombie claude processes on server restart.
**Example:**
```typescript
// Source: Fastify team recommendation for close-with-grace
// apps/api/src/index.ts
import closeWithGrace from 'close-with-grace'
import { buildApp } from './app.js'

const app = await buildApp()

const closeListeners = closeWithGrace({ delay: 500 }, async ({ err }) => {
  if (err) app.log.error(err)
  app.sessions.killAll()   // kill all PTY processes
  await app.close()        // close HTTP server + WS connections
})

app.addHook('onClose', async () => {
  closeListeners.uninstall()
})

await app.listen({ port: 3001, host: '127.0.0.1' })
```

### Pattern 5: Turborepo + pnpm Workspace
**What:** `pnpm-workspace.yaml` declares `apps/*` and `packages/*`. `turbo.json` declares `build` (depends on `^build`, outputs `dist/**`) and `dev` (`cache: false`, `persistent: true`). `packages/types` builds first, then `apps/api` and `apps/web` in parallel.
**When to use:** Root-level configuration — set up once in Phase 1.
**Example:**
```yaml
# pnpm-workspace.yaml
packages:
  - "apps/*"
  - "packages/*"
```
```json
// turbo.json
{
  "$schema": "https://turbo.build/schema.json",
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**", ".next/**", "!.next/cache/**"]
    },
    "dev": {
      "cache": false,
      "persistent": true
    },
    "test": {
      "dependsOn": ["^build"]
    }
  }
}
```
```json
// packages/types/package.json (excerpt)
{
  "name": "@workspace/types",
  "exports": { ".": "./src/index.ts" },
  "devDependencies": { "typescript": "^5" }
}
```
```json
// apps/api/package.json (excerpt — referencing shared types)
{
  "dependencies": {
    "@workspace/types": "workspace:^"
  }
}
```

### Pattern 6: tsup config for node-pty native module
**What:** tsup bundles the backend but must mark `node-pty` as external (native `.node` binary cannot be bundled). Use `--external node-pty` flag or config.
**When to use:** Always for the Fastify backend.
**Example:**
```typescript
// apps/api/tsup.config.ts
import { defineConfig } from 'tsup'

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  target: 'node22',
  external: ['node-pty'],
  clean: true,
})
```

### Anti-Patterns to Avoid
- **Killing PTY on WS disconnect:** When a wscat/browser tab closes, do NOT call `pty.kill()`. Only `dataListener.dispose()` to stop forwarding. PTY stays alive.
- **Route handler as PTY owner:** Do not store `IPty` instances in route closure scope. They must live in the `SessionManager` so they survive request/response cycles.
- **Using ts-node or tsx in production:** Compile to JS with tsup first. Never run `ts-node src/index.ts` in production.
- **@fastify/websocket v10 with Fastify v5:** Hard incompatibility. v11 is required for Fastify 5.
- **Attaching WS listeners asynchronously:** Any `await` before `socket.on('message', ...)` risks dropping messages. Attach synchronously.
- **Running node-pty in worker_threads:** Not thread-safe. All PTY operations on the main thread.
- **Using the unscoped `xterm` package:** Deprecated since v5.4.0. Use `@xterm/xterm` (relevant for Phase 2 — scaffold `apps/web` stub only in Phase 1).

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Graceful shutdown with timeout | Custom SIGTERM handler with setTimeout | `close-with-grace` | Handles double-signal, uncaught errors during shutdown, and configurable grace period out of the box |
| WebSocket upgrade + route registration | Manual `http.Server` upgrade handler | `@fastify/websocket` | Upgrade routing, path matching, and `ws` lifecycle are non-trivial; plugin handles all of it |
| PTY binary buffering / flow control | Custom backpressure logic | `pty.pause()` / `pty.resume()` (node-pty built-in) | PTY flow control is already implemented in node-pty; don't duplicate |
| Session ID generation | Custom ID scheme | `crypto.randomUUID()` or `uuid` package | UUID v4 is collision-resistant and widely understood; custom IDs add no value |
| TypeScript project references wiring | Manual `tsc --build` scripts | Turborepo `^build` dependsOn | Turborepo handles build order and caching automatically |

**Key insight:** This domain's complexity is in correct lifecycle management (PTY vs WS vs HTTP server teardown), not in the individual operations. Don't add custom abstractions on top of well-designed library APIs.

---

## Common Pitfalls

### Pitfall 1: PTY killed on WebSocket disconnect
**What goes wrong:** WS `close` event handler calls `pty.kill()`. When wscat disconnects and reconnects, there is no process to attach to. Breaks success criterion 4.
**Why it happens:** Natural instinct to "clean up" in the close handler.
**How to avoid:** In the WS `close` handler, call only `dataListener.dispose()`. PTY termination happens only via `DELETE /sessions/:id`.
**Warning signs:** Reconnecting wscat sees no output and the session status is `'closed'` after reconnect.

### Pitfall 2: node-pty native compilation failure
**What goes wrong:** `pnpm install` completes but `import * as pty from 'node-pty'` throws at runtime with a missing `.node` binary.
**Why it happens:** node-pty requires `node-gyp` to compile native bindings. Missing Xcode CLT (macOS), python, or build tools causes silent failure.
**How to avoid:** Verify compilation succeeds explicitly after install: `node -e "require('node-pty')"`. If it fails, install Xcode CLT (`xcode-select --install`) or use `@lydell/node-pty` (prebuilt binaries).
**Warning signs:** `Error: Cannot find module '...node-pty.node'` at startup.

### Pitfall 3: @fastify/websocket version mismatch
**What goes wrong:** `@fastify/websocket@10` is installed with `fastify@5`. Plugin registration throws: `FastifyError [FST_ERR_PLUGIN_VERSION_MISMATCH]`.
**Why it happens:** npm may resolve to v10 if `^10` is in package.json or if a transitive dep requires it.
**How to avoid:** Pin `@fastify/websocket@^11` explicitly in `apps/api/package.json`.
**Warning signs:** Server crashes at startup with plugin version mismatch error before any routes are registered.

### Pitfall 4: Race condition — WS listener attached asynchronously
**What goes wrong:** First few PTY output bytes are dropped when wscat connects because `socket.on('message')` is registered after an `await`.
**Why it happens:** node-pty starts writing immediately after spawn; any async gap before the listener is attached loses early output.
**How to avoid:** Attach all `socket.on()` listeners synchronously at the top of the WS handler. Avoid `await` before listener registration.
**Warning signs:** Claude's initial greeting message is missing on first WS connect.

### Pitfall 5: `pty.kill()` on non-Unix platform (not applicable but documented)
**What goes wrong:** `pty.kill('SIGTERM')` throws on Windows because the signal parameter is not supported there.
**Why it happens:** node-pty's kill signal parameter is Unix-only per the API docs.
**How to avoid:** For this project (macOS dev, Linux prod), always pass the signal. Wrap in try/catch with SIGKILL fallback for robustness.
**Warning signs:** Unhandled exception in shutdown handler on Windows.

### Pitfall 6: turbo.json `pipeline` vs `tasks` key
**What goes wrong:** Using `"pipeline"` key in `turbo.json` produces deprecation warnings or breaks in Turborepo 2.x.
**Why it happens:** Turborepo 2 renamed `pipeline` to `tasks`. Many tutorials still use the old key.
**How to avoid:** Use `"tasks"` key in `turbo.json` for Turborepo 2.x.
**Warning signs:** `turbo build` warns about deprecated config schema.

---

## Code Examples

Verified patterns from official sources and CLAUDE.md:

### node-pty spawn
```typescript
// Source: https://www.jsdocs.io/package/node-pty (API verified 2026-03-22)
import * as pty from 'node-pty'

const ptyProcess = pty.spawn('claude', [], {
  name: 'xterm-256color',
  cols: 80,
  rows: 24,
  cwd: '/Users/user/projects/myapp',
  env: process.env as Record<string, string>,
})

const dataDisposable = ptyProcess.onData((data: string) => {
  console.log('PTY output:', data)
})

ptyProcess.onExit(({ exitCode, signal }) => {
  console.log('PTY exited:', exitCode, signal)
})

ptyProcess.write('hello\r')
ptyProcess.resize(120, 40)
ptyProcess.kill('SIGTERM')
dataDisposable.dispose()
```

### @fastify/websocket route registration
```typescript
// Source: https://github.com/fastify/fastify-websocket README
import Fastify from 'fastify'
import websocket from '@fastify/websocket'

const app = Fastify({ logger: true })
await app.register(websocket)

app.register(async (app) => {
  app.get('/sessions/:id/ws', { websocket: true }, (socket, req) => {
    // Attach listeners SYNCHRONOUSLY — no await before this block
    socket.on('message', (raw) => {
      const msg = JSON.parse(raw.toString())
      socket.send(JSON.stringify({ type: 'output', data: msg.data }))
    })
    socket.on('close', () => {
      // cleanup only — do NOT kill PTY here
    })
    socket.on('error', (err) => {
      app.log.error(err)
    })
  })
})
```

### Fastify REST routes (typed)
```typescript
// Source: https://fastify.dev/docs/latest/Reference/TypeScript/
import type { FastifyPluginAsync } from 'fastify'

interface PostSessionBody { cwd: string }
interface SessionParams { id: string }

export const sessionRoutes: FastifyPluginAsync = async (app) => {
  app.post<{ Body: PostSessionBody }>(
    '/sessions',
    { schema: { body: { type: 'object', required: ['cwd'], properties: { cwd: { type: 'string' } } } } },
    async (req, reply) => {
      const record = app.sessions.create(req.body.cwd)
      reply.code(201).send({
        id: record.id,
        cwd: record.cwd,
        status: record.status,
        createdAt: record.createdAt,
      })
    }
  )

  app.get('/sessions', async (req, reply) => {
    reply.send(app.sessions.list().map(({ id, cwd, status, createdAt }) => ({ id, cwd, status, createdAt })))
  })

  app.delete<{ Params: SessionParams }>('/sessions/:id', async (req, reply) => {
    const killed = app.sessions.kill(req.params.id)
    if (!killed) {
      reply.code(404).send({ error: 'Session not found', code: 'SESSION_NOT_FOUND' })
      return
    }
    reply.code(204).send()
  })
}
```

### packages/types shared message types
```typescript
// packages/types/src/index.ts
export interface SessionInfo {
  id: string
  cwd: string
  status: 'running' | 'closed'
  createdAt: string
}

// Server → Client messages
export type ServerMessage =
  | { type: 'output'; data: string }

// Client → Server messages
export type ClientMessage =
  | { type: 'input'; data: string }
  | { type: 'resize'; cols: number; rows: number }
```

### tsconfig.base.json
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "Node16",
    "moduleResolution": "Node16",
    "strict": true,
    "skipLibCheck": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  }
}
```

---

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | vitest 4.1.0 |
| Config file | `apps/api/vitest.config.ts` (Wave 0 gap — does not exist yet) |
| Quick run command | `pnpm --filter @workspace/api test --run` |
| Full suite command | `pnpm --filter @workspace/api test --run --coverage` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| SESS-01 | POST /sessions creates PTY, returns session record with id/cwd/status/createdAt | integration | `pnpm --filter @workspace/api test --run tests/sessions.test.ts` | Wave 0 |
| SESS-01 | POST /sessions with missing cwd returns 400 | unit | `pnpm --filter @workspace/api test --run tests/sessions.test.ts` | Wave 0 |
| SESS-02 | DELETE /sessions/:id kills PTY, returns 204 | integration | `pnpm --filter @workspace/api test --run tests/sessions.test.ts` | Wave 0 |
| SESS-02 | DELETE /sessions/:unknown-id returns 404 | unit | `pnpm --filter @workspace/api test --run tests/sessions.test.ts` | Wave 0 |
| SESS-01 | GET /sessions returns array of session records | unit | `pnpm --filter @workspace/api test --run tests/sessions.test.ts` | Wave 0 |
| (implicit) | SessionManager.create() spawns PTY and registers session | unit | `pnpm --filter @workspace/api test --run tests/session-manager.test.ts` | Wave 0 |
| (implicit) | SessionManager.kill() sets status to 'closed' | unit | `pnpm --filter @workspace/api test --run tests/session-manager.test.ts` | Wave 0 |
| (implicit) | PTY lifecycle independent of WS disconnect (no kill on ws close) | integration | `pnpm --filter @workspace/api test --run tests/sessions-ws.test.ts` | Wave 0 |

Note: WS integration tests use `app.inject()` with WebSocket upgrade for the non-PTY path; for PTY tests, mock node-pty's spawn to avoid real subprocess spawning in CI.

### Sampling Rate
- **Per task commit:** `pnpm --filter @workspace/api test --run`
- **Per wave merge:** `pnpm --filter @workspace/api test --run --coverage`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `apps/api/vitest.config.ts` — vitest config for the api package
- [ ] `apps/api/tests/sessions.test.ts` — covers SESS-01 and SESS-02 REST endpoints
- [ ] `apps/api/tests/session-manager.test.ts` — unit tests for SessionManager class
- [ ] `apps/api/tests/sessions-ws.test.ts` — WS lifecycle and PTY decoupling
- [ ] `apps/api/tests/helpers/mock-pty.ts` — node-pty mock to avoid real subprocess spawning in CI
- [ ] Framework install: `pnpm add -D vitest @vitest/coverage-v8` in `apps/api`

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `turbo.json` `"pipeline"` key | `"tasks"` key | Turborepo 2.0 (2024) | Old key produces deprecation warnings; use `"tasks"` |
| `fastify-websocket` (community) | `@fastify/websocket` (official scoped) | Fastify org adoption (~2023) | Scoped package is the maintained one; same API |
| `xterm` (unscoped npm) | `@xterm/xterm` | xterm.js v5.4.0 (2023) | Relevant for Phase 2 — don't install unscoped version |
| `fastify@4` + `@fastify/websocket@10` | `fastify@5` + `@fastify/websocket@11` | Fastify 5 GA (Oct 2024) | Hard version pairing; cannot mix |

**Deprecated/outdated:**
- `fastify@4`: Reaches EOL June 30, 2025. Do not use.
- `@fastify/websocket@10`: Only supports Fastify 4. Do not install.
- `xterm` (unscoped): No longer maintained. Use `@xterm/xterm`.
- `ts-node` in production: Replaced by tsup/tsx. Never use for deployed backend.

---

## Open Questions

1. **node-pty native compilation on this machine**
   - What we know: node-pty v1.1.0 requires `node-gyp`; prebuilts available for common Node/platform combos
   - What's unclear: Whether the dev machine's Node 22 + macOS 15 (Darwin 25.3.0) combo has a prebuilt or requires compilation
   - Recommendation: Treat as Wave 0 task — run `node -e "require('node-pty')"` immediately after install; fallback documented (`@lydell/node-pty`)

2. **`claude` CLI availability and spawn args**
   - What we know: PTY spawn args are Claude's discretion (CONTEXT.md). The `claude` binary must be on `$PATH`.
   - What's unclear: Whether `--no-color` or other flags improve PTY output parsing; exact behavior of `claude` in a non-interactive PTY context
   - Recommendation: Start with no flags (`pty.spawn('claude', [], ...)`); add flags empirically if raw output is messy

3. **Fastify decorator TypeScript augmentation for `app.sessions`**
   - What we know: Fastify's `app.decorate()` requires manual module augmentation to be type-safe
   - What's unclear: Whether to use `FastifyInstance` interface merging or a plugin with typed context
   - Recommendation: Use declaration merging in `apps/api/src/types/fastify.d.ts`:
     ```typescript
     declare module 'fastify' {
       interface FastifyInstance {
         sessions: SessionManager
       }
     }
     ```

---

## Sources

### Primary (HIGH confidence)
- `CLAUDE.md` — Full stack spec, versions, patterns, compatibility matrix. Authoritative project reference.
- https://www.jsdocs.io/package/node-pty — Full node-pty 1.1.0 TypeScript API: IPty, spawn, onData, onExit, resize, kill, IDisposable
- https://github.com/fastify/fastify-websocket — @fastify/websocket README: route registration, message handling, synchronous listener requirement
- https://fastify.dev/docs/latest/Reference/TypeScript/ — Fastify 5 TypeScript patterns: route generics, server initialization, declaration merging
- npm registry (verified 2026-03-22): fastify@5.8.2, @fastify/websocket@11.2.0, node-pty@1.1.0, vitest@4.1.0, next@16.2.1, turbo@2.8.20, tsup@8.5.1, uuid@13.0.0, close-with-grace@2.5.0

### Secondary (MEDIUM confidence)
- https://turborepo.dev/docs/crafting-your-repository/structuring-a-repository — pnpm-workspace.yaml format, apps/* packages/* structure, workspace:^ protocol
- https://betterstack.com/community/guides/scaling-nodejs/fastify-websockets/ — @fastify/websocket connection lifecycle, message handling, Set-based connection tracking
- WebSearch: `close-with-grace` as Fastify-team recommended shutdown package — verified via npm package description and multiple Fastify community guides

### Tertiary (LOW confidence — flag for validation)
- WebSearch: Turborepo 2.x `"tasks"` vs `"pipeline"` key change — multiple consistent community sources; verify against official Turborepo docs before implementation

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all versions verified against npm registry 2026-03-22
- Architecture: HIGH — patterns sourced from official Fastify docs, node-pty API docs, CLAUDE.md
- Pitfalls: HIGH (PTY/WS lifecycle decoupling, native compilation) / MEDIUM (turbo.json key rename — multiple sources)
- Test architecture: MEDIUM — vitest in pnpm monorepo is standard but specific Fastify integration test patterns with WS mocking need validation in Wave 0

**Research date:** 2026-03-22
**Valid until:** 2026-04-22 (stable libraries; turbo and Next.js move faster, recheck if >30 days)
