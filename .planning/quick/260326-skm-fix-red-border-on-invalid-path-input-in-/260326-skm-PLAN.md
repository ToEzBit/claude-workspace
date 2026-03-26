---
phase: quick
plan: 260326-skm
type: execute
wave: 1
depends_on: []
files_modified:
  - apps/web/src/components/CreateSessionModal.tsx
  - apps/web/src/components/ui/input.tsx
autonomous: true
requirements: []

must_haves:
  truths:
    - "cwd Input shows red border when error state is set after failed session creation"
    - "cwd Input has no native browser required validation"
  artifacts:
    - path: "apps/web/src/components/CreateSessionModal.tsx"
      provides: "aria-invalid={!!error} on cwd Input"
    - path: "apps/web/src/components/ui/input.tsx"
      provides: "aria-[invalid=true] border/ring destructive styles"
---

<objective>
Add red border to working directory Input when session creation fails with an invalid path.

Root cause: cwd Input had `required` attr (native browser validation) but no error-state styling on the input itself. When API returns an error, `error` state is set and error message is shown — but no visual cue on the input.

Fix:
1. Replace `required` with `aria-invalid={!!error}` on cwd Input in CreateSessionModal
2. Add `aria-[invalid=true]:border-destructive aria-[invalid=true]:focus-visible:ring-destructive` to shadcn Input component
</objective>

<tasks>
<task type="auto">
  <name>Task 1: Add aria-invalid to cwd Input + Input component error styles</name>
  <files>apps/web/src/components/CreateSessionModal.tsx, apps/web/src/components/ui/input.tsx</files>
  <done>Red border appears on cwd input when error is set; no native browser validation; shadcn Input supports aria-invalid globally.</done>
</task>
</tasks>
