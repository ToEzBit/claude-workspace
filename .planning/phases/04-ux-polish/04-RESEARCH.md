# Phase 4: UX Polish - Research

**Researched:** 2026-03-26
**Domain:** PTY output pattern matching, Fastify body schema extension, shadcn/ui Checkbox integration
**Confidence:** HIGH

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Tool Call Approval Detection**
- D-1.1: Detect approval prompt by matching ANSI box border `╭` AND `❯ Yes` together in PTY output stream
- D-1.2: Detect only the specific tool approval prompt pattern, not broad idle heuristic
- D-1.3: On detection, set session status to `'waiting for input'` via existing `setStatus()` mechanism; reverts via existing debounce when claude resumes

**Approval Interaction**
- D-2.1: No dedicated Approve/Deny buttons — users approve via the terminal pane (keyboard or VirtualKeyboardBar)
- D-2.2: Phase delivers a status indicator only — navigation already possible with existing tools

**Status Indicator Visual**
- D-3.1: `waiting for input` badge pulses/blinks (CSS animate-pulse on Badge wrapper)
- D-3.2: Dashboard sort already floats `waiting for input` to top — no additional card highlight
- D-3.3: SessionHeader shows badge color change only (no extra text hint)
- D-3.4: No browser tab notification — pulse animation is sufficient

**Custom CLI Flags (Session Creation)**
- D-4.1: CreateSessionModal gets one checkbox for `--dangerously-skip-permissions` plus a free-text field
- D-4.2: Only one predefined checkbox: `--dangerously-skip-permissions`
- D-4.3: Checkbox and free-text field reset to empty on every modal open
- D-4.4: No client-side flag validation — invalid flags fail visibly in the terminal

### Claude's Discretion
- Exact pulse animation CSS (duration, opacity range)
- How to merge checkbox flag + free-text flags into argv array (dedup, ordering)
- Badge color for `waiting for input` state

### Deferred Ideas (OUT OF SCOPE)
- `--chrome` flag checkbox
- Browser tab title flash / favicon badge notification (NOTF-01 is v2)
- "Yes, and don't ask again this session" option
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| SESS-04 | User can launch a session with custom claude CLI flags (e.g., `--dangerously-skip-permissions`) | Backend: extend POST /sessions body schema with `flags?: string[]`; pass to `pty.spawn()` args. Frontend: CreateSessionModal checkbox + free-text → merged flags array → `createSession()`. |
| STAT-02 | User can approve or deny pending tool calls from within the browser without switching to a terminal | Backend: pattern match `╭` + `❯ Yes` in `pty.onData`, call `setStatus(record, 'waiting for input')`. Frontend: `animate-pulse` on StatusBadge when `status === 'waiting for input'`. Status reverts via existing debounce. |
</phase_requirements>

---

## Summary

Phase 4 delivers two surgical features on top of the completed Phase 3 foundation. Both touch a narrow, well-bounded set of files and require no new architectural patterns beyond what is already established.

**STAT-02 (tool call approval indicator):** The entire status state machine and WebSocket push pipeline already exists. The only missing piece is a PTY output parser that recognises when claude is waiting for tool approval, and the `animate-pulse` class on the StatusBadge. The detection strategy is a simple substring scan on each `onData` chunk — no regex, no ANSI stripping required because the two target characters (`╭`, `❯`) are visually distinctive enough that they will not appear together in code output. The detection attaches inside the existing `ptyProcess.onData` callback already wired in `SessionManager.create()` (and `reopen()`).

**SESS-04 (custom CLI flags):** `pty.spawn()` already accepts an args array as its second argument (currently `[]`). Passing additional flags is a matter of forwarding a `flags?: string[]` from the POST body through `SessionManager.create()` into the spawn call. On the frontend, the CreateSessionModal adds a `Checkbox` (new shadcn component to install) and a plain `Input` field, merges them into a `string[]`, and passes them to the updated `createSession()` API helper.

