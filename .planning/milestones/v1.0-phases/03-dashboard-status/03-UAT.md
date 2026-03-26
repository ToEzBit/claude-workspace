---
status: complete
phase: 03-dashboard-status
source: [03-01-SUMMARY.md, 03-02-SUMMARY.md, 03-03-SUMMARY.md, 03-04-SUMMARY.md, 03-05-SUMMARY.md]
started: 2026-03-26T00:00:00Z
updated: 2026-03-26T00:10:00Z
---

## Current Test

[testing complete]

## Tests

### 1. Cold Start Smoke Test
expected: Kill any running server/service. Clear ephemeral state. Start the application from scratch (e.g. `pnpm turbo dev`). API server (port 3001) and Next.js web app (port 3000) boot without errors. Opening http://localhost:3000 loads the dashboard page without crash or error.
result: pass

### 2. Dashboard Home Page
expected: http://localhost:3000 shows the session dashboard. If no sessions exist, an empty state is displayed with a "Create a session to start a Claude Code conversation." message and a button to create one. If sessions exist, they appear as cards in a responsive grid.
result: pass

### 3. Session Card Layout
expected: Each session card shows: session name (bold), CWD path (small text below), a status badge (idle/working/waiting for input/closed), and a relative "last active" time. Cards are clickable.
result: pass

### 4. Create New Session Modal
expected: Clicking "New Session" opens a dialog. Fill in a valid CWD path (e.g. /tmp) and optionally a name, then submit. The modal closes, the new session appears in the dashboard, and the browser navigates to the session page.
result: pass

### 5. Filter by Status
expected: FilterBar shows All / Running / Closed toggle buttons. Clicking "Running" hides closed sessions. Clicking "Closed" shows only closed sessions. Clicking "All" shows everything.
result: pass

### 6. Sort by Status / Last Active
expected: FilterBar has "Last Active" and "Status" sort buttons. Clicking "Status" reorders cards so waiting-for-input sessions appear first, then working, then idle, then closed. Clicking "Last Active" reorders by most recently active.
result: pass

### 7. Search Sessions
expected: FilterBar has a search input "Search by name or path...". Typing a partial name or path filters the visible cards in real-time. A clear (X) button appears when search is non-empty; clicking it resets the filter.
result: pass

### 8. Inline Name Editing
expected: Hovering over a session name reveals a pencil icon. Double-clicking the name (or clicking the pencil) activates an inline text editor. Pressing Enter saves the new name (updates the card). Pressing Escape cancels and reverts to the original name.
result: pass

### 9. Session Card Navigation
expected: Clicking anywhere on a session card (except the name editor or the external-link icon) navigates to the session's terminal page at /session/[id]. Clicking the external-link icon opens the session in a new tab instead.
result: pass

### 10. Status Badge in Terminal View
expected: Opening a session's terminal page shows the session name and a status badge in the header. The badge reflects the session's current state (idle = grey, working = teal with pulse dot, waiting for input = yellow, closed = muted). The badge updates in real-time as Claude works.
result: pass

### 11. History Button and Overlay
expected: On the session terminal page, a "History" button appears in the header. Clicking it opens a full-screen read-only terminal overlay showing past output from the ring buffer. Pressing Escape (or a close button) dismisses the overlay.
result: pass

### 12. History on Dashboard Card
expected: Each session card on the dashboard has a "History" button. Clicking it opens the same read-only history overlay for that session without navigating away from the dashboard.
result: pass

## Summary

total: 12
passed: 12
issues: 0
pending: 0
skipped: 0
blocked: 0

## Gaps

[none yet]
