# Roadmap: Claude Code Web Manager

## Overview

Four phases deliver a personal browser dashboard for managing Claude Code CLI sessions via PTY. Phase 1 builds the backend foundation — the hardest correctness requirements land here, not later. Phase 2 connects xterm.js to a single session. Phase 3 adds the full multi-session dashboard. Phase 4 completes the power-user UX with tool call approval and session configuration.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Foundation** - Monorepo, shared types, Fastify backend with node-pty PTY sessions and WebSocket streaming (completed 2026-03-24)
- [ ] **Phase 2: Terminal Pane** - xterm.js frontend connected to a live session via WebSocket with input and resize
- [x] **Phase 3: Dashboard and Status** - Multi-session dashboard, status indicators, scrollback replay, conversation history, sort/filter (completed 2026-03-26)
- [ ] **Phase 4: UX Polish** - Tool call approval UI and custom CLI flags for session creation

## Phase Details

### Phase 1: Foundation
**Goal**: A working backend that spawns Claude Code via node-pty, maintains a session registry, exposes REST CRUD and WebSocket streaming, and shuts down cleanly — testable with curl and wscat before any frontend exists
**Depends on**: Nothing (first phase)
**Requirements**: SESS-01, SESS-02
**Success Criteria** (what must be TRUE):
  1. User (via curl) can POST /sessions with a working directory path and receive a session ID back
  2. User (via curl) can DELETE /sessions/:id and the claude process terminates
  3. User (via wscat) can connect to /sessions/:id/ws and see live PTY output from the claude CLI process
  4. Reloading the wscat connection does not kill the claude process — PTY lifecycle is independent of WebSocket lifecycle
  5. Server shuts down cleanly with no zombie processes when SIGTERM is received
**Plans:** 3/3 plans complete
Plans:
- [x] 01-01-PLAN.md — Monorepo scaffolding, shared types, dependency install
- [x] 01-02-PLAN.md — Fastify backend: SessionManager, REST routes, WebSocket route, graceful shutdown
- [x] 01-03-PLAN.md — Test infrastructure, automated tests, manual smoke test

### Phase 2: Terminal Pane
**Goal**: A browser page that opens a WebSocket to a specific session, renders PTY output in xterm.js with full ANSI fidelity, accepts keyboard input, and syncs terminal size on resize
**Depends on**: Phase 1
**Requirements**: TERM-01, TERM-02, TERM-03
**Success Criteria** (what must be TRUE):
  1. User sees real-time claude CLI output rendered in the browser with correct colors and ANSI formatting
  2. User can type into the terminal pane and the input reaches the claude process
  3. User can resize the browser window and the terminal layout reflows without garbled output
  4. User can reload the page and reconnect to the same session without losing the claude process
**Plans:** 1/2 plans executed
Plans:
- [x] 02-01-PLAN.md — Frontend foundation: install xterm.js + shadcn/ui dark theme, API helper, CreateSessionForm, session route shell
- [x] 02-02-PLAN.md — TerminalPane (xterm.js + WS lifecycle + reconnect + resize), SessionHeader, VirtualKeyboardBar, page wiring, smoke test

### Phase 3: Dashboard and Status
**Goal**: A full multi-session dashboard where users can create, view, switch, and manage all sessions — with live status indicators, scrollback replay on reconnect, conversation history, and sort/filter controls
**Depends on**: Phase 2
**Requirements**: SESS-03, TERM-04, STAT-01, DASH-01, DASH-02, DASH-03, DASH-04
**Success Criteria** (what must be TRUE):
  1. User sees a dashboard listing all sessions with name, working directory, status badge (idle / working / waiting for input / closed), and last-active time
  2. User can click any session in the dashboard and the terminal pane opens for that session without losing other sessions
  3. User reconnecting after a page reload sees the previous terminal output replayed from the scrollback buffer — no blank terminal
  4. User can view a conversation history log for any session, including sessions that have been closed
  5. User can sort the session list by status or filter it by session name
**Plans:** 5/5 plans complete
Plans:
- [x] 03-01-PLAN.md — Backend: shared types, SessionManager (4-state status, naming, soft-delete), routes, hooks, WS status push
- [x] 03-02-PLAN.md — Frontend infra: Zustand store, API helpers, StatusBadge, dependencies (zustand, lucide-react, dialog)
- [x] 03-03-PLAN.md — Dashboard UI: SessionCard, FilterBar, InlineNameEditor, CreateSessionModal, SessionDashboard, page replacement
- [x] 03-04-PLAN.md — Terminal updates: SessionHeader 4-state, TerminalPane status messages, HistoryTerminal replay
- [x] 03-05-PLAN.md — Smoke test: full suite, build check, human verification of all 5 success criteria

### Phase 4: UX Polish
**Goal**: Tool call approval detection with pulsing status indicator, and custom CLI flags on session creation — completing the interactive PTY workflow
**Depends on**: Phase 3
**Requirements**: SESS-04, STAT-02
**Success Criteria** (what must be TRUE):
  1. User sees a pulsing amber badge when claude is waiting for tool call approval, and can respond via the existing terminal pane
  2. User can specify custom claude CLI flags (such as --dangerously-skip-permissions) when creating a new session
**Plans:** 2/3 plans executed
Plans:
- [x] 04-01-PLAN.md — Backend approval prompt detection (PTY pattern matching) + StatusBadge pulse animation
- [x] 04-02-PLAN.md — Custom CLI flags: backend flags param + CreateSessionModal checkbox and free-text input
- [ ] 04-03-PLAN.md — Integration test suite, build verification, human visual verification

### Phase 5: UX Fixes
**Goal**: Close integration gaps found in milestone audit — red border feedback on invalid session path, flags persistence through session reopen, and dead code removal
**Depends on**: Phase 4
**Requirements**: SESS-01, SESS-04
**Gap Closure:** Closes gaps from v1.0 audit
**Success Criteria** (what must be TRUE):
  1. Creating a session with an invalid path shows a red border on the cwd input field (not just error text)
  2. Reopening a closed session re-applies the original CLI flags used at creation time
  3. `CreateSessionForm.tsx` is removed and its test updated
**Plans:** 1/1 plans complete
Plans:
- [x] 05-01-PLAN.md — Flags persistence in reopen, dead code removal, red border verification

### Phase 6: Codebase Cleanup
**Goal**: Remove accumulated dev-experience rough edges — configurable CORS origin and tsup onSuccess fix
**Depends on**: Phase 5
**Requirements**: (none — dev experience only)
**Gap Closure:** Closes tech debt items from v1.0 audit
**Success Criteria** (what must be TRUE):
  1. CORS origin is read from env var (e.g. `ALLOWED_ORIGIN`) instead of hardcoded to `http://localhost:3000`
  2. `pnpm turbo build` succeeds cleanly even when port 3001 is already occupied
**Plans:** 1/1 plans complete
Plans:
- [x] 06-01-PLAN.md — Configurable CORS origin via env var, tsup onSuccess moved to dev script only

## Progress

**Execution Order:**
Phases execute in numeric order: 1 -> 2 -> 3 -> 4 -> 5 -> 6

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation | 3/3 | Complete   | 2026-03-24 |
| 2. Terminal Pane | 2/2 | Complete |  |
| 3. Dashboard and Status | 5/5 | Complete   | 2026-03-26 |
| 4. UX Polish | 2/3 | In Progress|  |
| 5. UX Fixes | 1/1 | Complete   | 2026-03-26 |
| 6. Codebase Cleanup | 1/1 | Complete   | 2026-03-26 |
