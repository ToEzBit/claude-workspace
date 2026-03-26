# Phase 3: Dashboard and Status - Research

**Researched:** 2026-03-25
**Domain:** Multi-session dashboard, PTY status detection, Zustand state management, Claude Code hooks
**Confidence:** HIGH (core stack verified); MEDIUM (status detection — empirical validation still required per D-08)

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Dashboard Layout**
- D-01: Two pages: `/` = dashboard list, `/session/[id]` = terminal view
- D-02: Dashboard list replaces `CreateSessionForm` at `/`; create form moves to modal or inline section
- D-03: Sessions stay alive when switching — PTY lifecycle independent of WebSocket
- D-04: Multiple sessions simultaneously = multiple browser tabs; "Open in new tab" affordance
- D-05: No in-page multi-pane in Phase 3 (PANE-01 is v2 backlog)

**Mobile Layout**
- D-06: Mobile: full-width stacked cards; tap → navigate to `/session/[id]` full-screen; no split-pane

**Status Detection**
- D-07: Four states: `idle` / `working` / `waiting for input` / `closed`
  - `closed` — PTY process exit event
  - `working` — PTY data actively arriving
  - `idle` — PTY data stopped; Claude has returned control to user
  - `waiting for input` — Claude waiting for tool call approval
- D-08: Build PTY output logger (test harness) as first Phase 3 task; derive regex empirically
- D-09: Status changes emitted as `{ type: 'status', status: ... }` WebSocket message
- D-10: Status badge shown in dashboard card AND terminal page header

**Conversation History**
- D-11: History UI = xterm.js instance replaying ring buffer output; no parsed chat view
- D-12: Closed sessions soft-deleted; SessionManager keeps record + buffer; status = `closed`
- D-13: History in-memory only; no persistence across server restarts
- D-14: Ring buffer size increased from 500 → 2000 chunks

**Session Identity**
- D-15: Session name set at create form AND inline-editable in dashboard card
- D-16: Default name = last segment of cwd. E.g., `/Users/alice/project/foo` → `foo`
- D-17: Dashboard card displays: session name, cwd, status badge, last-active time

**Sort & Filter**
- D-18: Default sort: last-active time descending
- D-19: Filter: status buttons (All / Running / Closed) + search box (name or cwd substring)

### Claude's Discretion
- Exact regex patterns for status detection (derived empirically from test harness output)
- Debounce timing for `working` → `idle` transition (avoid flickering)
- Modal vs. inline form for "Create Session" on dashboard
- Zustand store structure for session list + filter/sort state
- shadcn components to install (Dialog, Input already exists, Badge already exists)
- Inline edit UX for session name (click-to-edit vs. edit icon)

### Deferred Ideas (OUT OF SCOPE)
- In-page multi-pane (side-by-side terminals) — PANE-01, v2 backlog
- Persist history across server restarts — out of scope Phase 3
- Browser notifications on status change — NOTF-01, v2 backlog
- Tool call approval UI — Phase 4 (STAT-02)
- Custom CLI flags on session creation — Phase 4 (SESS-04)
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| SESS-03 | User can set a name/label for a session | Session identity decisions D-15/D-16; `POST /sessions` body extension + inline edit component |
| TERM-04 | Reconnecting user sees previous output via scrollback ring buffer | Ring buffer flush pattern already implemented; increase buffer to 2000 (D-14); replay is existing WS flush behavior |
| STAT-01 | Session status indicator (idle/working/waiting/closed) on dashboard and terminal view | Status state machine in SessionManager; WS `status` message type; hook-driven OR heuristic detection |
| DASH-01 | Dashboard listing all sessions with name, cwd, status, last-active time | Zustand store; polling GET /sessions or WS-pushed updates; SessionCard component |
| DASH-02 | User can switch between sessions (click to open terminal view) | Next.js router.push(`/session/${id}`); sessions kept alive (D-03) |
| DASH-03 | User can view conversation history log for any session including closed ones | Soft-delete (D-12); history terminal component replaying ring buffer; second xterm instance |
| DASH-04 | User can sort sessions by status or filter by name | Zustand filter/sort state; derived selector; filter bar component |
</phase_requirements>

---

## Summary

