---
phase: 02-terminal-pane
plan: "02"
subsystem: ui
tags: [xterm.js, websocket, pty, terminal, react, nextjs, typescript]

# Dependency graph
requires:
  - phase: 02-01
    provides: xterm.js 6.0.0 installed, shadcn/ui dark theme, API helper (getSession, killSession), session route shell

provides:
  - TerminalPane component with xterm.js 6.0.0 + WebSocket lifecycle, reconnect, resize sync
  - SessionHeader with cwd, status badge, Kill Session button, session ID display
  - VirtualKeyboardBar for tablet/mobile with arrow keys, Enter, Tab, Ctrl+C
  - TerminalView page-level state manager wiring all components
  - /session/[id] page with dynamic SSR-safe import via TerminalViewLoader
  - GET /sessions/:id API route (added during smoke test)

affects: [03-session-management, 04-ux-polish]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Dynamic import of xterm.js inside useEffect (SSR-safe, avoids window/document at module load)"
    - "JSON-framed WebSocket protocol (NOT @xterm/addon-attach — incompatible with JSON framing)"
    - "ResizeObserver on terminal container + double requestAnimationFrame for reliable fit"
    - "sessionKilledRef prop pattern — TerminalView sets ref before kill API call to bypass reconnect"
    - "TerminalViewLoader client wrapper for dynamic import in Next.js 16 Turbopack (restriction: dynamic() must be in a 'use client' module)"
    - "Exponential backoff reconnect [1s, 2s, 4s] with reconnect banner and manual retry overlay"

key-files:
  created:
    - apps/web/src/components/TerminalPane.tsx
    - apps/web/src/components/SessionHeader.tsx
    - apps/web/src/components/VirtualKeyboardBar.tsx
    - apps/web/src/components/TerminalView.tsx
    - apps/web/src/components/TerminalViewLoader.tsx
  modified:
    - apps/web/src/app/session/[id]/page.tsx
    - apps/api/src/routes/sessions.ts

key-decisions:
  - "dynamic() with ssr:false must live in a 'use client' component (TerminalViewLoader) — Next.js 16 Turbopack forbids dynamic() in server components"
  - "Double requestAnimationFrame + terminal.refresh() after resize fixes blank screen in DevTools responsive mode"
  - "GET /sessions/:id route was missing from backend — added during smoke test (Rule 1 auto-fix)"
  - "cwd validation in POST /sessions returns 400 if path does not exist — prevents silent PTY spawn failures"
  - "calc(100dvh - Xpx) height pattern for terminal container ensures full viewport fill on mobile"

patterns-established:
  - "Pattern 1: All xterm.js imports inside useEffect with async dynamic import — never at module level"
  - "Pattern 2: sessionKilledRef prop (not internal ref) for cross-component kill coordination"
  - "Pattern 3: ResizeObserver + double RAF for terminal resize — single RAF insufficient in DevTools responsive mode"

requirements-completed: [TERM-01, TERM-02, TERM-03]

# Metrics
duration: ~60min
completed: "2026-03-24"
---

# Phase 2 Plan 02: Terminal Pane Summary

**xterm.js 6.0.0 browser terminal connected to live claude PTY over JSON-framed WebSocket, with auto-reconnect, resize sync, virtual keyboard bar, and session header — all 7 smoke tests passing**

## Performance

- **Duration:** ~60 min (including 4 bug fixes found during smoke test)
- **Started:** 2026-03-24T15:24:00Z (approx)
- **Completed:** 2026-03-24T16:14:00Z (approx)
- **Tasks:** 3 (2 build + 1 human-verify)
- **Files modified:** 7

## Accomplishments

- TerminalPane renders real-time PTY output with correct ANSI colors via xterm.js 6.0.0 (TERM-01)
- Keyboard input flows from browser to claude process over WebSocket with JSON framing (TERM-02)
- Terminal reflows on resize via ResizeObserver + double RAF + terminal.refresh() — no garbled output (TERM-03)
- Auto-reconnect with exponential backoff [1s, 2s, 4s] and banner feedback; manual retry overlay after 3 failures
- SessionHeader shows truncated cwd, green/gray status badge, Kill Session button, short session ID
- VirtualKeyboardBar fixed at bottom on mobile/tablet (lg:hidden) with 7 VT100 shortcut buttons
- All 7 manual smoke tests passed on human-verify checkpoint

## Task Commits

Each task was committed atomically:

1. **Task 1: TerminalPane with xterm.js 6.0.0 + WebSocket lifecycle** - `c9454ff` (feat)
2. **Task 2: SessionHeader, VirtualKeyboardBar, TerminalView, session page** - `f2f7adf` (feat)
3. **Task 3: Manual smoke test** - human-verify approved (no commit — verification only)

**Auto-fix commits during smoke test:**
- `0e69c63` — add GET /sessions/:id route (missing from backend)
- `e23ead8` — validate cwd exists, add input error border, responsive terminal height
- `e50ee5c` — calc height for terminal container (mobile blank screen fix)
- `43a4ef8` — double RAF + terminal.refresh() after resize (DevTools responsive blank screen fix)

