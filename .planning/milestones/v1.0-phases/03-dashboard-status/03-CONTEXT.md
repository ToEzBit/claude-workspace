# Phase 3: Dashboard and Status - Context

**Gathered:** 2026-03-25
**Status:** Ready for planning

<domain>
## Phase Boundary

A full multi-session dashboard where users can create, view, switch, and manage all sessions — with live status indicators, scrollback replay on reconnect, conversation history, and sort/filter controls. Depends on Phase 2 (terminal pane).

</domain>

<decisions>
## Implementation Decisions

### Dashboard Layout
- **D-01:** Two separate pages: `/` = dashboard list, `/session/[id]` = terminal view (same URL structure as Phase 2).
- **D-02:** Dashboard list is the new home page — replaces the single CreateSessionForm that occupied `/` in Phase 2. Create session form moves to a modal or inline section within the dashboard.
- **D-03:** Sessions stay alive when switching — PTY lifecycle is already independent of WebSocket lifecycle (established in Phase 1). Navigating away does not kill the process.
- **D-04:** Multiple sessions simultaneously = multiple browser tabs. Dashboard cards have an "Open in new tab" affordance (e.g., Cmd+Click or explicit button).
- **D-05:** No in-page multi-pane view in Phase 3 — that is PANE-01 (v2 backlog).

### Mobile Layout
- **D-06:** Mobile: full-width session cards stacked vertically. Tap → navigate to `/session/[id]` full-screen (virtual keyboard bar carried over from Phase 2). No split-pane on mobile.

### Status Detection
- **D-07:** Four states: `idle` / `working` / `waiting for input` / `closed`.
  - `closed` — PTY process exit event
  - `working` — PTY data actively arriving
  - `idle` — PTY data stopped; Claude has returned control to user (prompt visible)
  - `waiting for input` — Claude is waiting for tool call approval
- **D-08:** Implementation approach: build PTY output logger (test harness) as the first task in Phase 3. Log raw PTY bytes to a file. User runs real Claude sessions (type prompts, trigger tool calls, approve/deny). Analyze captured patterns → derive regex. Then implement status state machine in SessionManager.
- **D-09:** Status changes are emitted to connected WebSocket clients as a new `status` message type: `{ type: 'status', status: 'idle' | 'working' | 'waiting for input' | 'closed' }`.
- **D-10:** Status badge shown in two places: dashboard card and terminal page header (replaces the binary "running/closed" badge from Phase 2).

### Conversation History
- **D-11:** History UI = raw terminal replay — xterm.js instance replaying the ring buffer output. No parsed/chat-like view in Phase 3.
- **D-12:** Closed sessions are soft-deleted: SessionManager keeps the session record (with output buffer) in memory after the PTY process exits, instead of hard-deleting from the Map. Status set to `closed`.
- **D-13:** History is in-memory only — does not persist across server restarts. Acceptable for a personal tool in Phase 3.
- **D-14:** Ring buffer size increased from 500 → 2000 chunks to support meaningful history replay.

### Session Identity
- **D-15:** Session name set at two points: optional field in the create session form (Phase 3 adds this field), AND inline-editable in the dashboard card after creation.
- **D-16:** Default name = last segment of cwd path. E.g., `/Users/alice/project/foo` → `foo`. Applied at creation time if no name provided.
- **D-17:** Dashboard card displays exactly: session name, cwd, status badge, last-active time. Nothing more.

### Sort & Filter
- **D-18:** Default sort: last-active time descending (most recently active session first).
- **D-19:** Filter controls: status buttons (All / Running / Closed) + search box that filters by name or cwd substring match. Both controls live above the session card list.

### Claude's Discretion
- Exact regex patterns for status detection (derived empirically from test harness output)
- Debounce timing for `working` → `idle` transition (avoid flickering on short pauses)
- Modal vs. inline form for "Create Session" on the dashboard page
- Zustand store structure for session list + filter/sort state (CLAUDE.md recommends Zustand for cross-component session registry)
- shadcn components to install for Phase 3 (e.g., Dialog, Input already exists, Badge already exists)
- Inline edit UX for session name (click-to-edit vs. edit icon)

