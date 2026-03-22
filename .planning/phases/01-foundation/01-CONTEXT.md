# Phase 1: Foundation - Context

**Gathered:** 2026-03-22
**Status:** Ready for planning

<domain>
## Phase Boundary

A working backend that spawns Claude Code via node-pty, maintains a session registry, exposes REST CRUD and WebSocket streaming, and shuts down cleanly — testable with curl and wscat before any frontend exists. No browser UI in this phase.

</domain>

<decisions>
## Implementation Decisions

### Monorepo Scaffolding
- **D-01:** Full skeleton created in Phase 1: `apps/web` (Next.js stub), `apps/api` (Fastify), `packages/types` (shared TS types). Phase 2 adds code to an already-structured repo — no restructuring needed.
- **D-02:** Shared PTY message types live in `packages/types/src/index.ts`. Both apps import from it. Single source of truth; compile-time safety across the WS boundary.
- **D-03:** Full `turbo.json` configured in Phase 1. `turbo dev` runs both apps in parallel. `turbo build` works with caching. Phase 2 just adds to this.
- **D-04:** Root `tsconfig.base.json` with project references. Each app extends the base. `packages/types` is a project reference. Consistent compiler settings across all packages.

### WebSocket Message Protocol
- **D-05:** All WebSocket messages are JSON-framed. Single protocol handles all message types over one bidirectional connection per session.
  - PTY output → `{ type: 'output', data: string }` (string payload, UTF-8)
  - Keyboard input → `{ type: 'input', data: string }` (client → server)
  - Terminal resize → `{ type: 'resize', cols: number, rows: number }` (client → server)
- **D-06:** Input and output share the same WebSocket connection. Client sends `{ type: 'input' }` upstream; server writes to PTY. One connection per session, fully bidirectional.
- **D-07:** No protocol versioning in Phase 1. Personal tool — protocol changes will be coordinated. Add versioning only if it becomes a pain point.

### Session REST API Contract
- **D-08:** `POST /sessions` accepts `{ cwd: string }` only. Name and CLI flags are Phase 3/4 additions. Terminal size sent via resize message after WS connect.
- **D-09:** `POST /sessions` success response: `{ id: string (uuid), cwd: string, status: 'running', createdAt: string (ISO8601) }`. Client has everything needed to connect to WS immediately.
- **D-10:** `GET /sessions` returns a flat array: `[{ id, cwd, status, createdAt }]`. No pagination wrapper — personal tool with <20 sessions.
- **D-11:** Standard HTTP status codes + JSON error body. `404` for unknown session, `400` for bad request. Error shape: `{ error: string, code: string }`. Example: `{ error: 'Session not found', code: 'SESSION_NOT_FOUND' }`.

### Claude's Discretion
- PTY default cols/rows (suggest 80×24 as initial size before first resize message)
- In-memory Map for session registry (no disk persistence in Phase 1 — server restart = sessions lost)
- node-pty spawn args for `claude` CLI (e.g., `['--no-color', ...]` vs defaults)
- Graceful shutdown timeout before force-killing PTY processes on SIGTERM

</decisions>

<specifics>
## Specific Ideas

- WebSocket endpoint pattern: `/sessions/:id/ws` (consistent with REST resource path)
- Session status values: `'running' | 'closed'` for Phase 1 (Phase 3 adds `idle | working | waiting`)
- PTY lifecycle is independent of WebSocket lifecycle — when wscat disconnects, the claude process keeps running. When wscat reconnects, it attaches to the same PTY.

</specifics>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Tech stack and constraints
- `CLAUDE.md` — Full stack spec: exact package versions, monorepo structure, compatibility matrix, patterns, what NOT to use. This is the authoritative reference for all library choices.

### Requirements
- `.planning/REQUIREMENTS.md` — SESS-01 (create session), SESS-02 (kill session) are the Phase 1 requirements. Full traceability table in this file.

### Roadmap
- `.planning/ROADMAP.md` §Phase 1 — Success criteria (5 items), phase goal, dependencies.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- None — greenfield project. No existing code.

### Established Patterns
- None yet — Phase 1 establishes all patterns that downstream phases will follow.

### Integration Points
- `packages/types` → shared by `apps/api` and `apps/web`. Phase 1 defines the types; Phase 2 consumes them.
- WebSocket protocol defined in Phase 1 → consumed by xterm.js integration in Phase 2.
- REST API contract defined in Phase 1 → consumed by dashboard UI in Phase 3.

</code_context>

<deferred>
## Deferred Ideas

- Output buffering / scrollback ring buffer — Phase 3 (TERM-04)
- Session name/label — Phase 3 (SESS-03)
- Custom CLI flags on session creation — Phase 4 (SESS-04)
- Tool call approval via WebSocket — Phase 4 (STAT-02)
- Status detection (idle/working/waiting) — Phase 3 (STAT-01)

</deferred>

---

*Phase: 01-foundation*
*Context gathered: 2026-03-22*