**Primary recommendation:** Implement in two parallel waves — Wave A (backend: pattern matching + flags passthrough) and Wave B (frontend: StatusBadge pulse + CreateSessionModal fields). Both waves are independent; Wave A has no frontend dependency and Wave B has no backend dependency beyond the type contract already defined.

---

## Standard Stack

### Core (already installed — no new runtime deps required)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| node-pty | 1.1.0 | PTY spawning with args passthrough | `spawn(file, args, opts)` — second arg is the argv array |
| @fastify/websocket | ^11.2.0 | WS status push (existing) | Already in use; no change |
| zustand | ^5.x | Frontend store (existing) | Already manages session list with `updateSessionStatus` |
| Tailwind CSS v4 | (project) | `animate-pulse` class | Built-in; no install needed |

### New Component (frontend only)

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| shadcn/ui Checkbox | CLI install | `--dangerously-skip-permissions` checkbox | Install via `npx shadcn add checkbox` in `apps/web` |

**The `checkbox` component is the only new dependency in Phase 4.** All other libraries are already installed.

**Installation (apps/web only):**
```bash
cd apps/web && npx shadcn add checkbox
```

This creates `apps/web/src/components/ui/checkbox.tsx`. No pnpm workspace install needed — shadcn copies source, no separate npm package.

**Version verification:** Checkbox is a shadcn component (source-copy, not npm package). No version pinning required. shadcn CLI v4 is active (March 2026 per STATE.md).

---

## Architecture Patterns

### Pattern 1: PTY Output Pattern Matching (STAT-02)

**What:** Attach a scanner to the existing `ptyProcess.onData` callback in `SessionManager.create()`. When both marker characters appear in a chunk, call `setStatus(record, 'waiting for input')`.

**When to use:** Only for the specific approval prompt. The existing debounce handles the return transition automatically.

**Integration point:** `apps/api/src/session-manager.ts` — inside the `ptyProcess.onData` handler, after updating the ring buffer.

**Key detail from codebase analysis:** The current `onData` handler (lines 50-65 of session-manager.ts) always calls `setStatus(record, 'working')` on any data. The pattern match must run BEFORE or ALONGSIDE this — setting `waiting for input` after the `working` call would be immediately overwritten. The correct approach: check for the approval pattern first; if matched, call `setStatus(record, 'waiting for input')` and skip the `working` transition for that chunk. The idle debounce continues to run so the session eventually falls back to `idle` once the user responds and claude resumes.

**Implementation:**
```typescript
// Source: session-manager.ts onData handler (existing, extend this block)
ptyProcess.onData((data) => {
  record.lastActiveAt = new Date().toISOString()
  record.outputBuffer.push(data)
  if (record.outputBuffer.length > OUTPUT_BUFFER_MAX) {
    record.outputBuffer.shift()
  }

  if (record.status !== 'closed') {
    // Pattern match for tool approval prompt (STAT-02)
    const isApprovalPrompt = data.includes('╭') && data.includes('❯ Yes')
    if (isApprovalPrompt) {
      if (idleTimer) clearTimeout(idleTimer)
      this.setStatus(record, 'waiting for input')
    } else {
      this.setStatus(record, 'working')
      if (idleTimer) clearTimeout(idleTimer)
      idleTimer = setTimeout(() => {
        if (record.status === 'working') this.setStatus(record, 'idle')
      }, IDLE_DEBOUNCE_MS)
    }
  }
})
```

**Note:** The `reopen()` method in session-manager.ts duplicates the `onData` handler verbatim (lines 112-125). The same pattern match must be applied there too.

### Pattern 2: CLI Flags Passthrough (SESS-04)

**What:** Extend the `create()` method signature to accept `flags?: string[]`; pass them as the second argument to `pty.spawn()`.

**When to use:** POST /sessions body includes `flags` array.

**Integration points:**
1. `apps/api/src/session-manager.ts` — `create(cwd, name?, flags?)` → `pty.spawn('claude', flags ?? [], ...)`
2. `apps/api/src/routes/sessions.ts` — Add `flags` to `PostSessionBody` interface and Fastify JSON schema
3. `apps/web/src/lib/api.ts` — Add `flags?: string[]` to `createSession()` signature and body

