# Claude Code Web Manager

## What This Is

A personal web dashboard for managing multiple Claude Code CLI sessions through the browser. Users can spawn `claude` CLI processes (each in its own working directory), send and receive messages in real-time via PTY, approve tool calls, and monitor session status — all from a single web UI without touching a terminal.

## Core Value

You can control any number of live Claude Code sessions from the browser, with full interactive PTY fidelity — no terminal required.

## Current Milestone: v2.0 Automation

**Goal:** Add scheduled task automation — users can define Claude tasks with cron-style schedules, run them on demand, and prevent system sleep while tasks are running.

**Target features:**
- Scheduled Tasks page: create/edit/delete tasks with name, working dir, prompt, cron schedule
- Cron-style scheduling: every N minutes, every N hours, daily at specific time
- Quick Run button: trigger any task immediately regardless of schedule
- Task run history: last N runs per task with output replay (isolated from main dashboard)
- Stay Awake toggle: OS-level sleep prevention (caffeinate / systemd-inhibit via backend API)

## Current State

**v1.2 Cyberpunk Visual Refresh shipped 2026-03-31** — full cyberpunk UI across all surfaces.

**v1.1 Persistence & Notifications shipped 2026-03-29** — AFK-capable dashboard.

- ~36,000 lines of TypeScript across monorepo (apps/api + apps/web + packages/types)
- Stack: Fastify 5 + node-pty 1.1.0 + Next.js 16 + xterm.js 6 + Zustand + better-sqlite3
- PWA installable (iOS/Android home screen)
- Push notifications active (VAPID, web-push)
- Session persistence via SQLite (WAL mode, 10k output ring buffer)

**Next milestone:** v1.2 Cyberpunk Visual Refresh (in progress)

## Requirements

### Validated (v1.0)

- ✓ Create a new Claude Code session bound to a working directory — v1.0
- ✓ Real-time PTY output streaming via WebSocket (xterm.js with ANSI fidelity) — v1.0
- ✓ Interactive PTY mode — supports approve/deny tool calls, multi-turn conversation — v1.0
- ✓ Multi-session dashboard with name, working directory, status badge, last-active time — v1.0
- ✓ Select a session and chat with it (send input, stream output in real-time) — v1.0
- ✓ Close/kill an individual session — v1.0
- ✓ Session status tracking: idle / working / waiting for input / closed — v1.0
- ✓ Scrollback ring buffer replay on WebSocket reconnect — v1.0
- ✓ Sort sessions by status; filter by name — v1.0
- ✓ View conversation history for any session including closed ones — v1.0
- ✓ Tool call approval detection with pulsing amber badge — v1.0
- ✓ Custom CLI flags (e.g. --dangerously-skip-permissions) on session creation — v1.0
- ✓ Session rename inline in dashboard — v1.0
- ✓ Configurable CORS origin via ALLOWED_ORIGIN env var — v1.0

### Validated (v1.1)

- ✓ Session metadata and ring buffer persisted to disk — survives server restart — v1.1
- ✓ Persisted sessions appear in dashboard as closed with history replay available — v1.1
- ✓ Reopen a persisted session spawns new PTY with original name, cwd, and flags — v1.1
- ✓ Next.js app ships as PWA (manifest, service worker, installable) — v1.1
- ✓ Push notification sent when session transitions to "waiting for input" — v1.1
- ✓ Push notification sent when session transitions to "idle" (work complete) — v1.1
- ✓ Push notification sent when session exits unexpectedly (error/crash) — v1.1
- ✓ User can enable/disable push notifications via in-app toggle — v1.1

### Validated (v1.2)

- ✓ Global theme: pixel/bitmap font (heading/label/button), neon glow teal accent, scanline CRT overlay, ASCII decorations — v1.2
- ✓ Session Dashboard: cyberpunk card style with neon border, pixel status badges, glitch animation on active elements — v1.2
- ✓ Terminal Pane: cyberpunk session header, xterm.js theme updated to match cyberpunk palette — v1.2
- ✓ Modals & Forms: cyberpunk panel style — no border-radius, neon border, pixel typography — v1.2

### Active (v2.0)