Phase 3 builds on a complete Phase 2 foundation. The primary technical challenges are: (1) Claude CLI status detection via PTY output parsing, (2) the Zustand store design for cross-component session state, (3) soft-deleting closed sessions without losing their output buffer, and (4) rendering a second xterm.js instance for history replay.

The Claude Code hooks API (HTTP type, available since v2.1+) offers a cleaner alternative to PTY pattern matching for status state transitions. Instead of grepping raw terminal bytes, the Fastify backend can receive structured POST requests from Claude Code when `UserPromptSubmit`, `Stop`, and `PermissionRequest` fire. This is HIGH confidence for `working` and `idle` detection; `waiting for input` maps to `PermissionRequest` hook. A hybrid approach is recommended: hooks as primary, PTY heuristic as fallback.

The dashboard's live data problem is solved with periodic polling (2-second interval using `setInterval` in a `useEffect` — the simplest approach for a personal tool). Status updates delivered via existing WebSocket `status` message type are the real-time signal. Zustand store holds the session list; individual session WS messages update status in the store.

**Primary recommendation:** Hook-driven status detection (HTTP hooks → Fastify `/hooks/*` routes) + Zustand store with `useShallow` for session list + polling for initial/fallback sync.

---

## Standard Stack

### Core (already installed — no new installs required)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| zustand | 5.0.12 (NOT installed yet in apps/web) | Cross-component session list + filter/sort state | CLAUDE.md recommendation; 3KB; no boilerplate; flat store; `useShallow` for object selectors |
| Next.js | ^16.2.1 | App Router routing, page navigation | Already installed |
| @xterm/xterm | 6.0.0 | History replay terminal (second xterm instance for DASH-03) | Already installed; same instance pattern as TerminalPane |
| shadcn/ui | CLI ^4 (pnpm dlx shadcn@latest) | Dialog component for create session modal | Badge/Button/Input already installed |

### New Installs Required

| Library | Version | Purpose | Install Command |
|---------|---------|---------|-----------------|
| zustand | ^5.0.12 | Session state store | `pnpm --filter @workspace/web add zustand` |
| lucide-react | latest (check: `npm view lucide-react version`) | Icons (edit, external link, filter) | `pnpm --filter @workspace/web add lucide-react` |

> **Version verification:** Run `npm view zustand version` (returns 5.0.12), `npm view lucide-react version` before installing.

shadcn Dialog component (for create session modal):
```bash
pnpm dlx shadcn@latest add dialog
```

### Supporting (already available)

| Library | Version | Purpose |
|---------|---------|---------|
| @xterm/addon-fit | 0.11.0 | Fit history replay terminal to container |
| @testing-library/react | 16.3.2 | Component tests (jsdom env, already configured) |
| vitest | ^4.1.1 | Unit tests (vitest.config.ts exists in both apps) |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `setInterval` polling | SWR `refreshInterval` | SWR adds a dependency; polling is 10 lines and sufficient for a personal tool |
| HTTP hooks for status | PTY regex matching | Regex is fragile across Claude versions; hooks are structured and versioned. But hooks require user-level config in `~/.claude/settings.json` |
| zustand flat store | Context + useReducer | Context causes full tree re-renders; zustand with selectors re-renders only subscribed components |

---

## Architecture Patterns

### Recommended Project Structure (Phase 3 additions)

```
apps/
├── api/src/
│   ├── routes/
│   │   ├── sessions.ts          # extend: name field in POST, PATCH /sessions/:id/name
│   │   ├── sessions-ws.ts       # extend: emit { type: 'status', status } messages
│   │   └── hooks.ts             # NEW: POST /hooks/user-prompt, /hooks/stop, /hooks/permission
│   └── session-manager.ts       # extend: 4-state status, lastActiveAt, name, soft-delete
└── web/src/
    ├── app/
    │   ├── page.tsx             # REPLACE: dashboard list + create affordance
    │   └── session/[id]/page.tsx # EXISTING: add status prop wiring
    ├── components/
    │   ├── SessionCard.tsx       # NEW: card for dashboard list
    │   ├── SessionDashboard.tsx  # NEW: list + filter bar + sort controls
    │   ├── CreateSessionModal.tsx # NEW: Dialog wrapping existing form logic
    │   ├── FilterBar.tsx         # NEW: status buttons + name search input
    │   ├── HistoryTerminal.tsx   # NEW: read-only xterm replay for DASH-03
    │   └── SessionHeader.tsx     # EXTEND: 4-state status badge
    └── lib/
        └── store.ts             # NEW: Zustand store
```