**Implementation:**
```typescript
// session-manager.ts — updated signature
create(cwd: string, name?: string, flags?: string[]): SessionRecord {
  const ptyProcess = pty.spawn('claude', flags ?? [], { ... })
  // rest unchanged
}
```

```typescript
// routes/sessions.ts — updated schema
interface PostSessionBody {
  cwd: string
  name?: string
  flags?: string[]
}
// schema addition:
flags: { type: 'array', items: { type: 'string' } }
```

```typescript
// api.ts — updated createSession
export async function createSession(
  cwd: string,
  name?: string,
  flags?: string[]
): Promise<SessionInfo> {
  const body = { cwd, ...(name ? { name } : {}), ...(flags?.length ? { flags } : {}) }
  // ...
}
```

### Pattern 3: StatusBadge Pulse (STAT-02)

**What:** Add `animate-pulse` to the Badge wrapper element when `status === 'waiting for input'`.

**Current state:** `StatusBadge.tsx` already has the `waiting for input` entry in `STATUS_CONFIG` but no `animate-pulse` on the Badge wrapper. The working dot has `animate-pulse` on the dot only.

**Implementation:**
```tsx
// StatusBadge.tsx — extend STATUS_CONFIG entry
'waiting for input': {
  label: 'Waiting',
  className: 'text-[oklch(0.769_0.188_70.08)] border-[oklch(0.769_0.188_70.08)] bg-[oklch(0.769_0.188_70.08_/_0.08)]',
  badgeClassName: 'animate-pulse',  // add badge-level class field
},
```

Then in the render:
```tsx
<Badge
  variant="outline"
  className={cn('gap-1.5 text-xs', config.className, config.badgeClassName, className)}
>
```

The UI-SPEC mandates Tailwind's default `animate-pulse` (2s, opacity 100%→50%→100%). Do not override duration or opacity range.

### Pattern 4: CreateSessionModal Flags Section (SESS-04)

**What:** Add shadcn `Checkbox` + `Label` and a plain `Input` to the modal form. Reset both on modal open via `onOpenChange`.

**Field order (from UI-SPEC):**
1. cwd Input (existing)
2. name Input (existing)
3. Checkbox — `Skip permissions (--dangerously-skip-permissions)` (new)
4. Additional flags Input (new)
5. Error message (existing)
6. Create Session button (existing)

**Reset pattern:** Both new fields must reset when `open` transitions to `false`. Use a `useEffect` on `open`:
```tsx
useEffect(() => {
  if (!open) {
    setSkipPermissions(false)
    setAdditionalFlags('')
  }
}, [open])
```

