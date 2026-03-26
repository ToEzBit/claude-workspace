# Requirements: Claude Code Web Manager

**Defined:** 2026-03-22
**Core Value:** Control any number of live Claude Code sessions from the browser, with full interactive PTY fidelity — no terminal required.

## v1 Requirements

Requirements for initial release. Each maps to roadmap phases.

### Session Lifecycle

- [x] **SESS-01**: User can create a new session by specifying a working directory path
- [x] **SESS-02**: User can kill/close an active session from the dashboard or terminal view
- [x] **SESS-03**: User can set a name/label for a session (displayed in dashboard)
- [x] **SESS-04**: User can launch a session with custom claude CLI flags (e.g., `--dangerously-skip-permissions`)

### Terminal

- [x] **TERM-01**: User sees real-time PTY output from claude streamed into the browser via xterm.js
- [x] **TERM-02**: User can type keyboard input in the terminal pane and have it sent to the claude process
- [x] **TERM-03**: User can resize the terminal pane and have cols/rows forwarded to the PTY process
- [x] **TERM-04**: User who reconnects (page reload, WebSocket drop) sees the previous output via a scrollback ring buffer

### Status Tracking

- [x] **STAT-01**: User sees a session status indicator (idle / working / waiting for input / closed) on the dashboard and terminal view
- [x] **STAT-02**: User can approve or deny pending tool calls from within the browser without switching to a terminal

### Dashboard

- [x] **DASH-01**: User sees a dashboard listing all sessions with name, working directory, status, and last-active time
- [x] **DASH-02**: User can switch between sessions (click to open terminal view for that session)
- [x] **DASH-03**: User can view a conversation history log for any session, including closed ones
- [x] **DASH-04**: User can sort sessions by status or filter by name

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Notifications

- **NOTF-01**: User receives a browser notification when a session transitions to "waiting for input" (AFK use case)
- **NOTF-02**: User can configure which status transitions trigger notifications

### Multi-Pane

- **PANE-01**: User can view multiple terminal panes side-by-side in a single browser tab
- **PANE-02**: User can drag to resize panes

### Export

- **EXPO-01**: User can export a session's conversation history as Markdown or plain text

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| Authentication / multi-user | Personal tool — single user, no auth needed |
| File browser / code editor | Not part of session management; separate concern |
| Mobile-optimized UI | Desktop web only for v1; PTY terminal UX doesn't translate to mobile |
| Cost analytics (API spend tracking) | Useful but out of core value; monitor via Anthropic console |
| OAuth / SSO | No auth at all for v1 |
| Multiplexed WebSocket (many sessions per socket) | Over-engineering; one WS per terminal pane is simpler and debuggable |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| SESS-01 | Phase 1 | Complete |
| SESS-02 | Phase 1 | Complete |
| SESS-03 | Phase 3 | Complete |
| SESS-04 | Phase 4 | Complete |
| TERM-01 | Phase 2 | Complete |
| TERM-02 | Phase 2 | Complete |
| TERM-03 | Phase 2 | Complete |
| TERM-04 | Phase 3 | Complete |
| STAT-01 | Phase 3 | Complete |
| STAT-02 | Phase 4 | Complete |
| DASH-01 | Phase 3 | Complete |
| DASH-02 | Phase 3 | Complete |
| DASH-03 | Phase 3 | Complete |
| DASH-04 | Phase 3 | Complete |

**Coverage:**
- v1 requirements: 14 total
- Mapped to phases: 14
- Unmapped: 0

---
*Requirements defined: 2026-03-22*
*Last updated: 2026-03-22 after roadmap creation*
