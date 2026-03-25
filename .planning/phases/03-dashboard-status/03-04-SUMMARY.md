---
phase: 03-dashboard-status
plan: 04
subsystem: ui
tags: [xterm, react, nextjs, session-history, status-badge, websocket]

# Dependency graph
requires:
  - phase: 03-01
    provides: SessionStatus type, GET /sessions/:id/output route, ServerMessage type
  - phase: 03-02
    provides: StatusBadge component, useSessionStore with updateSessionStatus

provides:
  - HistoryTerminal.tsx: read-only xterm.js instance replaying ring buffer output from GET /sessions/:id/output
  - HistoryTerminalLoader.tsx: dynamic import wrapper with ssr:false for HistoryTerminal
  - getSessionOutput() in api.ts: fetches GET /sessions/:id/output ring buffer
  - SessionHeader updated: name prop, onViewHistory prop, History button, Close Session/Closing text
  - TerminalPane updated: handles { type: status } WS messages, calls onStatusChange('idle') on ws.onopen
  - TerminalView updated: name + showHistory state, HistoryTerminalLoader full-screen overlay
affects: [04-polish, any future phases that use session terminal page]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - disableStdin:true for read-only xterm.js history replay
    - Full-screen overlay z-50 for history panel with Escape to close
    - WS onopen triggers onStatusChange('idle') to report initial connected state

key-files:
  created:
    - apps/web/src/components/HistoryTerminal.tsx
    - apps/web/src/components/HistoryTerminalLoader.tsx
  modified:
    - apps/web/src/lib/api.ts
    - apps/web/src/components/SessionHeader.tsx
    - apps/web/src/components/TerminalPane.tsx
    - apps/web/src/components/TerminalView.tsx

key-decisions:
  - "TerminalView.tsx is the actual logic component; TerminalViewLoader.tsx is just a dynamic wrapper and did not need changes"
  - "onStatusChange('idle') called in ws.onopen to report connected state — consistent with backend sending idle on WS connect"
  - "HistoryTerminalLoader renders as full-screen overlay inside TerminalView (not TerminalViewLoader) to share session info state"

patterns-established:
  - "History overlay pattern: showHistory boolean state in TerminalView, rendered as fixed inset-0 z-50 overlay"
  - "Read-only terminal: disableStdin:true + scrollToBottom() after replay + 10000 scrollback"

requirements-completed: [STAT-01, DASH-02, DASH-03, TERM-04]

# Metrics
duration: 8min
completed: 2026-03-25
---

# Phase 3 Plan 4: Terminal Status and History Summary

**4-state SessionHeader with History button, WS status message handling in TerminalPane, and read-only HistoryTerminal xterm.js overlay for ring buffer replay**

## Performance

- **Duration:** 8 min
- **Started:** 2026-03-25T12:00:00Z
- **Completed:** 2026-03-25T12:08:00Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments

- HistoryTerminal component renders read-only xterm.js instance that fetches and replays ring buffer from GET /sessions/:id/output
- SessionHeader updated with session name display, History button, and "Close Session" / "Closing..." button text
- TerminalPane now handles `{ type: 'status' }` WebSocket messages and reports status to parent; also reports `idle` on WS connect
- TerminalView wires the History overlay via showHistory state, passing sessionId and sessionName to HistoryTerminalLoader

## Task Commits

Each task was committed atomically:

1. **Task 1: HistoryTerminal, HistoryTerminalLoader, getSessionOutput** - `279fa6e` (feat)
2. **Task 2: SessionHeader, TerminalPane, TerminalView updates** - `f785395` (feat)

**Plan metadata:** (docs commit — see final commit hash)

## Files Created/Modified

- `apps/web/src/components/HistoryTerminal.tsx` - Read-only xterm.js terminal replaying ring buffer output; Escape key closes; full-screen z-50 overlay
- `apps/web/src/components/HistoryTerminalLoader.tsx` - Dynamic import wrapper with ssr:false for HistoryTerminal
- `apps/web/src/lib/api.ts` - Added `getSessionOutput(id)` fetching GET /sessions/:id/output
- `apps/web/src/components/SessionHeader.tsx` - Added name prop, onViewHistory prop, History button; kill text changed to "Close Session"/"Closing..."
- `apps/web/src/components/TerminalPane.tsx` - Added status message handling in ws.onmessage; onStatusChange('idle') in ws.onopen
- `apps/web/src/components/TerminalView.tsx` - Added name state, showHistory state, wired HistoryTerminalLoader as full-screen overlay

## Decisions Made

- `TerminalViewLoader.tsx` is purely a dynamic() wrapper and did not need updating — all logic lives in `TerminalView.tsx`
- Called `onStatusChange?.('idle')` in `ws.onopen` so the parent always gets an initial status report on connect, keeping status consistent with the 4-state model
- HistoryTerminalLoader rendered inside TerminalView (not outside) so it can receive `name` from session fetch state without an extra API call

## Deviations from Plan

None - plan executed exactly as written. The plan referenced updating `TerminalViewLoader.tsx`, but after reading both files it was clear `TerminalView.tsx` is the correct target. This is an interpretation clarification, not a deviation.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- All terminal session page features complete: 4-state status, session name, History overlay, WebSocket status messages
- History replay available for all sessions including closed ones (soft-delete from Plan 01 ensures records persist)
- Remaining Phase 3 plans can proceed to dashboard card integration and final polish

---
*Phase: 03-dashboard-status*
*Completed: 2026-03-25*