### Pattern 1: Zustand Store for Session List

**What:** Single flat store holds session list, filter state, sort state, and actions. Selectors derive filtered/sorted view. Components subscribe to specific slices.

**When to use:** Any component that needs session list, filter, or sort state. Avoids prop-drilling through page → dashboard → card → filter.

```typescript
// Source: https://zustand.docs.pmnd.rs/learn/guides/beginner-typescript
// apps/web/src/lib/store.ts
import { create } from 'zustand'
import { combine } from 'zustand/middleware'
import { useShallow } from 'zustand/react/shallow'
import type { SessionInfo } from '@workspace/types'

export type FilterStatus = 'all' | 'running' | 'closed'
export type SortBy = 'lastActive' | 'status' | 'name'

const useSessionStore = create(
  combine(
    {
      sessions: [] as SessionInfo[],
      filterStatus: 'all' as FilterStatus,
      filterName: '',
      sortBy: 'lastActive' as SortBy,
    },
    (set, get) => ({
      setSessions: (sessions: SessionInfo[]) => set({ sessions }),
      updateSessionStatus: (id: string, status: SessionInfo['status']) =>
        set((s) => ({
          sessions: s.sessions.map((sess) =>
            sess.id === id ? { ...sess, status } : sess
          ),
        })),
      updateSessionName: (id: string, name: string) =>
        set((s) => ({
          sessions: s.sessions.map((sess) =>
            sess.id === id ? { ...sess, name } : sess
          ),
        })),
      setFilterStatus: (filterStatus: FilterStatus) => set({ filterStatus }),
      setFilterName: (filterName: string) => set({ filterName }),
      setSortBy: (sortBy: SortBy) => set({ sortBy }),
      getFilteredSorted: () => {
        const { sessions, filterStatus, filterName, sortBy } = get()
        let result = sessions
        if (filterStatus !== 'all') {
          result = result.filter((s) =>
            filterStatus === 'running'
              ? s.status !== 'closed'
              : s.status === 'closed'
          )
        }
        if (filterName.trim()) {
          const q = filterName.toLowerCase()
          result = result.filter(
            (s) =>
              s.name?.toLowerCase().includes(q) ||
              s.cwd.toLowerCase().includes(q)
          )
        }
        return [...result].sort((a, b) => {
          if (sortBy === 'status') return a.status.localeCompare(b.status)
          if (sortBy === 'name') return (a.name ?? a.cwd).localeCompare(b.name ?? b.cwd)
          // default: lastActive descending
          return (b.lastActiveAt ?? b.createdAt).localeCompare(
            a.lastActiveAt ?? a.createdAt
          )
        })
      },
    })
  )
)

export default useSessionStore
```

**Component usage with useShallow:**
```typescript
// Prevents re-render when unrelated state changes
const { sessions, setSessions } = useSessionStore(
  useShallow((s) => ({ sessions: s.sessions, setSessions: s.setSessions }))
)
```

### Pattern 2: Status State Machine in SessionManager

**What:** SessionRecord gains 4-state `status` and `lastActiveAt`. PTY data handler arms a debounce timer; when data stops for N ms, transitions from `working` → `idle`. PTY exit sets `closed`. Hooks override the heuristic for precision.

**When to use:** All sessions managed by SessionManager.

```typescript
// apps/api/src/session-manager.ts (extension)
export type SessionStatus = 'idle' | 'working' | 'waiting for input' | 'closed'

export interface SessionRecord {
  id: string
  pty: IPty
  cwd: string
  name: string
  status: SessionStatus
  createdAt: string
  lastActiveAt: string
  outputBuffer: string[]
  statusListeners: Set<(status: SessionStatus) => void>
}

// In create():
const IDLE_DEBOUNCE_MS = 1500  // empirically tuned; Claude's minimum prompt render is ~1s

let idleTimer: NodeJS.Timeout | null = null

ptyProcess.onData((data) => {
  record.lastActiveAt = new Date().toISOString()
  record.outputBuffer.push(data)
  if (record.outputBuffer.length > OUTPUT_BUFFER_MAX) record.outputBuffer.shift()

  if (record.status !== 'closed' && record.status !== 'waiting for input') {
    setStatus(record, 'working')
    if (idleTimer) clearTimeout(idleTimer)
    idleTimer = setTimeout(() => {
      if (record.status === 'working') setStatus(record, 'idle')
    }, IDLE_DEBOUNCE_MS)
  }
})

function setStatus(record: SessionRecord, status: SessionStatus) {
  if (record.status === status) return
  record.status = status
  record.statusListeners.forEach((fn) => fn(status))
}
```

