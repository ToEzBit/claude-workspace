---
phase: 03-dashboard-status
plan: 03
subsystem: frontend
tags: [next.js, react, typescript, zustand, shadcn, dashboard, session-management]

requires:
  - phase: 03-dashboard-status
    plan: 01
    provides: API endpoints for sessions (list, create, name patch)
  - phase: 03-dashboard-status
    plan: 02
    provides: useSessionStore, FilterStatus, SortBy, api.ts, StatusBadge

provides:
  - SessionCard component with navigation and inline editing
  - FilterBar with status toggle, sort-by-status (DASH-04), and debounced search
  - InlineNameEditor click-to-edit component
  - CreateSessionModal dialog for new session creation
  - SessionDashboard main layout with polling and empty states
  - Dashboard home page replacing CreateSessionForm

affects:
  - apps/web/src/app/page.tsx (replaced)

tech_stack:
  added: []
  patterns:
    - setInterval polling (2s) for session list via listSessions()
    - Zustand store integration for optimistic updates after create/name edit
    - data-no-navigate attribute pattern to suppress card click on interactive elements
    - 200ms debounce for search input via useRef + setTimeout

key_files:
  created:
    - apps/web/src/components/InlineNameEditor.tsx
    - apps/web/src/components/SessionCard.tsx
    - apps/web/src/components/FilterBar.tsx
    - apps/web/src/components/CreateSessionModal.tsx
    - apps/web/src/components/SessionDashboard.tsx
  modified:
    - apps/web/src/app/page.tsx

decisions:
  - historySession state stored in SessionDashboard for Plan 04 to wire HistoryTerminalLoader without refactor
  - data-no-navigate attribute used on InlineNameEditor and ExternalLink button containers to suppress card-level click navigation
  - historySession rendered as null placeholder (not removed) so state is tracked without UI until Plan 04 wires it

metrics:
  duration: 2 minutes
  completed_date: 2026-03-25
  tasks_completed: 2
  files_created: 5
  files_modified: 1
---

# Phase 03 Plan 03: Dashboard UI Components Summary

Dashboard UI complete: session cards with navigation, filter/sort bar, inline name editing, create modal, and home page replacement.

## Tasks Completed

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | SessionCard, FilterBar (with sort control), and InlineNameEditor | bd73e26 | SessionCard.tsx, FilterBar.tsx, InlineNameEditor.tsx |
| 2 | CreateSessionModal, SessionDashboard, and dashboard page replacement | fca44b5 | CreateSessionModal.tsx, SessionDashboard.tsx, page.tsx |

## What Was Built

### Task 1: SessionCard, FilterBar, InlineNameEditor

**SessionCard** (`apps/web/src/components/SessionCard.tsx`):
- Card layout with session name (18px semibold), CWD path (12px), status badge, and last-active relative time
- Primary click navigates same-tab via `router.push`; ExternalLink button opens new tab via `window.open`
- `data-no-navigate` attribute prevents card navigation when clicking InlineNameEditor or ExternalLink
- `aria-label="Open in new tab"` on ExternalLink button per UI-SPEC accessibility requirement
- `min-h-[96px]` per UI-SPEC spacing exceptions
- `onViewHistory` callback prop wired for Plan 04 history overlay

**FilterBar** (`apps/web/src/components/FilterBar.tsx`):
- All / Running / Closed status toggle buttons with active teal highlight (`border-primary text-primary bg-primary/10`)
- Last Active / Status sort buttons with ArrowUpDown icon (DASH-04 requirement)
- Debounced search input (200ms) via `useRef<ReturnType<typeof setTimeout>>` + `setTimeout`
- Search placeholder: "Search by name or path..." per copywriting contract
- Clear X button appears when search is non-empty

**InlineNameEditor** (`apps/web/src/components/InlineNameEditor.tsx`):
- Pencil icon (14px, hover-only via `opacity-0 group-hover:opacity-100`) and double-click to enter edit mode
- Enter key or blur saves; Escape cancels
- Calls `PATCH /sessions/:id/name` via api.ts then updates Zustand store
- Reverts to original name on API error

### Task 2: CreateSessionModal, SessionDashboard, page.tsx

**CreateSessionModal** (`apps/web/src/components/CreateSessionModal.tsx`):
- Radix Dialog with trigger button "New Session" (Plus icon)
- CWD field: required, placeholder "Working directory path (e.g. /Users/you/project)"
- Name field: optional, placeholder "Name (optional — defaults to folder name)"
- Error message: "Could not create session. Check that the path exists and try again."
- Submit disabled until CWD non-empty
- On success: adds to store, closes modal, navigates to `/session/[id]`

**SessionDashboard** (`apps/web/src/components/SessionDashboard.tsx`):
- `setInterval` polling every 2000ms calling `listSessions()`
- 3-column responsive grid: `grid-cols-1 md:grid-cols-2 lg:grid-cols-3`
- Empty state (no sessions): "No sessions yet" heading + "Create a session to start a Claude Code conversation." + CreateSessionModal
- Empty filter state: "No sessions match your filter."
- FilterBar only shown when sessions.length > 0
- `historySession` state prepared for Plan 04's HistoryTerminalLoader

**page.tsx** (`apps/web/src/app/page.tsx`):
- Replaced CreateSessionForm with `<SessionDashboard />` (per D-02)

## Deviations from Plan

None - plan executed exactly as written.

## Known Stubs

- `historySession` in SessionDashboard: state is tracked but rendered as `{historySession && null}` — the HistoryTerminalLoader UI will be wired in Plan 04. The history button on cards is functional (calls `onViewHistory` and sets state), but no overlay renders yet.

## Self-Check: PASSED

Files confirmed:
- apps/web/src/components/SessionCard.tsx: EXISTS
- apps/web/src/components/FilterBar.tsx: EXISTS
- apps/web/src/components/InlineNameEditor.tsx: EXISTS
- apps/web/src/components/CreateSessionModal.tsx: EXISTS
- apps/web/src/components/SessionDashboard.tsx: EXISTS
- apps/web/src/app/page.tsx: MODIFIED

Commits confirmed:
- bd73e26: feat(03-03): Task 1
- fca44b5: feat(03-03): Task 2
