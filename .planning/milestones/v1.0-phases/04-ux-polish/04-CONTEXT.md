# Phase 4: UX Polish - Context

**Gathered:** 2026-03-26
**Status:** Ready for planning

<domain>
## Phase Boundary

Inline tool call approval indicator without touching a terminal, and custom CLI flags on session creation — completing the interactive PTY workflow. Delivers SESS-04 and STAT-02.

</domain>

<decisions>
## Implementation Decisions

### Tool Call Approval Detection
- **D-1.1:** Detect approval prompt by matching ANSI box border `╭` AND `❯ Yes` together in PTY output stream — distinctive enough to avoid false positives in code output
- **D-1.2:** Detect only the specific tool approval prompt pattern, not broad "claude stopped outputting" heuristic — debounce-based idle detection already covers the general case
- **D-1.3:** On detection, set session status to `'waiting for input'` via existing `setStatus()` mechanism; status reverts to `'working'` → `'idle'` automatically when claude resumes output (existing debounce handles this)

### Approval Interaction
- **D-2.1:** No dedicated Approve/Deny buttons — users approve via the existing terminal pane using keyboard (desktop) or VirtualKeyboardBar arrow keys + Enter (mobile)
- **D-2.2:** Phase delivers a **status indicator** that tells users which session needs attention — navigation is already possible with existing tools

### Status Indicator Visual
- **D-3.1:** `waiting for input` badge pulses/blinks (CSS pulse animation) — more prominent than static badges
- **D-3.2:** Dashboard sort already floats `waiting for input` to top — no additional card highlight needed
- **D-3.3:** SessionHeader shows badge color change only (no extra text hint)
- **D-3.4:** No browser tab notification (title flash / favicon badge) — pulse animation on badge is sufficient

### Custom CLI Flags (Session Creation)
- **D-4.1:** CreateSessionModal gets one checkbox for `--dangerously-skip-permissions` plus a free-text field for any additional flags
- **D-4.2:** Only one predefined checkbox: `--dangerously-skip-permissions` — no other checkboxes
- **D-4.3:** Checkbox and free-text field reset to empty on every modal open — no persistence
- **D-4.4:** No client-side flag validation — invalid flags cause the session to fail visibly in the terminal; no pre-submit error handling needed

### Claude's Discretion
- Exact pulse animation CSS (duration, opacity range)
- How to merge checkbox flag + free-text flags into argv array (dedup, ordering)
- Badge color for `waiting for input` state

</decisions>

<specifics>
## Specific Ideas

- VirtualKeyboardBar already has ↑ ↓ ← → Enter — sufficient for navigating the approval menu on mobile without any changes
- User's primary flags: `--dangerously-skip-permissions` (frequent), others via free-text

</specifics>

<canonical_refs>
## Canonical References

No external specs — requirements are fully captured in decisions above.

### Requirements
- `REQUIREMENTS.md` §SESS-04 — Custom CLI flags requirement
- `REQUIREMENTS.md` §STAT-02 — Tool call approval requirement

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `apps/web/src/components/VirtualKeyboardBar.tsx`: Already has ↑↓←→ Enter — no changes needed for approval interaction
- `apps/web/src/components/CreateSessionModal.tsx`: Dialog with cwd + name fields; add checkbox + flags text input here
- `apps/web/src/components/SessionCard.tsx`: Renders StatusBadge — pulse animation hooks here
- `apps/web/src/components/SessionHeader.tsx`: Shows status badge — badge color change hooks here
- `packages/types/src/index.ts`: `SessionStatus = 'idle' | 'working' | 'waiting for input' | 'closed'` — already defined, no type changes needed

### Established Patterns
- `setStatus(record, status)` in session-manager.ts: existing setter for status transitions — use this to set `'waiting for input'` on detection
- WebSocket `{ type: 'status'; status: SessionStatus }` message: already emits on status change — frontend will receive `waiting for input` automatically once session-manager sets it
- `outputBuffer` ring buffer in SessionRecord: PTY data chunks land here — same stream to attach pattern matching to

### Integration Points
- `apps/api/src/session-manager.ts` — Add PTY output parser: subscribe to `pty.onData`, match pattern, call `setStatus(record, 'waiting for input')`
- `apps/api/src/routes/sessions.ts` — Add `flags?: string[]` to POST /sessions body schema; pass to session-manager spawn args
- `apps/web/src/lib/api.ts` — Add `flags?: string[]` param to `createSession()`
- `apps/web/src/components/CreateSessionModal.tsx` — Add checkbox + text input; build flags array before calling createSession
- StatusBadge component (or Tailwind class on badge): Add `animate-pulse` when status === `'waiting for input'`

</code_context>

<deferred>
## Deferred Ideas

- `--chrome` flag checkbox — user decided not to include; can be added to free-text field manually
- Browser tab title flash / favicon badge notification — explicitly out of scope (NOTF-01 is v2)
- "Yes, and don't ask again this session" option — would require tracking session-level tool permissions; out of scope

</deferred>

---

*Phase: 04-ux-polish*
*Context gathered: 2026-03-26*