**Flag merge logic (Claude's discretion — recommendation):** Build the `flags` array on submit:
```tsx
const buildFlags = (): string[] => {
  const flags: string[] = []
  if (skipPermissions) flags.push('--dangerously-skip-permissions')
  // Split on whitespace, filter empty strings, dedup via Set
  const extra = additionalFlags
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  for (const flag of extra) {
    if (!flags.includes(flag)) flags.push(flag)
  }
  return flags
}
```

Pass `buildFlags()` (or `undefined` if empty) to `createSession()`.

### Anti-Patterns to Avoid

- **Setting `waiting for input` after `working` in same tick:** `setStatus` is a no-op if `status === status`, but the order matters when they differ. Always check for the approval pattern first to avoid a `working` flash before `waiting for input`.
- **Stripping ANSI before pattern match:** Not needed. `╭` and `❯` are Unicode box/arrow chars that survive raw PTY output without escaping. Stripping would add complexity for no benefit.
- **Using `includes()` on concatenated buffer:** Pattern match on the incoming `data` chunk only (not the whole outputBuffer). The approval prompt arrives as a single PTY write event; matching on the buffer would re-trigger on replay.
- **Applying `animate-pulse` to the dot:** Working already uses `animate-pulse` on the dot only. For `waiting for input`, the entire Badge wrapper pulses per D-3.1/UI-SPEC.
- **Checkbox label not wrapping checkbox:** UI-SPEC requires 44px minimum touch target. Achieve via `<Label htmlFor="skip-perms" className="flex items-center gap-2 min-h-[44px] cursor-pointer">`.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Checkbox UI with accessible label | Custom styled div+span | shadcn `Checkbox` + `Label` | Radix Checkbox handles keyboard, focus ring, ARIA checked state |
| Parsing free-text flags string | Custom parser | `String.split(/\s+/).filter(Boolean)` | Sufficient for space-separated flags; no shell quoting needed (flags are not shell strings, they are argv entries) |
| Badge animation | Custom keyframes | Tailwind `animate-pulse` | Already in Tailwind v4; UI-SPEC mandates default duration |

**Key insight:** This phase has zero new infrastructure. Every problem is solved by extending existing patterns.

---

## Common Pitfalls

### Pitfall 1: Pattern Match Triggers on `reopen()` Duplicate Handler
**What goes wrong:** `SessionManager.reopen()` (lines 96-133 of session-manager.ts) duplicates the entire `onData` handler from `create()`. If you only add the pattern match to `create()`, reopened sessions never get `waiting for input` detection.
**Why it happens:** The code was duplicated during Phase 3 to handle the reset-and-rewire lifecycle for reopened PTYs.
**How to avoid:** Add the pattern match to BOTH `create()` and `reopen()` onData handlers. Consider extracting a `buildOnDataHandler(record, getIdleTimer)` helper to avoid future drift.
**Warning signs:** Tests pass for fresh sessions but a reopened session never shows `waiting for input`.

### Pitfall 2: `setStatus('working')` Races `setStatus('waiting for input')`
**What goes wrong:** The current onData always calls `setStatus(record, 'working')` unconditionally. If you add the approval check as an `if` after the `working` call, the status oscillates: `working` fires (listener notified → WS sends `working`), then `waiting for input` fires (listener notified → WS sends `waiting for input`). The frontend receives two status messages for one prompt.
**Why it happens:** `setStatus` fires listeners synchronously; both messages go out in the same microtask.
**How to avoid:** Guard the `working` transition with `else` so exactly one status is set per `onData` invocation (see Pattern 1 code above).
**Warning signs:** Browser console shows two consecutive `status` WebSocket messages for one PTY chunk.

### Pitfall 3: Checkbox State Not Resetting on Modal Close
**What goes wrong:** User checks the skip-permissions box, cancels the modal, reopens — box is still checked. D-4.3 requires reset on every open.
**Why it happens:** React state persists as long as the component is mounted. Dialog uses conditional rendering but the state doesn't auto-reset unless explicitly handled.
**How to avoid:** Use `onOpenChange` callback to reset both `skipPermissions` and `additionalFlags` to defaults when dialog closes. Alternatively, use a `key={open ? 'open' : 'closed'}` on the form to force remount — but the `useEffect` approach is cleaner.
**Warning signs:** Checkbox retains checked state between modal opens.

### Pitfall 4: Empty `flags` Array Sent to Backend
**What goes wrong:** If no flags are selected, the body sends `flags: []`. The Fastify schema allows it, but it adds needless noise to the request and complicates backend tests.
**Why it happens:** Sending `flags: buildFlags()` unconditionally includes an empty array when neither field has input.
**How to avoid:** Only include `flags` in the request body when the array is non-empty: `...(flags.length ? { flags } : {})`.

### Pitfall 5: `╭` Pattern False Positive in Code Output
**What goes wrong:** Claude might print a box-drawing character in code output (markdown tables, ASCII art, etc.) that contains `╭`. If `❯ Yes` also appears nearby, it could falsely trigger `waiting for input`.
**Why it happens:** The detection looks at raw PTY chunks.
**How to avoid:** This risk was accepted per D-1.1 in CONTEXT.md. The combination of `╭` AND `❯ Yes` in the same PTY chunk is highly specific to the interactive approval menu. The decision was deliberate. If false positives emerge in practice, a third anchor (e.g., `╭─` or checking for `❯ No` as well) can be added without changing the architecture.
**Warning signs:** Session transitions to `waiting for input` during code output that contains box borders.

---

## Code Examples

Verified patterns from existing codebase:

### Existing onData handler (session-manager.ts lines 50-65)
```typescript
// Source: apps/api/src/session-manager.ts
ptyProcess.onData((data) => {
  record.lastActiveAt = new Date().toISOString()
  record.outputBuffer.push(data)
  if (record.outputBuffer.length > OUTPUT_BUFFER_MAX) {
    record.outputBuffer.shift()
  }
  if (record.status !== 'closed') {
    this.setStatus(record, 'working')
    if (idleTimer) clearTimeout(idleTimer)
    idleTimer = setTimeout(() => {
      if (record.status === 'working') this.setStatus(record, 'idle')
    }, IDLE_DEBOUNCE_MS)
  }
})
```

### Existing StatusBadge STATUS_CONFIG pattern
```typescript
// Source: apps/web/src/components/StatusBadge.tsx
const STATUS_CONFIG: Record<SessionStatus, { label: string; className: string; dotClassName?: string }> = {
  'waiting for input': {
    label: 'Waiting',
    className: '...',
    // Currently no badgeClassName — Phase 4 adds this
  },
}
```

### Existing CreateSessionModal form pattern
```tsx
// Source: apps/web/src/components/CreateSessionModal.tsx
const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault()
  if (!cwd.trim()) return
  // ...
  const session = await createSession(cwd.trim(), name.trim() || undefined)
  // Phase 4: add flags arg here
}
```

### shadcn Checkbox usage pattern (from shadcn docs)
```tsx
// Source: https://ui.shadcn.com/docs/components/checkbox
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'

<div className="flex items-center gap-2 min-h-[44px]">
  <Checkbox
    id="skip-perms"
    checked={skipPermissions}
    onCheckedChange={(checked) => setSkipPermissions(checked === true)}
  />
  <Label htmlFor="skip-perms" className="text-sm cursor-pointer">
    Skip permissions (--dangerously-skip-permissions)
  </Label>
</div>
```

Note: shadcn `Label` comes from `@/components/ui/label`. Check if it is already installed; if not, `npx shadcn add label` as well (Checkbox often depends on it).

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| pty.spawn('claude', []) | pty.spawn('claude', flags ?? []) | Phase 4 | Enables custom argv without architecture change |
| Static `waiting for input` badge | `animate-pulse` badge wrapper | Phase 4 | Visual prominence for approval needed attention |
| POST /sessions `{cwd, name?}` | POST /sessions `{cwd, name?, flags?}` | Phase 4 | Backwards-compatible schema extension |

**Nothing deprecated in Phase 4.** All existing APIs remain unchanged and backwards-compatible.

---

## Open Questions

1. **Label component availability**
   - What we know: shadcn `Checkbox` component uses `Label` from `@/components/ui/label`. `label.tsx` is not in the current `apps/web/src/components/ui/` listing.
   - What's unclear: Does `npx shadcn add checkbox` auto-install the Label dependency, or must it be installed separately?
   - Recommendation: Run `npx shadcn add checkbox` first. If `label.tsx` is not created, run `npx shadcn add label` as a follow-up step. Wave 0 should verify this.

2. **Pattern match: multi-chunk approval prompt**
   - What we know: Claude's approval prompt contains `╭` and `❯ Yes`. The detection checks a single `data` chunk.
   - What's unclear: Whether the prompt always arrives in a single PTY write, or could be split across two consecutive chunks.
   - Recommendation: Treat this as LOW risk for initial implementation. If split chunks become an issue, maintain a small `approvalBuffer` (last 2 chunks concatenated) for the pattern check. Per D-1.1, the single-chunk approach is the locked decision; only revisit if empirically false-negative.

---

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest (apps/api: `apps/api/vitest.config.ts`; apps/web: `apps/web/vitest.config.ts`) |
| Config file | `apps/api/vitest.config.ts` — globals:true, testTimeout:10000 |
| Quick run command | `pnpm --filter api test --run` |
| Full suite command | `pnpm --filter api test --run && pnpm --filter web test --run` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| STAT-02 | `setStatus('waiting for input')` called when `╭` + `❯ Yes` appears in onData | unit | `pnpm --filter api test --run session-manager` | ❌ Wave 0 |
| STAT-02 | Status reverts to working/idle after approval prompt (debounce still fires) | unit | `pnpm --filter api test --run session-manager` | ❌ Wave 0 |
| STAT-02 | StatusBadge renders `animate-pulse` class when status is `waiting for input` | unit | `pnpm --filter web test --run` | ❌ Wave 0 |
| SESS-04 | `create(cwd, name, flags)` passes flags to pty.spawn args | unit | `pnpm --filter api test --run session-manager` | ❌ Wave 0 |
| SESS-04 | POST /sessions with `flags` array accepted by schema, forwarded to create() | unit | `pnpm --filter api test --run sessions` | ❌ Wave 0 |
| SESS-04 | `createSession(cwd, name, flags)` sends flags in request body | unit | `pnpm --filter web test --run` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `pnpm --filter api test --run`
- **Per wave merge:** `pnpm --filter api test --run && pnpm --filter web test --run`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `apps/api/src/__tests__/session-manager-phase4.test.ts` — covers STAT-02 detection, SESS-04 flags passthrough
- [ ] `apps/api/src/__tests__/sessions-phase4.test.ts` — covers POST /sessions with flags schema
- [ ] `apps/web/src/__tests__/StatusBadge.test.tsx` — covers animate-pulse on `waiting for input`
- [ ] `apps/web/src/__tests__/CreateSessionModal.test.tsx` — covers checkbox/flags reset behavior

---

## Sources

### Primary (HIGH confidence)
- Direct codebase reading: `apps/api/src/session-manager.ts` — confirmed `pty.spawn('claude', [], ...)` signature; both `create()` and `reopen()` duplicate onData handler
- Direct codebase reading: `apps/web/src/components/StatusBadge.tsx` — confirmed `waiting for input` has no badgeClassName; gap-1.5 dot spacing is pre-existing
- Direct codebase reading: `apps/web/src/components/CreateSessionModal.tsx` — confirmed existing field order and reset pattern
- Direct codebase reading: `packages/types/src/index.ts` — `SessionStatus = 'idle' | 'working' | 'waiting for input' | 'closed'` already defined; no type changes needed
- Direct codebase reading: `apps/web/src/lib/api.ts` — confirmed `createSession(cwd, name?)` signature; needs `flags?` added
- Direct codebase reading: `apps/api/src/routes/sessions.ts` — confirmed `PostSessionBody {cwd, name?}` needs `flags?` extension
- `.planning/phases/04-ux-polish/04-CONTEXT.md` — locked decisions D-1.1 through D-4.4
- `.planning/phases/04-ux-polish/04-UI-SPEC.md` — visual contract, spacing, typography, component inventory
- `apps/web/src/components/ui/` directory listing — confirmed `checkbox.tsx` NOT yet installed; `badge.tsx`, `button.tsx`, `dialog.tsx`, `input.tsx` present

### Secondary (MEDIUM confidence)
- node-pty docs (CLAUDE.md reference): `pty.spawn(file, args, options)` — second argument is args array; currently `[]`
- shadcn/ui checkbox component: standard Radix-based checkbox with `Checkbox` + `Label` pattern

### Tertiary (LOW confidence)
- PTY chunk boundary behaviour for multi-line prompts — unverified empirically; single-chunk assumption is locked per D-1.1

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all libraries already in project; only shadcn Checkbox is new (source copy, no npm install)
- Architecture: HIGH — extending existing patterns (onData handler, Fastify schema, React state); no new abstractions
- Pitfalls: HIGH for items 1-4 (detected from direct codebase reading); MEDIUM for item 5 (false positive risk, accepted per design decision)

**Research date:** 2026-03-26
**Valid until:** 2026-04-26 (stable domain — Tailwind v4, shadcn, Fastify 5, node-pty APIs all stable)