## Files Created/Modified

- `apps/web/src/components/TerminalPane.tsx` — xterm.js 6.0.0 terminal with WebSocket lifecycle, reconnect, resize (243 lines)
- `apps/web/src/components/SessionHeader.tsx` — header bar with cwd, status badge, kill button, session ID
- `apps/web/src/components/VirtualKeyboardBar.tsx` — fixed bottom touch bar with arrow keys, Enter, Tab, Ctrl+C
- `apps/web/src/components/TerminalView.tsx` — page-level state manager wiring all three components
- `apps/web/src/components/TerminalViewLoader.tsx` — 'use client' wrapper for dynamic import with ssr:false
- `apps/web/src/app/session/[id]/page.tsx` — server component that renders TerminalViewLoader
- `apps/api/src/routes/sessions.ts` — added GET /sessions/:id route + cwd existence validation on POST

## Decisions Made

- `dynamic(() => import(...), { ssr: false })` must live in a `'use client'` component (TerminalViewLoader) — Next.js 16 Turbopack throws if called from a server component
- Double `requestAnimationFrame` + `terminal.refresh()` required after resize to fix blank terminal in DevTools responsive mode; single RAF was insufficient
- `sessionKilledRef` is a prop (passed from TerminalView) rather than an internal ref — allows TerminalView to set it to `true` before calling the kill API, preventing the WS onclose handler from triggering reconnect

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Missing GET /sessions/:id route on backend**
- **Found during:** Task 3 (manual smoke test — navigating to /session/:id page)
- **Issue:** `getSession(id)` in api.ts called `GET /sessions/:id` but the Fastify backend only had a list route (`GET /sessions`). Every page load returned 404 causing "session not found" state.
- **Fix:** Added `GET /sessions/:id` route to `apps/api/src/routes/sessions.ts` returning the session from the Map, or 404 if not found.
- **Files modified:** apps/api/src/routes/sessions.ts
- **Verification:** Page loaded and showed session header with correct cwd and status
- **Committed in:** 0e69c63

**2. [Rule 2 - Missing Critical] cwd validation on POST /sessions**
- **Found during:** Task 3 (smoke test — entered non-existent path)
- **Issue:** Backend accepted any cwd string and PTY would spawn in an invalid directory silently; no user feedback
- **Fix:** Added `fs.existsSync(cwd)` check on POST /sessions, returns 400 with error message if path invalid; added red border feedback on CreateSessionForm
- **Files modified:** apps/api/src/routes/sessions.ts, apps/web/src/components/CreateSessionForm.tsx
- **Verification:** Entering "/nonexistent" shows error; valid path creates session
- **Committed in:** e23ead8

**3. [Rule 1 - Bug] Terminal container blank on mobile (vh units miscalculation)**
- **Found during:** Task 3 (smoke test — mobile viewport simulation)
- **Issue:** Terminal container using `h-full` with flex column caused zero-height render in some viewport configurations; terminal appeared blank
- **Fix:** Changed to `calc(100dvh - Xpx)` explicit height on terminal container in TerminalPane and TerminalView
- **Files modified:** apps/web/src/components/TerminalPane.tsx, apps/web/src/components/TerminalView.tsx
- **Verification:** Terminal fills viewport correctly on mobile simulation
- **Committed in:** e50ee5c

**4. [Rule 1 - Bug] Double RAF required for DevTools responsive mode resize**
- **Found during:** Task 3 (smoke test — toggling DevTools responsive mode)
- **Issue:** Single `requestAnimationFrame(() => fitAddon.fit())` was insufficient in DevTools responsive mode — terminal went blank after dimension change
- **Fix:** Changed to double RAF (`requestAnimationFrame(() => requestAnimationFrame(() => { fitAddon.fit(); terminal.refresh(0, terminal.rows - 1) }))`) in the ResizeObserver callback
- **Files modified:** apps/web/src/components/TerminalPane.tsx
- **Verification:** Toggling DevTools responsive mode no longer blanks the terminal
- **Committed in:** 43a4ef8

---

**Total deviations:** 4 auto-fixed (2 bugs, 1 missing critical, 1 bug)
**Impact on plan:** All fixes necessary for correct operation. No scope creep — all changes directly related to terminal pane functionality.

## Issues Encountered

- Next.js 16 Turbopack restriction: `dynamic()` with `ssr: false` cannot be called from a server component. Required introducing an extra `TerminalViewLoader` client wrapper component (not in the original plan). This is a known Next.js 16 behavior, not a bug.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Terminal pane fully functional with all TERM-01/02/03 requirements met and smoke-tested
- Backend has GET /sessions/:id, POST /sessions (with validation), DELETE /sessions/:id, and WebSocket /sessions/:id/ws
- Frontend has working session creation → terminal view flow
- Phase 03 (session management) can build on the session list, status detection, and kill functionality established here

---
*Phase: 02-terminal-pane*
*Completed: 2026-03-24*
