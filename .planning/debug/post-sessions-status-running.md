---
status: diagnosed
trigger: "POST /sessions returns status: running instead of status: idle"
created: 2026-03-24T00:00:00Z
updated: 2026-03-24T00:00:00Z
symptoms_prefilled: true
goal: find_root_cause_only
---

## Current Focus

hypothesis: CONFIRMED — PTY is spawned eagerly inside SessionManager.create(), and status is hardcoded to "running" at construction time. The shared type SessionInfo has no "idle" variant — the type contract itself only allows "running" | "closed".
test: read session-manager.ts lines 17-33 and packages/types/src/index.ts line 5
expecting: confirmed
next_action: return diagnosis

## Symptoms

expected: POST /sessions returns status: "idle" (session created, PTY not yet started or initial state is idle)
actual: POST /sessions returns status: "running"
errors: none — purely behavioral
reproduction: POST /sessions with {"cwd": "/Users/toezbit"}
started: observed during development

## Eliminated

- hypothesis: "status might be set lazily after a WS connection or some async event"
  evidence: session-manager.ts line 31 sets status: "running" synchronously as part of the object literal in create(). No deferred assignment exists.
  timestamp: 2026-03-24T00:00:00Z

## Evidence

- timestamp: 2026-03-24T00:00:00Z
  checked: apps/api/src/session-manager.ts lines 17-33
  found: SessionManager.create() calls pty.spawn() on line 19, then immediately constructs the SessionRecord with status: "running" on line 31, before returning. The only other status transition is onExit -> "closed" (line 36).
  implication: "idle" state is never set anywhere; "running" is the initial and only live state.

- timestamp: 2026-03-24T00:00:00Z
  checked: packages/types/src/index.ts line 5
  found: SessionInfo.status is typed as 'running' | 'closed' — no "idle" variant exists in the shared type contract.
  implication: The type system was designed without an "idle" state. Adding it requires a type change plus a matching status value in SessionRecord.

- timestamp: 2026-03-24T00:00:00Z
  checked: apps/api/src/routes/sessions.ts line 27-28
  found: POST /sessions calls app.sessions.create(req.body.cwd) and immediately sends the returned record via toInfo(). No opportunity to observe an "idle" state — create() is synchronous and always returns a live PTY record.
  implication: Route layer is correct. The decision to spawn eagerly is entirely in session-manager.ts.

- timestamp: 2026-03-24T00:00:00Z
  checked: .planning/phases/01-foundation/01-UAT.md test 3 expected field
  found: UAT spec says expected response should include status: "idle". This is a spec vs implementation mismatch — the spec assumed lazy PTY spawning, but the implementation spawns eagerly.
  implication: Either the spec was aspirational (and the design should be changed to match), or the implementation made a deliberate simplification by collapsing idle+running into a single "running" state.

## Resolution

root_cause: apps/api/src/session-manager.ts lines 19 and 31. SessionManager.create() spawns the PTY process immediately (pty.spawn on line 19) and sets status: "running" synchronously as part of the object literal (line 31). There is no "idle" state in either the implementation (SessionRecord.status is typed "running" | "closed") or the shared contract (packages/types/src/index.ts SessionInfo.status is typed "running" | "closed"). The UAT spec expected lazy spawning (create session first, attach PTY later via WS), but the implementation chose eager spawning (PTY starts immediately on POST /sessions). This is a design choice, not a programming error — but it diverges from the spec.
fix: n/a (diagnosis only)
verification: n/a
files_changed: []
