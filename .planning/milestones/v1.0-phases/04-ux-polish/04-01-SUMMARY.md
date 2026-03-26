---
phase: 04-ux-polish
plan: 01
subsystem: api, ui
tags: [node-pty, vitest, tailwind, status-detection, animation]

# Dependency graph
requires:
  - phase: 03-dashboard-status
    provides: SessionStatus type including 'waiting for input', StatusBadge component, setStatus() in session-manager
provides:
  - PTY approval prompt detection via ╭ + ❯ Yes pattern in session-manager.ts
  - recentChunks accumulator for multi-chunk pattern matching across onData calls
  - StatusBadge animate-pulse on full badge wrapper for waiting for input status
  - 5-test suite covering approval detection edge cases
affects: [04-02, 04-03]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "recentChunks ring buffer (500 chars) for PTY multi-chunk pattern matching in onData"
    - "badgeClassName config field on STATUS_CONFIG for badge-level Tailwind class application"
    - "TDD: write failing tests first, then implement production code to pass"

key-files:
  created:
    - apps/api/src/__tests__/session-approval.test.ts
  modified:
    - apps/api/src/session-manager.ts
    - apps/web/src/components/StatusBadge.tsx

key-decisions:
  - "recentChunks accumulator scoped alongside idleTimer in create() and reopen() to enable multi-chunk matching without cross-session interference"
  - "Clear recentChunks after approval detection to prevent re-triggering on same prompt"
  - "Both Badge and dot animate-pulse on waiting for input; only dot animates on working"

patterns-established:
  - "Pattern: PTY pattern detection uses rolling string accumulator not outputBuffer — avoids O(N) scan of full history on every data event"
  - "Pattern: badgeClassName in STATUS_CONFIG for badge-level animation, separate from dotClassName for dot-level animation"

requirements-completed: [STAT-02]

# Metrics
duration: 10min
completed: 2026-03-26
---

# Phase 4 Plan 1: Approval Prompt Detection + StatusBadge Pulse Summary

**PTY approval prompt detection via ╭ + ❯ Yes pattern with 500-char rolling buffer, pulsing amber StatusBadge for 'waiting for input' status**

## Performance

- **Duration:** 10 min
- **Started:** 2026-03-26T17:33:00Z
- **Completed:** 2026-03-26T17:43:00Z
- **Tasks:** 2
- **Files modified:** 3

## Accomplishments
- Backend detects Claude CLI tool approval prompts in PTY output using ╭ + ❯ Yes pattern match with a 500-character rolling accumulator for multi-chunk detection
- Applied detection to both create() and reopen() onData handlers — consistent behavior across new and reopened sessions
- StatusBadge now applies animate-pulse to the entire Badge wrapper (not just the dot) when status is 'waiting for input'
- 5-test TDD suite in session-approval.test.ts covers: same-chunk match, ╭-only no-match, ❯-Yes-only no-match, revert-to-working after approval, multi-chunk accumulation

## Task Commits

Each task was committed atomically:

1. **Task 1: Backend approval prompt detection + unit tests** - `dd6f6eb` (feat)
2. **Task 2: StatusBadge pulse animation for 'waiting for input'** - `12023d2` (feat)

**Plan metadata:** (docs commit follows)

_Note: Task 1 used TDD — failing tests written first, then production code._

## Files Created/Modified
- `apps/api/src/__tests__/session-approval.test.ts` - 5-test suite for approval prompt detection (created)
- `apps/api/src/session-manager.ts` - Added recentChunks accumulator and ╭ + ❯ Yes detection in both create() and reopen() onData handlers
- `apps/web/src/components/StatusBadge.tsx` - Added badgeClassName field to STATUS_CONFIG, set animate-pulse on badge wrapper and dot for 'waiting for input'

## Decisions Made
- recentChunks accumulator is scoped per-session (alongside idleTimer) so concurrent sessions do not share state
- Rolling buffer truncated to last 500 chars — sufficient to hold a full approval dialog while keeping memory bounded
- recentChunks is cleared after detection to prevent re-triggering on the same prompt before the user acts
- Both Badge and dot pulse for 'waiting for input'; only the dot pulses for 'working' — matches UI-SPEC pulse contract

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Approval detection is wired: backend sets 'waiting for input', StatusBadge pulses amber
- Plan 04-02 can build on this for terminal header pulse or session sorting changes
- All 85 API tests pass

---
*Phase: 04-ux-polish*
*Completed: 2026-03-26*

## Self-Check: PASSED
- FOUND: apps/api/src/__tests__/session-approval.test.ts
- FOUND: apps/api/src/session-manager.ts (recentChunks + pattern detection in both create() and reopen())
- FOUND: apps/web/src/components/StatusBadge.tsx (animate-pulse on badge wrapper)
- FOUND: .planning/phases/04-ux-polish/04-01-SUMMARY.md
- FOUND commit: dd6f6eb (feat: backend approval detection + tests)
- FOUND commit: 12023d2 (feat: StatusBadge pulse animation)