### Pattern 3: WebSocket Status Push

**What:** When status changes, the SessionManager notifies all connected WebSocket clients via the status listener set.

```typescript
// apps/api/src/routes/sessions-ws.ts (extension)
const statusListener = (status: SessionStatus) => {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ type: 'status', status }))
  }
}
record.statusListeners.add(statusListener)

socket.on('close', () => {
  dataListener.dispose()
  record.statusListeners.delete(statusListener)
})
```

### Pattern 4: Claude Code HTTP Hooks for Precise Status Detection

**What:** Claude Code fires HTTP POST to Fastify `/hooks/*` when `UserPromptSubmit`, `Stop`, and `PermissionRequest` events occur. The hook handler maps `session_id` (Claude's internal UUID from hook payload) to our session registry using `transcript_path`.

**Critical constraint:** Claude's `session_id` in hook payloads is Claude's internal session UUID — it does NOT match our `SessionRecord.id`. The only reliable cross-reference is `cwd` (working directory). Map incoming hook events by matching `cwd` to session records.

```typescript
// apps/api/src/routes/hooks.ts (NEW)
import type { FastifyPluginAsync } from 'fastify'

export const hookRoutes: FastifyPluginAsync = async (app) => {
  // UserPromptSubmit → working
  app.post('/hooks/user-prompt', async (req, reply) => {
    const { cwd } = req.body as { cwd: string }
    const record = app.sessions.list().find((r) => r.cwd === cwd)
    if (record) app.sessions.setStatus(record.id, 'working')
    reply.send({})
  })

  // Stop → idle
  app.post('/hooks/stop', async (req, reply) => {
    const { cwd } = req.body as { cwd: string }
    const record = app.sessions.list().find((r) => r.cwd === cwd)
    if (record) app.sessions.setStatus(record.id, 'idle')
    reply.send({})
  })

  // PermissionRequest → waiting for input
  app.post('/hooks/permission', async (req, reply) => {
    const { cwd } = req.body as { cwd: string }
    const record = app.sessions.list().find((r) => r.cwd === cwd)
    if (record) app.sessions.setStatus(record.id, 'waiting for input')
    reply.send({})
  })
}
```

**User-side hook configuration** (documented in app README, not automated):

Requires user to add to `~/.claude/settings.json`:
```json
{
  "hooks": {
    "UserPromptSubmit": [{"hooks": [{"type": "http", "url": "http://localhost:3001/hooks/user-prompt"}]}],
    "Stop": [{"hooks": [{"type": "http", "url": "http://localhost:3001/hooks/stop"}]}],
    "PermissionRequest": [{"hooks": [{"type": "http", "url": "http://localhost:3001/hooks/permission"}]}]
  }
}
```

**Fallback when hooks not configured:** PTY data debounce heuristic handles `working` / `idle` detection. `waiting for input` degrades to not being distinguished from `working`.

### Pattern 5: Dashboard Polling

**What:** Dashboard page polls `GET /sessions` every 2 seconds using `setInterval` in a `useEffect`. On each response, calls `store.setSessions()` to sync the store. WebSocket `status` messages update store in real-time between polls.

```typescript
// apps/web/src/app/page.tsx (new dashboard)
'use client'
import { useEffect } from 'react'
import useSessionStore from '@/lib/store'
import { listSessions } from '@/lib/api'

export default function DashboardPage() {
  const setSessions = useSessionStore((s) => s.setSessions)

  useEffect(() => {
    // Initial load
    listSessions().then(setSessions).catch(console.error)
    // Poll every 2 seconds for new sessions / cwd changes
    const interval = setInterval(() => {
      listSessions().then(setSessions).catch(console.error)
    }, 2000)
    return () => clearInterval(interval)
  }, [setSessions])

  // render <SessionDashboard />
}
```

### Pattern 6: Soft-Delete for Closed Sessions (D-12)

**What:** `kill()` in SessionManager changes from hard-delete to soft-delete. Session stays in Map with `status = 'closed'`. History terminal can still replay `outputBuffer`. A future cleanup job (not Phase 3) could evict old closed sessions.

```typescript
// Modified kill() — remove this.sessions.delete(id) call
kill(id: string): boolean {
  const record = this.sessions.get(id)
  if (!record) return false
  try { record.pty.kill('SIGTERM') } catch { try { record.pty.kill('SIGKILL') } catch {} }
  this.setStatus(id, 'closed')
  // DO NOT delete from Map — soft-delete for history replay (D-12)
  return true
}
```

### Pattern 7: History Replay Terminal (DASH-03)

**What:** `/session/[id]` page has a "History" tab. Clicking it renders `HistoryTerminal` — a read-only xterm.js instance that writes the session's `outputBuffer` array on mount. No WebSocket connection. Terminal is read-only (no `onData` handler, no keyboard capture).

```typescript
// apps/web/src/components/HistoryTerminal.tsx
// Dynamic import, ssr: false (same pattern as TerminalPane)
// On mount: for (const chunk of outputBuffer) { terminal.write(chunk) }
// No WebSocket, no input handler
// Works for closed sessions too (buffer preserved by soft-delete)
```

### Anti-Patterns to Avoid

- **Storing filter/sort state in URL params instead of Zustand:** URL params require router sync overhead; Zustand is sufficient for a single-user personal tool.
- **Re-creating xterm instance on every render:** Terminal must be created once in `useEffect` and disposed on cleanup. Never construct Terminal outside useEffect.
- **Connecting WS to history terminal:** History replay needs no live data. A second WS connection for a closed session wastes resources and confuses the status state machine.
- **Hard-delete on kill():** D-12 requires soft-delete. Removing from Map loses the output buffer.
- **Mapping hooks by Claude's session_id to our SessionRecord.id:** These are different UUIDs. Map by `cwd` instead.
- **Running PTY operations from a React component:** All PTY state lives in the Fastify backend. Frontend only knows about sessions via REST/WS.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Session state sharing across components | Global React context + useReducer | zustand with `combine` + `useShallow` | Context causes full tree re-renders; zustand re-renders only subscribed components; `useShallow` prevents reference inequality re-renders |
| Filter/sort derived state | Memoization hooks in component | `getFilteredSorted()` action in store | Store-level derived values avoid scattered memo logic; consistent across all consumers |
| Debounced idle detection | Custom debounce implementation | `setTimeout` + `clearTimeout` (3 lines) | Standard pattern; no library needed |
| Modal/dialog UI | Custom overlay + focus trap + a11y | `pnpm dlx shadcn@latest add dialog` | Radix Dialog handles focus trap, keyboard dismiss, aria-modal; non-trivial to implement correctly |
| Icon set | SVG inline icons | `lucide-react` | Consistent with shadcn ecosystem; tree-shakeable; already common in shadcn projects |

**Key insight:** Status detection is the hardest part of this phase. Claude CLI's output format is subject to change. The Claude Code hooks API provides structured, versioned events that are more reliable than regex on raw PTY bytes. Use hooks as primary and heuristic as fallback.

---

## Common Pitfalls

### Pitfall 1: `waiting for input` State Not Clearing After Approval

**What goes wrong:** User approves a tool call → status stays `waiting for input` indefinitely.
**Why it happens:** The `PermissionRequest` hook fires when the dialog appears, but no corresponding hook fires when it resolves. PTY data resumes after approval, which triggers `working` — but only if the data debounce sees new bytes.
**How to avoid:** `PostToolUse` hook → transition `waiting for input` → `working`. Alternatively, PTY data arriving is sufficient signal: the `onData` handler transitions any non-`closed` status to `working`.
**Warning signs:** Status badge stuck on amber "waiting" after user pressed Y in terminal.

### Pitfall 2: Ring Buffer Replay Shows Stale Terminal State

**What goes wrong:** On reconnect, `terminal.clear()` followed by ring buffer replay shows the last 2000 chunks — but Claude's UI uses alternate screen buffer (full-screen TUI). The replay dumps raw bytes including cursor positioning, which may render incorrectly on a fresh terminal.
**Why it happens:** ANSI escape sequences in the buffer assume a specific terminal state that no longer exists.
**How to avoid:** This is a known limitation (D-13 accepts it). Document in UI with "Replay may appear distorted for interactive sessions." The current TerminalPane already calls `terminal.clear()` before replaying — this is correct.
**Warning signs:** Garbage characters or misaligned output on reconnect replay.

### Pitfall 3: Zustand Store Desync Between Polls and WS Updates

**What goes wrong:** Poll returns a session with `status: 'running'`; simultaneously the WS `status` message says `working`. Poll overwrites the more precise WS status.
**Why it happens:** `setSessions()` replaces the entire session list, discarding in-flight WS status updates.
**How to avoid:** `setSessions()` should merge: for each polled session, preserve `status` from store if the store's status is more specific (`working`, `waiting for input`) and the polled status agrees it's alive (`running`). Or: map the 2-state REST status (`running`/`closed`) to the 4-state store, where `running` → preserve current `idle`/`working`/`waiting` if already set.
**Warning signs:** Status badge flickering between `working` and `idle` during active sessions.

### Pitfall 4: Two Sessions With Same `cwd`

**What goes wrong:** HTTP hooks map by `cwd`. Two sessions started in the same directory produce ambiguous hook routing.
**Why it happens:** `cwd` is not unique across sessions.
**How to avoid:** When multiple sessions share `cwd`, route to the most recently active one (highest `lastActiveAt`). Document limitation. Phase 4 can add a session-level hook correlation mechanism.
**Warning signs:** Wrong session's status badge changes on hook fire.

### Pitfall 5: `kill()` Hard-Delete Still in killAll()

**What goes wrong:** `killAll()` on server shutdown hard-deletes sessions. This is fine for shutdown, but if a user's "kill session" button calls `kill()`, the session disappears from the dashboard immediately instead of showing as `closed`.
**Why it happens:** D-12 soft-delete applies to user-initiated kills, not shutdown. The current `kill()` does a hard-delete.
**How to avoid:** Change `kill()` to soft-delete (keep in Map, set status `closed`). `killAll()` can still hard-delete (it runs on SIGTERM). Keep `GET /sessions` returning closed sessions so the dashboard shows them.
**Warning signs:** Session card disappears from dashboard immediately after clicking "Kill Session".

### Pitfall 6: Status Badge Color Accessibility

**What goes wrong:** Four status colors chosen based on aesthetics fail WCAG contrast requirements in the dark theme.
**Why it happens:** Color-only distinction; no text or icon backup.
**How to avoid:** Each status badge must have the status text visible (not just color). Suggested palette (CONTEXT.md specifics section): idle = gray text, working = blue with animation pulse, waiting = amber/yellow, closed = dimmed red.
**Warning signs:** Status indistinguishable in high-contrast or monochrome display modes.

### Pitfall 7: History Terminal Height in Dashboard

**What goes wrong:** History terminal mounts in a div with unknown height, FitAddon measures zero rows, terminal renders invisible.
**Why it happens:** xterm.js requires a container with explicit pixel dimensions at mount time. Dashboard modal/panel may have no height set.
**How to avoid:** History terminal container must have an explicit height (e.g., `h-[400px]`). Use same double-RAF pattern as TerminalPane for fit after open.
**Warning signs:** Empty white area where terminal should appear; no cursor visible.

---

## Code Examples

### Zustand Store with TypeScript (Verified Pattern)

```typescript
// Source: https://zustand.docs.pmnd.rs/learn/guides/beginner-typescript
import { create } from 'zustand'
import { combine } from 'zustand/middleware'
import { useShallow } from 'zustand/react/shallow'

// combine() infers types automatically — no explicit interface needed
const useStore = create(
  combine({ count: 0, name: '' }, (set) => ({
    increment: () => set((s) => ({ count: s.count + 1 })),
    setName: (name: string) => set({ name }),
  }))
)

// useShallow prevents re-render when object reference changes but values don't
const { count, increment } = useStore(
  useShallow((s) => ({ count: s.count, increment: s.increment }))
)
```

### SessionInfo Type Extension (packages/types)

```typescript
// packages/types/src/index.ts — Phase 3 additions
export type SessionStatus = 'idle' | 'working' | 'waiting for input' | 'closed'

export interface SessionInfo {
  id: string
  name: string           // NEW (D-15/D-16); default = last cwd segment
  cwd: string
  status: SessionStatus  // EXTENDED from 'running' | 'closed'
  createdAt: string
  lastActiveAt: string   // NEW (D-17); used for default sort
}

export type ServerMessage =
  | { type: 'output'; data: string }
  | { type: 'status'; status: SessionStatus }  // NEW (D-09)

export type ClientMessage =
  | { type: 'input'; data: string }
  | { type: 'resize'; cols: number; rows: number }
```

### PTY Output Logger / Test Harness (D-08)

```typescript
// apps/api/src/routes/sessions-ws.ts — add logging branch
// Enable via env var: PTY_LOG_DIR=/tmp/pty-logs
const logDir = process.env.PTY_LOG_DIR
if (logDir) {
  const logFile = path.join(logDir, `${record.id}.log`)
  const logStream = fs.createWriteStream(logFile, { flags: 'a' })
  const dataLogger: IDisposable = record.pty.onData((data) => {
    const escaped = JSON.stringify(data)
    logStream.write(`${Date.now()} ${escaped}\n`)
  })
  socket.on('close', () => dataLogger.dispose())
}
```

### Claude CLI Status Badge Component

```typescript
// apps/web/src/components/StatusBadge.tsx
const STATUS_STYLES: Record<SessionStatus, { label: string; className: string }> = {
  idle:              { label: 'idle',    className: 'text-[#737373] border-[#3f3f3f] bg-transparent' },
  working:           { label: 'working', className: 'text-[#93c5fd] border-[#93c5fd] bg-[#93c5fd14] animate-pulse' },
  'waiting for input': { label: 'waiting', className: 'text-[#fbbf24] border-[#fbbf24] bg-[#fbbf2414]' },
  closed:            { label: 'closed',  className: 'text-[#737373] border-[#3f3f3f] bg-transparent opacity-50' },
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| PTY regex for status detection | Claude Code HTTP hooks (`UserPromptSubmit`, `Stop`, `PermissionRequest`) | HTTP hooks added in Claude Code v2.1+ (2025) | Structured, versioned events vs. fragile string matching |
| `xterm` (unscoped) | `@xterm/xterm` + `@xterm/addon-*` | xterm v5.4.0 (2023) | All Phase 2 code already uses scoped packages |
| Redux/Context for state | zustand 5 with `combine` + `useShallow` | Zustand 5 release (2024) | Simpler API, no providers, selector-level re-render granularity |
| Polling everything | WS push + targeted polls | Ongoing 2024-2025 | WS handles status in real-time; polls handle session list sync |

**Deprecated/outdated:**
- `SessionRecord.status: 'running' | 'closed'` — Phase 3 replaces with `SessionStatus` (4 states)
- Hard-delete in `kill()` — Phase 3 changes to soft-delete

---

## Open Questions

1. **PTY Regex Patterns for Fallback Status Detection**
   - What we know: Claude Code's prompt shows a `>` character when ready for input; PTY output stops when idle. Exact ANSI sequences not documented.
   - What's unclear: Does Claude CLI use alternate screen buffer (which resets terminal state on exit)? Does the idle prompt have a consistent ANSI prefix?
   - Recommendation: D-08 test harness is the right approach. The first Wave of Phase 3 must include the logging task before any status state machine code is written.

2. **`cwd`-Based Hook Routing Uniqueness**
   - What we know: HTTP hooks provide `cwd` field. Our sessions are keyed by UUID, not cwd.
   - What's unclear: How common will it be to have two sessions with the same `cwd`?
   - Recommendation: Map by `cwd` + resolve ties by `lastActiveAt` (most recent wins). Accept as limitation.

3. **`waiting for input` Re-Entry After Tool Approval**
   - What we know: `PermissionRequest` fires when dialog appears; no hook fires on approval.
   - What's unclear: Does `PreToolUse` fire after every permission approval? Does `PostToolUse` fire immediately after?
   - Recommendation: Treat any PTY data after `waiting for input` as signal to transition to `working`. The PTY `onData` handler should always override to `working` when data arrives.

---

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | vitest ^4.1.1 |
| Config file (API) | `apps/api/vitest.config.ts` (exists) |
| Config file (Web) | `apps/web/vitest.config.ts` (exists, jsdom env, setupFiles: ./src/__tests__/setup.ts) |
| Quick run (API) | `pnpm --filter @workspace/api test` |
| Quick run (Web) | `pnpm --filter @workspace/web test` |
| Full suite | `pnpm turbo test` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| SESS-03 | Session created with optional name; default = last cwd segment | unit | `pnpm --filter @workspace/api test -- --reporter=verbose session-manager` | ❌ Wave 0 |
| SESS-03 | POST /sessions with `name` field returns session with that name | integration | `pnpm --filter @workspace/api test -- sessions.test` | Extend existing |
| TERM-04 | Ring buffer 2000 chunks; flush on new WS connect | unit | `pnpm --filter @workspace/api test -- session-manager` | Extend existing |
| STAT-01 | Status transitions: PTY data → working; timeout → idle; exit → closed | unit | `pnpm --filter @workspace/api test -- session-manager` | ❌ Wave 0 |
| STAT-01 | HTTP hooks update status and push via WS | integration | `pnpm --filter @workspace/api test -- hooks` | ❌ Wave 0 |
| DASH-01 | GET /sessions returns sessions with name, status, lastActiveAt | integration | `pnpm --filter @workspace/api test -- sessions.test` | Extend existing |
| DASH-02 | Soft-delete: kill() keeps session in Map with status=closed | unit | `pnpm --filter @workspace/api test -- session-manager` | ❌ Wave 0 |
| DASH-03 | Closed session outputBuffer retained after kill() | unit | `pnpm --filter @workspace/api test -- session-manager` | ❌ Wave 0 |
| DASH-04 | Zustand getFilteredSorted() filters by status and name | unit | `pnpm --filter @workspace/web test -- store` | ❌ Wave 0 |

### Sampling Rate

- **Per task commit:** `pnpm --filter @workspace/api test` (API tests only, ~2s)
- **Per wave merge:** `pnpm turbo test` (all apps)
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps

- [ ] `apps/api/src/__tests__/session-manager-phase3.test.ts` — covers STAT-01 (4-state status), SESS-03 (name default), DASH-02 (soft-delete), DASH-03 (buffer retention)
- [ ] `apps/api/src/__tests__/hooks.test.ts` — covers STAT-01 hook-driven status updates
- [ ] `apps/web/src/__tests__/store.test.ts` — covers DASH-04 filter/sort logic

*(Existing `session-manager.test.ts`, `sessions.test.ts`, `sessions-ws.test.ts` already cover TERM-04 ring buffer and buffer flush patterns — extend rather than replace.)*

---

## Sources

### Primary (HIGH confidence)
- `https://code.claude.com/docs/en/statusline` — Statusline JSON schema; confirms no working/idle state exposed; status detection requires hooks
- `https://code.claude.com/docs/en/hooks` — HTTP hooks (`UserPromptSubmit`, `Stop`, `PermissionRequest`); JSON input schema; `cwd` field confirmed; session_id ≠ our id
- `https://zustand.docs.pmnd.rs/learn/guides/beginner-typescript` — `combine` middleware TypeScript pattern; `useShallow` usage
- `npm view zustand version` → 5.0.12 (verified 2026-03-25)
- `npm view @testing-library/react version` → 16.3.2 (verified 2026-03-25)
- Existing source files in `apps/api/src/` and `apps/web/src/` — confirmed current codebase state

### Secondary (MEDIUM confidence)
- `https://github.com/anthropics/claude-code/issues/12048` — Confirms PTY pattern matching for `waiting for input` is unreliable; `idle_prompt` notification fires after every response
- `https://github.com/martinambrus/claude_timings_wrapper` — Confirms hook-driven state machine approach (`UserPromptSubmit`, `Stop`) is the correct architecture; PTY heuristic inadequate alone
- `https://tkdodo.eu/blog/working-with-zustand` — Selectors defined outside components; `useShallow` for object equality

### Tertiary (LOW confidence)
- Multiple WebSearch results on polling patterns, debounce — standard patterns, no verification needed

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — packages verified with `npm view`; Claude Code hooks documented on official site
- Architecture patterns: HIGH for Zustand + WS push; MEDIUM for hook-driven status (requires user config in `~/.claude/settings.json`)
- Status detection fallback (PTY heuristic): MEDIUM — empirical validation required (D-08 test harness)
- Pitfalls: HIGH — most derived from existing codebase analysis and confirmed issues

**Research date:** 2026-03-25
**Valid until:** 2026-04-25 (Claude Code hooks API is actively developed; recheck if Claude CLI version changes significantly)
