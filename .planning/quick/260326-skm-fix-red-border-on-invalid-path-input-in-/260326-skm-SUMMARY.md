---
phase: quick
plan: 260326-skm
subsystem: ui
tags: [shadcn, tailwind, aria, form-validation]
completed: 2026-03-26
duration: 5min
---

# Quick Task 260326-skm: fix red border on invalid path input in CreateSessionModal

**Added aria-invalid error styling to shadcn Input and wired it to error state in CreateSessionModal**

## Commits
- `8591688` — fix(modal): show red border on cwd input when session creation fails

## What Changed

- `apps/web/src/components/CreateSessionModal.tsx` — replaced `required` attr with `aria-invalid={!!error}` on cwd Input
- `apps/web/src/components/ui/input.tsx` — added `aria-[invalid=true]:border-destructive aria-[invalid=true]:focus-visible:ring-destructive` Tailwind classes

## Result

When a user submits an invalid path and gets an error message, the cwd Input now shows a red border matching the destructive color theme. The `required` attribute (which caused redundant native browser validation) was removed — submit is still blocked by `disabled={!cwd.trim()}`.
