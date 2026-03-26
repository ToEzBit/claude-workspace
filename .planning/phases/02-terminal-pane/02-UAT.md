---
status: complete
phase: 02-terminal-pane
source: [02-01-SUMMARY.md, 02-02-SUMMARY.md]
started: 2026-03-24T17:00:00Z
updated: 2026-03-24T17:00:00Z
---

## Current Test

[testing complete]

## Tests

### 1. Cold Start Smoke Test
expected: Kill any running server/service. Start both backend (apps/api) and frontend (apps/web) from scratch. Backend boots without errors. Frontend dev server starts cleanly. Navigate to http://localhost:3000 — the home page loads showing the session creation form.
result: pass

### 2. Home Page Dark Theme
expected: Home page at http://localhost:3000 shows a dark background. A "Create Session" form is centered on the page with a working directory input field and a submit button.
result: pass

### 3. Session Creation — Valid Path
expected: Enter a valid directory path (e.g. /tmp) in the working directory field and submit. A new Claude session is created and the browser redirects to /session/[id] showing the terminal view.
result: pass

### 4. Session Creation — Invalid Path
expected: Enter a non-existent path (e.g. /nonexistent-path-xyz) and submit. The form shows an error (red border or error message) and does NOT navigate away. No session is created.
result: issue
reported: "ไม่มี border แดง นะ แต่มี error message ขึ้น"
severity: cosmetic

### 5. Terminal Renders PTY Output
expected: After creating a session, the terminal pane at /session/[id] shows real-time claude CLI output with correct ANSI colors (green, cyan, etc.). Text appears as claude processes it, not all at once.
result: pass

### 6. Keyboard Input Reaches Claude
expected: Click inside the terminal and type some text (e.g. "hello"). The characters appear in the terminal and are sent to the claude process. Claude responds to the input.
result: pass

### 7. Terminal Resize Reflow
expected: Resize the browser window (or drag the window edge). The terminal content reflows to fit the new size without going blank or showing garbled/duplicated text.
result: pass

### 8. Session Header Info
expected: The session page shows a header bar with: the working directory path (truncated if long), a green status badge showing "running", a short session ID, and a "Kill Session" button.
result: pass

### 9. Kill Session Button
expected: Click the "Kill Session" button in the header. The session is terminated, the status badge changes (gray/stopped), and the terminal stops receiving output.
result: pass

### 10. Auto-reconnect on Disconnect
expected: While on a session page, simulate a WebSocket disconnect (restart the backend server). A reconnect banner appears in the terminal area. The client automatically retries connecting with backoff. If backend comes back up, it reconnects. If 3 retries fail, a manual retry overlay appears.
result: pass

### 11. Virtual Keyboard Bar (Mobile)
expected: On a mobile viewport (or using browser DevTools to simulate mobile), a virtual keyboard bar appears fixed at the bottom of the screen with arrow keys, Enter, Tab, and Ctrl+C buttons. Tapping these buttons sends the corresponding key sequence to the terminal.
result: pass

## Summary

total: 11
passed: 10
issues: 1
pending: 0
skipped: 0
blocked: 0

## Gaps

- truth: "Form shows red border on input when path is invalid"
  status: failed
  reason: "User reported: ไม่มี border แดง นะ แต่มี error message ขึ้น"
  severity: cosmetic
  test: 4
  root_cause: ""
  artifacts: []
  missing: []
  debug_session: ""
