---
phase: 12-terminal-modals-cyberpunk
plan: 01
subsystem: ui
tags: [xterm, cyberpunk, terminal, css, ansi-theme]

requires:
  - phase: 10-global-theme-foundation
    provides: CSS tokens (--teal, --bg, --font-pixel, --font-mono, glitch-subtle keyframes)
  - phase: 11-dashboard-cyberpunk
    provides: CSS class pattern (globals.css owns rules, components reference by name)

provides:
  - Cyberpunk terminal session header bar (.session-header, .session-header-title, .session-back-btn CSS classes)
  - TERMINAL_THEME constant for live xterm.js with full 16-color cyberpunk ANSI palette
  - HISTORY_TERMINAL_THEME constant for read-only history with dimmed palette
  - .cyber-vk-btn CSS class for VirtualKeyboardBar cyberpunk button styling

affects: [12-terminal-modals-cyberpunk]

tech-stack:
  added: []
  patterns:
    - "xterm.js theme defined as module-level const outside component so it never changes on re-init"
    - "Reuse .session-header CSS class in HistoryTerminal for visual consistency with live terminal header"

key-files:
  created: []
  modified:
    - apps/web/src/app/globals.css
    - apps/web/src/components/SessionHeader.tsx
    - apps/web/src/components/TerminalPane.tsx
    - apps/web/src/components/HistoryTerminal.tsx
    - apps/web/src/components/VirtualKeyboardBar.tsx

key-decisions:
  - "TERMINAL_THEME defined at module level (not inside useEffect) so theme is stable across Terminal re-init on route change"
  - "HistoryTerminal reuses .session-header CSS class with color override (--text-dim) to visually distinguish history from live"
  - "cursorStyle: 'block' for live terminal (hacker vibe D-02), cursorStyle: 'bar' for history (dimmer visual)"
  - "VirtualKeyboardBar outer div uses Tailwind classes for bg-panel/teal-dim since height/flex come from Tailwind; buttons use cyber-vk-btn class"

patterns-established:
  - "xterm.js theme as module-level const: define TERMINAL_THEME / HISTORY_TERMINAL_THEME above component function for stable reference"
  - "session-header CSS class reusable for any terminal-related header bar"

requirements-completed: [TERM-01, TERM-02]

duration: 12min
completed: 2026-03-31
---

# Phase 12 Plan 01: Terminal Cyberpunk Styling Summary

**Cyberpunk xterm.js themes (full 16-color ANSI palette + teal cursor), pixel-font session header with glitch animation, and cyberpunk VirtualKeyboardBar replacing gray rounded buttons**

## Performance

- **Duration:** ~12 min
- **Started:** 2026-03-31T17:13:11Z
- **Completed:** 2026-03-31T17:25:00Z
- **Tasks:** 1 of 2 (Task 2 is human-verify checkpoint)
- **Files modified:** 5

## Accomplishments

- Added `.session-header`, `.session-header-title`, `.session-header-title.glitch`, `.session-back-btn`, `.cyber-vk-btn` CSS classes to globals.css
- SessionHeader.tsx restyled: cyberpunk panel class, pixel font session name, glitch animation when status=working, teal back button, CLOSE/CLOSING all-caps kill button
- TerminalPane.tsx: TERMINAL_THEME constant with full 16-color cyberpunk ANSI palette (dark bg #07080f, teal cursor #00e5c0, block cursor style), reconnect overlay using CSS variables
- HistoryTerminal.tsx: HISTORY_TERMINAL_THEME with dimmed blue-gray palette, reuses session-header class with --text-dim override, bar cursor
- VirtualKeyboardBar.tsx: cyber-vk-btn class on all buttons, bg-panel/teal-dim outer bar

## Task Commits

1. **Task 1: CSS + component restyling** - `4d42382` (feat)
   - Note: globals.css CSS classes were committed as part of parallel Plan 02's commit `75d5b7d`

**Plan metadata:** `49fb464` (docs: complete terminal cyberpunk styling plan summary and state updates)

## Files Created/Modified

- `apps/web/src/app/globals.css` - Added .session-header, .session-header-title, .session-back-btn, .cyber-vk-btn classes (committed in 75d5b7d by parallel agent)
- `apps/web/src/components/SessionHeader.tsx` - Cyberpunk panel style, pixel font, glitch, CLOSE button
- `apps/web/src/components/TerminalPane.tsx` - TERMINAL_THEME with full ANSI palette, block cursor
- `apps/web/src/components/HistoryTerminal.tsx` - HISTORY_TERMINAL_THEME dimmed palette, session-header reuse
- `apps/web/src/components/VirtualKeyboardBar.tsx` - cyber-vk-btn styling

## Decisions Made

- TERMINAL_THEME defined at module level (above component) so it remains stable when Terminal reinitializes on route change (addresses Phase 12 known risk)
- HistoryTerminal header reuses `.session-header` class with inline `color: var(--text-dim)` override to distinguish history from live terminal
- `cursorStyle: 'block'` for live terminal (hacker vibe), `cursorStyle: 'bar'` for history (less prominent)

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

Parallel agent (Plan 02) committed globals.css simultaneously, but both sets of CSS additions were preserved (my session-header/cyber-vk-btn classes + Plan 02's modal-panel/cyber-input/cyber-btn classes). No conflict.

## Known Stubs

None - all cyberpunk theme values are fully wired.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Human verified and approved: terminal header, xterm.js cyberpunk theme, history terminal dimmed palette, and VirtualKeyboardBar all confirmed visually
- Plan 02 (modal/dialog/input cyberpunk styling) is the next target in Phase 12
- Terminal view fully styled with cyberpunk aesthetic matching Phase 10/11 dashboard

---
*Phase: 12-terminal-modals-cyberpunk*
*Completed: 2026-03-31*