</decisions>

<specifics>
## Specific Ideas

- "Open in new tab" — should be obvious but not the only way to open a session; primary click navigates in same tab, secondary affordance opens new tab.
- Test harness log file should be easy to read: timestamp + raw bytes (escaped), one line per PTY data event.
- Status badge colors should be distinct: idle = muted/gray, working = blue/animated, waiting for input = amber/yellow, closed = red or dimmed.

</specifics>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Requirements
- `.planning/REQUIREMENTS.md` — SESS-03, TERM-04, STAT-01, DASH-01, DASH-02, DASH-03, DASH-04 are the Phase 3 requirements.

### Roadmap
- `.planning/ROADMAP.md` §Phase 3 — Success criteria (5 items), phase goal, dependencies.

### Prior phase decisions
- `.planning/phases/01-foundation/01-CONTEXT.md` §WebSocket Message Protocol — JSON-framed messages (`output`, `input`, `resize`, now also `status`). Phase 3 adds `status` message type.
- `.planning/phases/02-terminal-pane/02-CONTEXT.md` — All D-01 to D-18 decisions carry over (terminal layout, reconnect UX, design system, env vars).

### Backend source
- `apps/api/src/session-manager.ts` — SessionManager with Map, ring buffer (increase to 2000), kill() method (change to soft-delete for closed sessions).
- `apps/api/src/routes/sessions.ts` — GET /sessions already exists; POST /sessions needs optional `name` field added.
- `apps/api/src/routes/sessions-ws.ts` — add `status` message emission when state changes.

### Frontend source
- `apps/web/src/lib/api.ts` — add `listSessions()` wrapper for GET /sessions; extend `createSession()` to accept optional `name`.
- `apps/web/src/components/SessionHeader.tsx` — update status badge to support 4-state display.
- `apps/web/src/components/TerminalPane.tsx` — listen for `status` WebSocket messages and forward to parent.

### Tech stack
- `CLAUDE.md` — Zustand ^5.x recommended for cross-component session registry; shadcn/ui component additions follow same pattern as Phase 2.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `SessionManager.list()` — already returns all SessionRecords; dashboard calls GET /sessions which uses this.
- `SessionManager.outputBuffer` — ring buffer per session; increase to 2000; keep on soft-delete.
- `apps/web/src/components/SessionHeader.tsx` — status badge logic reusable; extend to 4 states.
- `apps/web/src/components/ui/` — Button, Badge, Input already installed; add Dialog/Sheet for create modal if needed.
- `apps/web/src/lib/api.ts` — extend with `listSessions()` and updated `createSession(name?)`.
- `cn()` utility in `apps/web/src/lib/utils.ts` — already used everywhere.

### Established Patterns
- JSON-framed WebSocket: `{ type, ...payload }` — add `{ type: 'status', status }` following same pattern.
- `dynamic(() => ..., { ssr: false })` for xterm — reuse same pattern for history replay terminal instance.
- `useState` at component boundary — Phase 3 introduces Zustand store for session list (cross-component).
- Dark theme tokens (#1a1a1a, #d4d4d4, teal primary) — carry over; status badge colors to follow same palette.

### Integration Points
- `apps/web/src/app/page.tsx` — replace CreateSessionForm with dashboard list + create affordance.
- New: `apps/web/src/lib/store.ts` — Zustand store for session list, filter state, sort state.
- `packages/types/src/index.ts` — extend `SessionInfo` to include optional `name?: string`; extend `ServerMessage` union to include `{ type: 'status', status: SessionStatus }`.

</code_context>

<deferred>
## Deferred Ideas

- In-page multi-pane (side-by-side terminals) — PANE-01, v2 backlog.
- Persist history across server restarts (file/SQLite) — out of scope Phase 3; revisit in v2.
- Browser notifications on status change — NOTF-01, v2 backlog.
- Tool call approval UI — Phase 4 (STAT-02).
- Custom CLI flags on session creation — Phase 4 (SESS-04).

</deferred>

---

*Phase: 03-dashboard-status*
*Context gathered: 2026-03-25*
