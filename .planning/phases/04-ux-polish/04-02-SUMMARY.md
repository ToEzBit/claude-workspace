---
phase: 04-ux-polish
plan: "02"
subsystem: ui
tags: [react, shadcn, fastify, node-pty, flags, checkbox]

requires:
  - phase: 04-01
    provides: session creation modal and UI foundation

provides:
  - CLI flags passthrough from modal UI through API to pty.spawn
  - Checkbox for --dangerously-skip-permissions in CreateSessionModal
  - Free-text flags input in CreateSessionModal
  - createSession() API helper accepts optional flags param
  - POST /sessions route schema accepts flags array
  - SessionManager.create() accepts flags? string[] parameter
  - Unit tests for flags passthrough (4 test cases)

affects: [session-creation, pty-spawn, api-routes]

tech-stack:
  added: [shadcn/ui Checkbox, shadcn/ui Label]
  patterns:
    - Flags array construction from checkbox + free-text split on whitespace
    - onOpenChange reset pattern for form state isolation between modal opens
    - flags ?? [] default in pty.spawn for backward compatibility

key-files:
  created:
    - apps/api/src/__tests__/session-flags.test.ts
    - apps/web/src/components/ui/checkbox.tsx
    - apps/web/src/components/ui/label.tsx
  modified:
    - apps/api/src/session-manager.ts
    - apps/api/src/routes/sessions.ts
    - apps/web/src/lib/api.ts
    - apps/web/src/components/CreateSessionModal.tsx

key-decisions:
  - "flags ?? [] in pty.spawn preserves backward compatibility when flags omitted"
  - "onOpenChange handler resets all form fields (cwd, name, skipPermissions, additionalFlags, error) on every open"
  - "No client-side validation on additional flags — invalid flags surface as PTY error output per plan D-4.4"
  - "shadcn Label component installed to support checkbox accessibility htmlFor binding"

patterns-established:
  - "Free-text flags: split on /\\s+/ to support multiple flags in one input field"
  - "Flags array omitted from POST body when empty (flags?.length check) to avoid Fastify schema issues with empty array"

requirements-completed: [SESS-04]

duration: 2min
completed: 2026-03-26
---

# Phase 04 Plan 02: CLI Flags Passthrough Summary

**Full-stack CLI flags support: checkbox for --dangerously-skip-permissions and free-text flags input in CreateSessionModal, wired through API helper and POST /sessions route to pty.spawn args**

## Performance

- **Duration:** 2 min
- **Started:** 2026-03-26T10:32:43Z
- **Completed:** 2026-03-26T10:35:10Z
- **Tasks:** 2 completed
- **Files modified:** 7

## Accomplishments

- Backend: SessionManager.create() now accepts optional flags param; pty.spawn uses `flags ?? []`; POST /sessions route schema updated with flags array; API helper sends flags in JSON body
- Frontend: shadcn Checkbox and Label installed; CreateSessionModal has checkbox (--dangerously-skip-permissions) and additional flags text input; both reset on modal open
- Testing: 4 unit tests verify flags passthrough to pty.spawn args (including multi-flag and backward-compat cases)

## Task Commits

Each task was committed atomically:

1. **Task 1: Backend flags support + unit tests** - `5994a21` (feat)
2. **Task 2: CreateSessionModal checkbox and flags input** - `01ea152` (feat)

## Files Created/Modified

- `apps/api/src/__tests__/session-flags.test.ts` - 4 TDD unit tests for flags passthrough
- `apps/api/src/session-manager.ts` - create() signature updated with flags? string[] param
- `apps/api/src/routes/sessions.ts` - PostSessionBody interface and body schema include flags array
- `apps/web/src/lib/api.ts` - createSession() accepts flags? string[] and sends in JSON body
- `apps/web/src/components/CreateSessionModal.tsx` - Checkbox + flags input with reset-on-open logic
- `apps/web/src/components/ui/checkbox.tsx` - shadcn Checkbox component (installed)
- `apps/web/src/components/ui/label.tsx` - shadcn Label component (installed)

## Decisions Made

- `flags ?? []` default in pty.spawn call ensures zero-arg backward compatibility
- `onOpenChange` handler chosen over handleSubmit for form reset — ensures fields clear on any modal close event, not just form submission
- No client-side validation on additional flags per plan spec — PTY surfaces errors naturally

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing Critical] Installed shadcn Label component**
- **Found during:** Task 2 (CreateSessionModal checkbox)
- **Issue:** Plan specified `@/components/ui/label` import but label.tsx did not exist in the project
- **Fix:** Ran `npx shadcn@latest add label` — installs label.tsx alongside checkbox.tsx
- **Files modified:** apps/web/src/components/ui/label.tsx (created)
- **Verification:** Import resolves, Checkbox label renders with htmlFor binding
- **Committed in:** 01ea152 (Task 2 commit)

---

**Total deviations:** 1 auto-fixed (1 missing critical dependency)
**Impact on plan:** Label component is required for accessible checkbox label binding. No scope creep.

## Issues Encountered

- `session-approval.test.ts` has 3 pre-existing failures from parallel agent work on session-manager.ts (pattern matching for approval detection). These are out of scope for this plan — only session-flags tests are new.

## Next Phase Readiness

- Flags passthrough is fully wired end-to-end
- UI is ready for manual validation: open CreateSessionModal, check the checkbox, verify session spawns with the flag
- Remaining phase 04 plans can build on this foundation

---
*Phase: 04-ux-polish*
*Completed: 2026-03-26*