- [ ] User can create a scheduled task with name, working directory, prompt, and cron schedule
- [ ] User can edit and delete existing scheduled tasks
- [ ] Scheduled task auto-runs Claude session with the configured prompt at scheduled time
- [ ] User can trigger any task immediately via Quick Run button
- [ ] Task page shows run history (last N runs) with status and output replay
- [ ] User can toggle Stay Awake to prevent OS sleep (caffeinate/systemd-inhibit)

### Deferred to v1.3+

- [ ] Export session conversation history as Markdown or plain text
- [ ] Multi-pane view (side-by-side sessions in one tab)

### Future (v1.3+)

### Out of Scope

- Authentication / multi-user access — personal tool, single user, no auth needed
- File browser or editor — not part of session management scope
- Mobile-optimized UI — desktop web only; PTY terminal UX doesn't translate to mobile
- Cost analytics (API spend tracking) — use Anthropic console directly

## Context

- **Runtime**: Node.js 22 LTS (required for node-pty native compilation)
- **Frontend**: Next.js 16 + shadcn/ui (dark-only, teal accent) + xterm.js 6
- **Backend**: Fastify 5 + node-pty 1.1.0 + @fastify/websocket 11
- **State**: Zustand for client session registry
- **PTY layer**: One `IPty` instance per session; ring buffer for scrollback; JSON-framed WebSocket protocol
- **Status detection**: Hook routes (`/hooks/user-prompt`, `/hooks/stop`, `/hooks/permission`) + PTY pattern matching for approval prompts
- **Personal use**: single-user, no auth, runs locally or on a private server

## Constraints

- **Tech Stack**: TypeScript/JavaScript throughout — both frontend (Next.js) and backend (Fastify)
- **PTY**: Must use interactive PTY mode (not `--print`) to support multi-turn conversation and tool approval
- **Compatibility**: node-pty requires native compilation — Node.js environment only (not edge/serverless)
- **Scope**: Personal tool — no need for auth, rate limiting, or multi-tenancy

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Fastify over NestJS/Hono | NestJS overkill for personal tool; Hono's WebSocket+PTY ecosystem less mature | ✓ Good — zero framework ceremony |
| Interactive PTY over --print mode | Need multi-turn conversation and tool call approval | ✓ Good — full fidelity confirmed |
| Separate Fastify backend (not Next.js API routes) | API routes not suitable for long-running PTY processes and WebSocket | ✓ Good — no issues |
| JSON-framed WebSocket protocol (not raw binary) | Cleaner message routing; avoids @xterm/addon-attach incompatibility | ✓ Good — clean separation |
| Soft-delete on kill() (status=closed, stays in Map) | History replay requires record to persist after kill | ✓ Good — needed for scrollback |
| Hook routes + PTY pattern matching for status | Hooks are authoritative; pattern matching handles working/idle debounce | ✓ Good — reliable in practice |
| pnpm v10 onlyBuiltDependencies for node-pty | pnpm strips execute bits; required for native module build scripts | ✓ Good — documented in package.json |
| ALLOWED_ORIGIN env var with localhost:3000 fallback | No breaking change when unset; configurable for non-local deploys | ✓ Good |
| tsup onSuccess removed from config → moved to dev script | Build script was starting server process unexpectedly in CI | ✓ Good — production builds clean |
| better-sqlite3 externalized in tsup (not bundled) | Native .node binding cannot be bundled by esbuild | ✓ Good — required pattern for native modules |
| SessionStore.delete() for hard-delete on kill/remove | Soft-delete left ghost rows that loadAll() rehydrated on restart | ✓ Good — fixed ghost-session bug |
| PWA production-only (next start, not dev server) | Dev server doesn't serve manifest/SW correctly for iOS install | ✓ Good — documented as constraint |
| VAPID keys generated once, stored in SQLite config table | Keys must be stable across restarts for subscription validity | ✓ Good — INSERT OR IGNORE on init |
| Push sent on working→idle transition (not just waiting→idle) | Users care about work completing, not only approval prompts | ✓ Good — matches real usage |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd:transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd:complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-03-31 after v2.0 milestone start*
