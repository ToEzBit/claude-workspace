---
phase: 02-terminal-pane
plan: "01"
subsystem: ui
tags: [nextjs, shadcn, tailwindcss, xterm, vitest, react, typescript]

# Dependency graph
requires:
  - phase: 01-foundation
    provides: "@workspace/types SessionInfo, REST API contract, WebSocket protocol"

provides:
  - "xterm.js 6.0.0 and all required addons installed and importable in apps/web"
  - "shadcn/ui initialized with dark theme and teal primary accent (oklch 88.58% 0.147 187.3)"
  - "Button, Input, Badge shadcn components available"
  - "API helper module with createSession/getSession/killSession typed functions"
  - "CreateSessionForm component with validation, loading state, and redirect"
  - "Home page / renders CreateSessionForm centered on dark background"
  - "/session/[id] route shell with Next.js 16 async params"
  - "Frontend vitest config with jsdom environment and test stubs for CreateSessionForm and TerminalPane"

affects:
  - 02-terminal-pane-02

# Tech tracking
tech-stack:
  added:
    - "@xterm/xterm 6.0.0"
    - "@xterm/addon-fit 0.11.0"
    - "@xterm/addon-web-links 0.12.0"
    - "@xterm/addon-webgl 0.19.0"
    - "next-themes ^0.4.6"
    - "tailwindcss ^4.2.2 with @tailwindcss/postcss"
    - "shadcn/ui (Button, Input, Badge)"
    - "class-variance-authority, clsx, tailwind-merge"
    - "vitest ^4.1.1 with jsdom environment"
    - "@testing-library/react, @testing-library/jest-dom"
    - "@vitejs/plugin-react"
  patterns:
    - "shadcn components use CSS variables; non-component surfaces use hex values from UI-SPEC"
    - "Hardcode className='dark' on <html> for dark-only tool — no theme toggle needed"
    - "suppressHydrationWarning on <html> to prevent React hydration mismatch"
    - "Next.js 16 async params: export default async function Page({ params }: { params: Promise<{id: string}> })"
    - "API URL from process.env.NEXT_PUBLIC_API_URL with fallback to http://localhost:3001"

key-files:
  created:
    - "apps/web/vitest.config.ts"
    - "apps/web/src/__tests__/setup.ts"
    - "apps/web/src/__tests__/CreateSessionForm.test.tsx"
    - "apps/web/src/__tests__/TerminalPane.test.tsx"
    - "apps/web/src/app/globals.css"
    - "apps/web/src/components/ui/button.tsx"
    - "apps/web/src/components/ui/input.tsx"
    - "apps/web/src/components/ui/badge.tsx"
    - "apps/web/src/lib/utils.ts"
    - "apps/web/src/lib/api.ts"
    - "apps/web/src/components/CreateSessionForm.tsx"
    - "apps/web/src/app/session/[id]/page.tsx"
    - "apps/web/.env.local.example"
    - "apps/web/postcss.config.mjs"
    - "apps/web/components.json"
  modified:
    - "apps/web/package.json"
    - "apps/web/src/app/layout.tsx"
    - "apps/web/src/app/page.tsx"
    - ".gitignore"

key-decisions:
  - "Do NOT install @xterm/addon-attach — incompatible with JSON-framed WebSocket protocol used in Phase 1"
  - "Do NOT install @xterm/addon-canvas — removed in xterm.js v6"
  - "Hardcode dark class on html element instead of ThemeProvider — tool is dark-only"
  - "Use Tailwind CSS v4 with @tailwindcss/postcss (no tailwind.config.js needed)"
  - "teal primary override via oklch(88.58% 0.147 187.3) in .dark CSS block in globals.css"
  - "/session/[id] route is intentional stub shell — Plan 02 replaces it with full TerminalPane"

patterns-established:
  - "API module pattern: typed fetch wrappers importing from @workspace/types"
  - "Client component pattern: 'use client' + useRouter for form redirect"
  - "Test stub pattern: test.todo() for planned behavior, not empty describe blocks"
  - "shadcn init pattern: create components.json manually, then add components via CLI"

requirements-completed:
  - TERM-01

# Metrics
duration: 6min
completed: 2026-03-24
---

# Phase 2 Plan 01: Frontend Infrastructure Summary

**xterm.js 6.0.0 + shadcn/ui dark theme with teal accent, API helper, session creation form, and vitest test infrastructure for Wave 0**

## Performance

- **Duration:** 6 min
- **Started:** 2026-03-24T15:13:59Z
- **Completed:** 2026-03-24T15:19:49Z
- **Tasks:** 3 (Task 0 + Task 1 + Task 2)
- **Files modified:** 19

## Accomplishments

- xterm.js 6.0.0, all required addons installed and importable; shadcn/ui initialized with dark zinc base, teal primary override via oklch
- API helper module with three typed functions matching Phase 1 REST contract; CreateSessionForm with full validation and redirect
- Frontend vitest config with jsdom environment, ResizeObserver/RAF mocks, 6 CreateSessionForm todo stubs, 11 TerminalPane todo stubs

