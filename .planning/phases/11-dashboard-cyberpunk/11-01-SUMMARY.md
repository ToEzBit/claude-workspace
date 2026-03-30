---
phase: 11-dashboard-cyberpunk
plan: "01"
subsystem: ui
tags: [css, tailwind, react, cyberpunk, animation, testing]

# Dependency graph
requires:
  - phase: 10-global-theme-foundation
    provides: CSS custom properties (--teal, --bg-card, --teal-glow, --font-pixel, etc.) and global dark theme tokens
provides:
  - Cyberpunk session card component with neon border and corner brackets
  - Pixel-style status badges with per-state glow colors (teal/amber/green/red)
  - Glitch animation on working-state session names via CSS clip-path keyframes
  - globals.css keyframes and component classes (.session-card, .card-name, .badge, .badge-dot)
  - RTL test coverage for SessionCard and StatusBadge cyberpunk class assertions
affects:
  - phase-12 (xterm terminal restyle) — SessionCard layout affects terminal panel context
  - phase-11-02 if applicable (further dashboard polish)

# Tech tracking
tech-stack:
  added: []
  patterns:
    - CSS class-based cyberpunk styling — components reference global .session-card / .badge classes instead of inline Tailwind utilities
    - Conditional glitch animation via className toggle (working-state guard) rather than JS animation loop
    - RTL class-existence assertions for CSS-driven visual states

key-files:
  created:
    - apps/web/src/__tests__/SessionCard.test.tsx
    - apps/web/src/__tests__/StatusBadge.test.tsx
  modified:
    - apps/web/src/app/globals.css
    - apps/web/src/components/StatusBadge.tsx
    - apps/web/src/components/SessionCard.tsx
    - apps/web/src/components/InlineNameEditor.tsx

key-decisions:
  - "CSS class pattern for cyberpunk components: globals.css owns all animation/glow rules; components reference classes by name — keeps Tailwind utilities out of visual-state logic"
  - "Glitch animation conditional on working state only: `status === 'working'` guard prevents distraction on idle/closed cards"
  - "InlineNameEditor display span stripped of text-lg/font-semibold/text-[#d4d4d4] Tailwind overrides so .card-name parent CSS (8px pixel font, teal) is properly inherited"

patterns-established:
  - "Cyberpunk component classes pattern: define keyframes and component-level rules in globals.css, apply via className string in TSX"
  - "TDD Wave 0 stubs committed first (RED), then implementation committed separately (GREEN) — traceable via commit sequence"

requirements-completed:
  - DASH-01
  - DASH-02
  - DASH-03

# Metrics
duration: ~12min
completed: "2026-03-30"
---

# Phase 11 Plan 01: Dashboard Cyberpunk Summary

**Cyberpunk dashboard visual overhaul: neon session cards with corner brackets, pixel-style per-state status badges with glow animations, and clip-path glitch animation on working session names**

## Performance

- **Duration:** ~12 min
- **Started:** 2026-03-30T16:20:13Z
- **Completed:** 2026-03-30T16:22:22Z
- **Tasks:** 3 (Task 0, Task 1, Task 2)
- **Files modified:** 6

## Accomplishments

- Added `@keyframes glitch-subtle`, `pulse-glow`, and `pulse-amber` to globals.css along with `.session-card`, `.card-name`, `.badge`, and `.badge-dot` component classes
- Restyled `StatusBadge.tsx` to use custom `.badge` and `.badge-dot` span elements with per-state CSS classes (`badge--waiting`, `badge--working`, `badge--idle`, `badge--closed`) replacing shadcn Badge component
- Restyled `SessionCard.tsx` with `.session-card` neon border/glow wrapper and conditional `glitch-name` class on the working state
- Fixed `InlineNameEditor.tsx` display span by removing Tailwind overrides (`text-lg`, `font-semibold`, `text-[#d4d4d4]`) so `.card-name` CSS inheritance (8px pixel font, teal color) applies correctly
- Added RTL tests for `SessionCard` (class assertions for `.session-card`, `.glitch-name` conditional) and `StatusBadge` (badge state rendering across all four states)

## Task Commits

Each task was committed atomically:

1. **Task 0: Wave 0 test stubs for SessionCard and StatusBadge** - `e18927c` (test)
2. **Task 1: globals.css cyberpunk keyframes and component classes** - `aa84eb7` (feat)
3. **Task 2: Restyle StatusBadge, SessionCard, fix InlineNameEditor** - `d14bd8c` (feat)

## Files Created/Modified

- `apps/web/src/__tests__/SessionCard.test.tsx` - RTL tests asserting `.session-card` class presence and `.glitch-name` conditional on working state
- `apps/web/src/__tests__/StatusBadge.test.tsx` - RTL tests asserting badge state class variants for all four session statuses
- `apps/web/src/app/globals.css` - Added `@keyframes glitch-subtle`, `pulse-glow`, `pulse-amber`; component classes `.session-card`, `.card-name`, `.badge`, `.badge-dot` with per-state variants
- `apps/web/src/components/StatusBadge.tsx` - Replaced shadcn Badge with custom `.badge`/`.badge-dot` spans using per-state class mapping
- `apps/web/src/components/SessionCard.tsx` - Applied `.session-card` wrapper, conditional `glitch-name` on working state, neon icon button hover classes
- `apps/web/src/components/InlineNameEditor.tsx` - Removed Tailwind font/color overrides from display span to allow `.card-name` CSS inheritance

## Decisions Made

- CSS class pattern for cyberpunk components: globals.css owns all animation/glow rules; components reference classes by name — keeps Tailwind utilities out of visual-state logic
- Glitch animation conditional on working state only — `status === 'working'` guard prevents visual noise on idle/closed cards
- InlineNameEditor display span stripped of `text-lg`/`font-semibold`/`text-[#d4d4d4]` Tailwind overrides so `.card-name` parent CSS (8px pixel font, teal) is properly inherited

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Dashboard cyberpunk visual layer complete (DASH-01, DASH-02, DASH-03 satisfied)
- Phase 11 Plan 01 is the only plan in Phase 11 — phase is complete
- Phase 12 (xterm terminal restyle) can proceed; terminal panel sits inside the styled SessionCard layout

## Self-Check

Commits verified:
- e18927c — found (test(11-01): add Wave 0 failing tests for SessionCard and StatusBadge cyberpunk classes)
- aa84eb7 — found (feat(11-01): add cyberpunk keyframes and component CSS classes to globals.css)
- d14bd8c — found (feat(11-01): restyle StatusBadge, SessionCard, and fix InlineNameEditor for cyberpunk aesthetic)

Files verified:
- apps/web/src/__tests__/SessionCard.test.tsx — exists
- apps/web/src/__tests__/StatusBadge.test.tsx — exists
- apps/web/src/app/globals.css — exists
- apps/web/src/components/StatusBadge.tsx — exists
- apps/web/src/components/SessionCard.tsx — exists
- apps/web/src/components/InlineNameEditor.tsx — exists

## Self-Check: PASSED

---
*Phase: 11-dashboard-cyberpunk*
*Completed: 2026-03-30*