## Task Commits

Each task was committed atomically:

1. **Task 0: Wave 0 frontend test infrastructure** - `4523bdd` (feat)
2. **Task 1: Install dependencies, shadcn/ui dark theme, env vars** - `6bf5f66` (feat)
3. **Task 2: API helper, CreateSessionForm, session route shell** - `49e8486` (feat)

**Plan metadata:** _(to be set by final commit)_

## Files Created/Modified

- `apps/web/vitest.config.ts` - Vitest config with jsdom environment, setupFiles, @/* alias
- `apps/web/src/__tests__/setup.ts` - ResizeObserver and requestAnimationFrame mocks for jsdom
- `apps/web/src/__tests__/CreateSessionForm.test.tsx` - 6 todo stubs (D-01, validation, API error)
- `apps/web/src/__tests__/TerminalPane.test.tsx` - 11 todo stubs (TERM-01/02/03, D-04, D-11)
- `apps/web/src/app/globals.css` - Tailwind CSS v4 import, shadcn dark CSS variables, teal primary override
- `apps/web/src/components/ui/button.tsx` - shadcn Button component
- `apps/web/src/components/ui/input.tsx` - shadcn Input component
- `apps/web/src/components/ui/badge.tsx` - shadcn Badge component
- `apps/web/src/lib/utils.ts` - cn() helper (clsx + tailwind-merge)
- `apps/web/src/lib/api.ts` - createSession/getSession/killSession typed API helpers
- `apps/web/src/components/CreateSessionForm.tsx` - Session creation form with validation and redirect
- `apps/web/src/app/session/[id]/page.tsx` - Route shell with async params (Plan 02 target)
- `apps/web/.env.local.example` - Documents NEXT_PUBLIC_API_URL and NEXT_PUBLIC_WS_URL
- `apps/web/postcss.config.mjs` - PostCSS config for Tailwind CSS v4
- `apps/web/components.json` - shadcn/ui configuration (zinc base, cssVariables, App Router)
- `apps/web/package.json` - Added xterm, shadcn, vitest, tailwind, test script
- `apps/web/src/app/layout.tsx` - dark class, suppressHydrationWarning, globals.css import
- `apps/web/src/app/page.tsx` - Home page rendering CreateSessionForm centered
- `.gitignore` - Added !.env.local.example to allow example file in repo

## Decisions Made

- Do NOT install `@xterm/addon-attach` — incompatible with JSON-framed WebSocket protocol (Phase 1 established protocol)
- Do NOT install `@xterm/addon-canvas` — removed in xterm.js v6
- Hardcode `className="dark"` on `<html>` instead of ThemeProvider wrapper — tool is dark-only, no toggle needed
- Use Tailwind CSS v4 with `@tailwindcss/postcss` — no `tailwind.config.js` needed with v4
- Teal primary `oklch(88.58% 0.147 187.3)` overrides default shadcn zinc primary in `.dark` block

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing Critical] Added .env.* gitignore exception for .env.local.example**
- **Found during:** Task 1 (environment setup)
- **Issue:** Root .gitignore pattern `.env.*` matched `.env.local.example`, preventing it from being committed despite it being documentation
- **Fix:** Added `!.env.local.example` to root `.gitignore`
- **Files modified:** `.gitignore`
- **Verification:** `git check-ignore -v apps/web/.env.local.example` no longer returns a match
- **Committed in:** `6bf5f66` (Task 1 commit)

---

**Total deviations:** 1 auto-fixed (1 missing critical)
**Impact on plan:** Required for correct documentation behavior. No scope creep.

## Known Stubs

- `apps/web/src/app/session/[id]/page.tsx` line 10: displays "Session: {id} -- Terminal component loading in Plan 02" — intentional route shell stub. Plan 02 (02-02-PLAN.md) replaces this with full TerminalPane component. This stub does not prevent Plan 01's goal (session creation form + routing scaffolding) from being achieved.

## Issues Encountered

- `pnpm dlx shadcn@latest init` prompts for interactive input in CI mode. Resolved by manually creating `components.json` and `globals.css`, then running `pnpm dlx shadcn@latest add input button badge` which is non-interactive.

## User Setup Required

None - no external service configuration required. `.env.local` is created during plan execution with default localhost values.

## Next Phase Readiness

- Plan 02 (02-02-PLAN.md) can now focus entirely on the TerminalPane component and WebSocket lifecycle
- TerminalPane test stubs (11 todos) are in place for Nyquist compliance
- shadcn Button/Input/Badge available for Plan 02 UI components
- API layer ready — `killSession`, `getSession` available for SessionHeader component in Plan 02

---
*Phase: 02-terminal-pane*
*Completed: 2026-03-24*

## Self-Check: PASSED

All 13 created files confirmed present. All 3 task commits (4523bdd, 6bf5f66, 49e8486) confirmed in git log.
