# Phase 2: Terminal Pane - Research

**Researched:** 2026-03-24
**Domain:** xterm.js v6 + Next.js App Router + WebSocket reconnection + React SSR constraints
**Confidence:** HIGH

## Summary

Phase 2 wires the already-working Fastify backend (Phase 1) to a browser UI. The work is entirely frontend: a session creation form at `/`, a terminal view at `/session/[id]`, and the xterm.js integration that binds to the existing `ws://localhost:3001/sessions/:id/ws` WebSocket endpoint.

The stack is locked by CLAUDE.md. The critical constraint is xterm.js's hard requirement for browser globals — `Terminal` must be instantiated inside `useEffect` inside a dynamically-imported (`ssr: false`) client component. The FitAddon drives both visual fit and the resize message sent upstream to the PTY. The ring buffer is already implemented server-side; the client simply replays the flushed `output` frames on (re)connect.

The most failure-prone area is the xterm lifecycle: open() must be called after the container div is mounted and has non-zero dimensions, Terminal must be disposed on unmount, and the WebSocket close handler must not kill the PTY. All of these are established patterns already reflected in CLAUDE.md and the Phase 1 implementation.

**Primary recommendation:** Build the terminal component as a single `'use client'` component with a `useEffect` that owns the full xterm + WebSocket lifecycle (create → open → attach listeners → teardown on unmount). Keep WebSocket state in local React state (`useRef` + `useState`) — no Zustand needed for single-session Phase 2.

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

- **D-01:** Home page `/` shows a minimal creation form — user enters a working directory path, clicks Create, and is redirected to the terminal page. No curl required.
- **D-02:** URL structure: `/` for the creation form, `/session/[id]` for the terminal view. URL changes after session creation so the page is bookmarkable.
- **D-03:** Phase 2 is single-session only. No multi-session switching. Phase 3 handles that.
- **D-04:** If the user navigates to `/session/[id]` and the session does not exist (killed or server restarted), show a clear "Session not found" error message with a button to return to `/`.
- **D-05:** Terminal page has a minimal header bar at the top showing: working directory (cwd), status badge, Kill Session button, and session ID (for debugging).
- **D-06:** Terminal pane has a fixed height of 600px. Content scrolls within the terminal if it exceeds the height.
- **D-07:** Dark theme throughout — dark background appropriate for a terminal-style interface.
- **D-08:** On WebSocket disconnect, auto-reconnect up to 3 attempts. After 3 failed attempts, show a manual "Reconnect" button.
- **D-09:** While auto-reconnecting, show a small banner at the top of the terminal area: "Reconnecting... (1/3)", "(2/3)", "(3/3)". Banner disappears on success.
- **D-10:** On successful reconnect, re-request output from the backend ring buffer and replay it into xterm.js to restore any output missed during disconnect.

### Claude's Discretion

- Retry delay between reconnect attempts (exponential backoff recommended: 1s, 2s, 4s)
- xterm.js addon selection (FitAddon required; WebLinksAddon and WebGL renderer at Claude's discretion)
- Exact form validation on the cwd input field
- State management approach (Zustand vs local React state — single session, so local state is fine)

### Deferred Ideas (OUT OF SCOPE)

- Multiple sessions / switching between sessions — Phase 3 (DASH-02)
- Scrollback replay on page reload — Phase 3 (TERM-04); Phase 2 only replays on WS reconnect within the same page load
- Session name/label — Phase 3 (SESS-03)
- Status detection (idle/working/waiting) — Phase 3 (STAT-01); Phase 2 status badge shows "running" / "closed" only
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| TERM-01 | User sees real-time PTY output from claude streamed into the browser via xterm.js | xterm.js `Terminal.write(data)` in WS `onmessage`; server sends `{ type: 'output', data }` JSON frames; ring buffer flush on connect covers missed output |
| TERM-02 | User can type keyboard input in the terminal pane and have it sent to the claude process | xterm.js `terminal.onData(input => ws.send(JSON.stringify({ type: 'input', data: input })))` pattern; backend WS route already handles `input` messages |
| TERM-03 | User can resize the terminal pane and have cols/rows forwarded to the PTY process | FitAddon `fitAddon.fit()` triggers `terminal.onResize`; handler sends `{ type: 'resize', cols, rows }` to backend; ResizeObserver on container calls `fitAddon.fit()` |
</phase_requirements>

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| @xterm/xterm | 6.0.0 (stable) | Browser terminal emulator | Latest stable; v5.5.0 also acceptable per CLAUDE.md. v6 beta (6.1.0-beta.195) is not production-ready |
| @xterm/addon-fit | 0.11.0 (stable) | Resize terminal to container dimensions | Required; drives `onResize` events forwarded to PTY |
| next | ^16.2.1 | Frontend framework | Already installed; `dynamic()` with `ssr: false` is the correct xterm entry point |
| react | ^19 | UI | Already installed |
| @workspace/types | workspace:^ | Shared `SessionInfo`, `ServerMessage`, `ClientMessage` types | Already installed; zero build step |

### Supporting (recommended at Claude's discretion)
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @xterm/addon-web-links | 0.12.0 (stable) | Clickable URLs in terminal output | Low cost; improves UX for file paths and URLs claude outputs |
| @xterm/addon-webgl | 0.19.0 (stable) | GPU-accelerated rendering | Recommended for heavy ANSI output; auto-falls-back to DOM renderer |
| next-themes | ^0.4.6 | Dark mode class management | Simplest way to apply `class="dark"` for shadcn/ui; minimal setup |

### Not needed for Phase 2
| Library | Reason to Skip |
|---------|----------------|
| @xterm/addon-attach | AttachAddon assumes binary/text WS frames; this project uses JSON-framed messages (`{ type, data }`). Manual `onmessage` handling is simpler and matches the existing protocol |
| zustand | Single session, single page — local `useRef` + `useState` is sufficient per CONTEXT.md |

**Installation (new deps only):**
```bash
cd apps/web
pnpm add @xterm/xterm @xterm/addon-fit @xterm/addon-web-links @xterm/addon-webgl
# next-themes only if using shadcn dark mode
pnpm add next-themes
```

**Version verification (confirmed 2026-03-24):**
```
@xterm/xterm:         latest = 6.0.0   (beta = 6.1.0-beta.195 — do not use)
@xterm/addon-fit:     latest = 0.11.0  (beta = 0.12.0-beta.195 — do not use)
@xterm/addon-web-links: latest = 0.12.0
@xterm/addon-webgl:   latest = 0.19.0
next-themes:          latest = 0.4.6
```

---

## Architecture Patterns

### Recommended Project Structure
```
apps/web/src/
├── app/
│   ├── page.tsx                    # Session creation form (replace stub)
│   ├── session/
│   │   └── [id]/
│   │       └── page.tsx            # Terminal view page (new)
│   └── layout.tsx                  # Add dark class / ThemeProvider here
├── components/
│   ├── CreateSessionForm.tsx       # 'use client' — cwd input + create button
│   ├── TerminalPane.tsx            # 'use client' — xterm.js lifecycle owner
│   └── SessionHeader.tsx          # 'use client' — cwd, status badge, kill button
└── lib/
    └── api.ts                      # fetch wrappers for POST/GET/DELETE /sessions
```

### Pattern 1: xterm.js SSR-Safe Dynamic Import

xterm.js accesses `window` and `document` at module load time. It CANNOT be imported at the top of a Next.js Server Component or any module evaluated during SSR.

**What:** Dynamic import with `ssr: false` wraps the component that owns the Terminal instance.
**When to use:** Always — every component that imports from `@xterm/xterm`.

```typescript
// apps/web/src/app/session/[id]/page.tsx
import dynamic from 'next/dynamic'

const TerminalPane = dynamic(
  () => import('@/components/TerminalPane'),
  { ssr: false, loading: () => <div>Loading terminal…</div> }
)

export default function SessionPage({ params }: { params: { id: string } }) {
  return <TerminalPane sessionId={params.id} />
}
```

### Pattern 2: xterm.js Lifecycle in useEffect

The Terminal instance must be created, opened, and disposed inside a single `useEffect`. Creating it at the module level or during render causes SSR failures and stale-ref bugs.

```typescript
// apps/web/src/components/TerminalPane.tsx
'use client'

import { useEffect, useRef } from 'react'

export default function TerminalPane({ sessionId }: { sessionId: string }) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // Dynamically import inside useEffect to avoid any SSR evaluation
    let terminal: import('@xterm/xterm').Terminal
    let fitAddon: import('@xterm/addon-fit').FitAddon
    let disposed = false

    async function init() {
      const { Terminal } = await import('@xterm/xterm')
      const { FitAddon } = await import('@xterm/addon-fit')

      terminal = new Terminal({
        theme: { background: '#1a1a1a' },
        fontFamily: 'monospace',
        fontSize: 14,
        cursorBlink: true,
      })
      fitAddon = new FitAddon()
      terminal.loadAddon(fitAddon)

      if (!containerRef.current || disposed) return
      terminal.open(containerRef.current)
      fitAddon.fit()

      // … WebSocket setup, resize observer, etc.
    }

    init()

    return () => {
      disposed = true
      terminal?.dispose()
    }
  }, [sessionId])

  return <div ref={containerRef} style={{ height: '600px' }} />
}
```

### Pattern 3: Resize Flow — FitAddon → onResize → WebSocket

The FitAddon computes cols/rows from the container's pixel dimensions. When `.fit()` is called, it fires `terminal.onResize`. That event is where the resize message is sent to the backend.

```typescript
// Source: xterm.js official docs + CLAUDE.md pattern
terminal.onResize(({ cols, rows }) => {
  ws.send(JSON.stringify({ type: 'resize', cols, rows }))
})

// ResizeObserver drives fitAddon — container size changes call fit()
const observer = new ResizeObserver(() => {
  // Defer to next animation frame so DOM dimensions are stable
  requestAnimationFrame(() => fitAddon.fit())
})
observer.observe(containerRef.current!)

// Cleanup:
observer.disconnect()
```

**Critical:** Send the initial resize message right after `fitAddon.fit()` on connect, before any input. The PTY starts at 80x24; the browser terminal may differ.

### Pattern 4: WebSocket + Ring Buffer Reconnection

The backend flushes `outputBuffer` on every new WS connection (Phase 1 implementation). Reconnecting clients automatically get a replay by simply opening a new WebSocket. No special "replay" message is needed — just reconnect.

```typescript
function connectWebSocket(sessionId: string, terminal: Terminal) {
  const ws = new WebSocket(`ws://localhost:3001/sessions/${sessionId}/ws`)

  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data)
    if (msg.type === 'output') {
      terminal.write(msg.data)
    }
  }

  ws.onopen = () => {
    // Send current terminal size immediately after connect
    fitAddon.fit() // triggers onResize → sends resize message
  }

  return ws
}
```

### Pattern 5: Auto-Reconnect with Exponential Backoff

```typescript
// Exponential backoff: 1s, 2s, 4s
const RECONNECT_DELAYS = [1000, 2000, 4000]

let attemptCount = 0

function scheduleReconnect() {
  if (attemptCount >= RECONNECT_DELAYS.length) {
    setReconnectState('failed')
    return
  }
  const delay = RECONNECT_DELAYS[attemptCount]
  attemptCount++
  setReconnectState({ attempt: attemptCount, max: 3 })
  setTimeout(() => connectWebSocket(sessionId, terminal), delay)
}

ws.onclose = (event) => {
  // Code 1008 = session not found (set by backend on unknown session)
  if (event.code === 1008) {
    setSessionNotFound(true)
    return
  }
  scheduleReconnect()
}
```

### Pattern 6: Session Creation Form → Redirect

```typescript
// apps/web/src/components/CreateSessionForm.tsx
'use client'
import { useRouter } from 'next/navigation'

export default function CreateSessionForm() {
  const router = useRouter()

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const cwd = new FormData(e.currentTarget).get('cwd') as string
    const res = await fetch('http://localhost:3001/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cwd }),
    })
    const session = await res.json()
    router.push(`/session/${session.id}`)
  }

  return (
    <form onSubmit={handleSubmit}>
      <input name="cwd" placeholder="/path/to/project" required />
      <button type="submit">Create Session</button>
    </form>
  )
}
```

### Pattern 7: Session Not Found (D-04)

The backend closes the WebSocket with code `1008` when the session does not exist or is closed (`socket.close(1008, 'Session not found or closed')` — already in Phase 1 code). The frontend detects this close code and renders the error state.

```typescript
ws.onclose = (event) => {
  if (event.code === 1008) {
    setSessionState('not-found')
    return
  }
  // … reconnect logic
}
```

### Anti-Patterns to Avoid

- **Instantiating Terminal outside useEffect:** Causes `window is not defined` errors during SSR or hydration. Always create inside `useEffect`.
- **Killing the PTY when WebSocket disconnects:** The backend already handles this correctly (only disposes the data listener, not the PTY). Don't add any "close session on WS disconnect" logic on the frontend.
- **Calling `fitAddon.fit()` before `terminal.open(containerRef.current)`:** FitAddon silently does nothing if the terminal is not yet attached to the DOM.
- **Using `@xterm/addon-attach`:** AttachAddon expects raw binary/text frames. This project uses JSON-framed messages — using AttachAddon would break the protocol.
- **Importing `@xterm/xterm` at the top of any file loaded during SSR:** Even inside a `'use client'` component, top-level module imports may be evaluated on the server. Use dynamic imports inside `useEffect`.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Terminal rendering + ANSI/VT parsing | Custom canvas renderer | `@xterm/xterm` Terminal | VT100/VT220/xterm-256color is thousands of sequences; color, cursor, scrollback — all solved |
| Terminal resize to container | Custom cols/rows math | `@xterm/addon-fit` FitAddon | Cell size varies by font; pixel-to-cell calculation requires measuring a hidden character span |
| Clickable URLs in output | Regex + click handler | `@xterm/addon-web-links` | Edge cases: multi-line URLs, ANSI color codes wrapping URLs, relative vs absolute paths |
| GPU-accelerated rendering | Canvas/WebGL manual renderer | `@xterm/addon-webgl` | WebGL context management, fallback logic, shader compilation — already solved |
| Dark theme setup | CSS variables from scratch | `next-themes` + shadcn/ui dark class | `suppressHydrationWarning` + ThemeProvider pattern is one-time 5-line setup |

**Key insight:** xterm.js addons solve problems that look trivial but contain dozens of browser compatibility edge cases. The 3-line addon load is always preferable to custom implementations.

---

## Common Pitfalls

### Pitfall 1: Terminal Opens Before Container Has Dimensions
**What goes wrong:** `fitAddon.fit()` is called immediately after `terminal.open()` but the container div reports 0x0 dimensions because CSS layout hasn't completed.
**Why it happens:** React's render cycle and CSS layout are asynchronous relative to `useEffect` execution; a fixed-height div that hasn't been painted yet may report 0.
**How to avoid:** Wrap `fitAddon.fit()` in `requestAnimationFrame(() => fitAddon.fit())` for the initial fit. The ResizeObserver pattern handles subsequent fits correctly.
**Warning signs:** Terminal renders as a single narrow column; cols=2 or rows=1 in the resize message.

### Pitfall 2: StrictMode Double-Mount Disposes Terminal
**What goes wrong:** React 18+ StrictMode mounts, unmounts, and remounts components in development. If the Terminal is created in `useEffect`, it gets disposed and recreated — but a still-open WebSocket from the first mount may fire `onmessage` into the disposed terminal.
**Why it happens:** `useEffect` cleanup runs between mount cycles in StrictMode.
**How to avoid:** Guard writes with a `disposed` flag. Check `ws.readyState === WebSocket.OPEN` before sending. Close the WebSocket in the `useEffect` cleanup before disposing the terminal.
**Warning signs:** "Cannot write to disposed terminal" errors in console; blank terminal on first load in dev mode.

### Pitfall 3: xterm.js CSS Not Imported
**What goes wrong:** Terminal renders but text is invisible or incorrectly positioned — xterm.js requires its base CSS to display correctly.
**Why it happens:** `@xterm/xterm` ships a CSS file that must be imported separately; it is not auto-injected.
**How to avoid:** Import in the component or in `layout.tsx`:
```typescript
import '@xterm/xterm/css/xterm.css'
```
This import in a `'use client'` component or in `layout.tsx` works with Next.js 16's CSS handling.
**Warning signs:** Characters render on top of each other; cursor is in wrong position; scrollbar missing.

### Pitfall 4: WebSocket Reconnect Sends Duplicate Output
**What goes wrong:** On reconnect, the ring buffer is replayed. But if the previous session's `terminal.write()` calls are still in xterm's buffer, output appears twice.
**Why it happens:** The terminal is not cleared before replay; xterm.js accumulates writes.
**How to avoid:** Call `terminal.clear()` before the ring buffer replay, OR create a fresh `Terminal` instance on reconnect (simpler and avoids accumulated state). Phase 2 decision D-10 is "replay on reconnect" — a fresh terminal instance is the cleanest approach.
**Warning signs:** All output appears doubled after reconnect.

### Pitfall 5: `params` in Next.js 16 App Router is a Promise
**What goes wrong:** `params.id` throws "Cannot read properties of a Promise" in Next.js 16 dynamic routes.
**Why it happens:** Next.js 15+ made `params` asynchronous in Server Components; `params` is now `Promise<{ id: string }>`.
**How to avoid:** Use `React.use(params)` in Server Components, or pass `sessionId` as a prop from a Server Component wrapper to the client component.
```typescript
// page.tsx (Server Component)
export default async function SessionPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <TerminalPane sessionId={id} />
}
```
**Warning signs:** Runtime error about Promise where string expected; TypeScript error on `params.id`.

### Pitfall 6: CORS / Mixed Protocol on WebSocket
**What goes wrong:** `new WebSocket('ws://localhost:3001/...')` blocked by browser.
**Why it happens:** Next.js dev server runs on `localhost:3000`; Fastify on `localhost:3001`. WebSocket connections to a different port may be blocked if CORS headers or websocket upgrade headers are misconfigured.
**How to avoid:** In development, this typically works because WebSocket upgrade requests don't trigger CORS preflight. If issues arise, add `@fastify/cors` to the API with `origin: 'http://localhost:3000'`. Keep `ws://` for localhost dev (not `wss://`).
**Warning signs:** WebSocket connection fails immediately with `net::ERR_FAILED` in browser console.

---

## Code Examples

Verified patterns from official sources and existing codebase:

### Full xterm.js + WebSocket Component Skeleton
```typescript
// Source: CLAUDE.md patterns + xterm.js official docs + Phase 1 protocol
'use client'
import { useEffect, useRef, useState } from 'react'
import type { Terminal } from '@xterm/xterm'
import type { FitAddon } from '@xterm/addon-fit'

type ReconnectState = 'connected' | 'reconnecting' | 'failed'

export default function TerminalPane({ sessionId }: { sessionId: string }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [reconnectState, setReconnectState] = useState<ReconnectState>('connected')
  const [reconnectAttempt, setReconnectAttempt] = useState(0)

  useEffect(() => {
    let terminal: Terminal
    let fitAddon: FitAddon
    let ws: WebSocket | null = null
    let disposed = false
    let attemptCount = 0
    const DELAYS = [1000, 2000, 4000]

    function sendResize(term: Terminal, addon: FitAddon, socket: WebSocket) {
      addon.fit()
      // onResize fires after fit() — it sends the resize message
    }

    function connect(term: Terminal, addon: FitAddon) {
      ws = new WebSocket(`ws://localhost:3001/sessions/${sessionId}/ws`)

      ws.onopen = () => {
        attemptCount = 0
        setReconnectState('connected')
        // Initial size sync
        requestAnimationFrame(() => addon.fit())
      }

      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data)
        if (msg.type === 'output') term.write(msg.data)
      }

      ws.onclose = (event) => {
        if (disposed) return
        if (event.code === 1008) {
          // Session not found — don't reconnect
          setReconnectState('failed')
          return
        }
        if (attemptCount < DELAYS.length) {
          const delay = DELAYS[attemptCount]
          attemptCount++
          setReconnectAttempt(attemptCount)
          setReconnectState('reconnecting')
          setTimeout(() => {
            if (!disposed) {
              term.clear() // Clear before replay to avoid duplicates
              connect(term, addon)
            }
          }, delay)
        } else {
          setReconnectState('failed')
        }
      }
    }

    async function init() {
      const { Terminal } = await import('@xterm/xterm')
      const { FitAddon } = await import('@xterm/addon-fit')
      await import('@xterm/xterm/css/xterm.css')

      if (!containerRef.current || disposed) return

      terminal = new Terminal({
        theme: { background: '#1a1a1a', foreground: '#d4d4d4' },
        fontFamily: '"Cascadia Code", "Fira Code", monospace',
        fontSize: 14,
        cursorBlink: true,
        scrollback: 5000,
      })
      fitAddon = new FitAddon()
      terminal.loadAddon(fitAddon)
      terminal.open(containerRef.current)
      requestAnimationFrame(() => fitAddon.fit())

      // Send resize events upstream
      terminal.onResize(({ cols, rows }) => {
        if (ws?.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'resize', cols, rows }))
        }
      })

      // Send keyboard input upstream
      terminal.onData((input) => {
        if (ws?.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'input', data: input }))
        }
      })

      // ResizeObserver drives layout changes
      const observer = new ResizeObserver(() => {
        requestAnimationFrame(() => fitAddon.fit())
      })
      observer.observe(containerRef.current)

      connect(terminal, fitAddon)

      return () => observer.disconnect()
    }

    const cleanup = init()

    return () => {
      disposed = true
      ws?.close()
      terminal?.dispose()
      cleanup.then(fn => fn?.())
    }
  }, [sessionId])

  return (
    <div style={{ position: 'relative' }}>
      {reconnectState === 'reconnecting' && (
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 }}>
          Reconnecting... ({reconnectAttempt}/3)
        </div>
      )}
      <div ref={containerRef} style={{ height: '600px' }} />
    </div>
  )
}
```

### POST /sessions + Router Push
```typescript
// Source: Next.js App Router docs + Phase 1 API contract (D-08, D-09)
'use client'
import { useRouter } from 'next/navigation'

async function createSession(cwd: string): Promise<string> {
  const res = await fetch('http://localhost:3001/sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cwd }),
  })
  if (!res.ok) throw new Error('Failed to create session')
  const data = await res.json()
  return data.id
}
```

### GET Session Info (for header bar)
```typescript
// Source: Phase 1 API contract (D-10) + packages/types SessionInfo
import type { SessionInfo } from '@workspace/types'

async function getSession(id: string): Promise<SessionInfo | null> {
  const res = await fetch(`http://localhost:3001/sessions/${id}`)
  if (res.status === 404) return null
  return res.json()
}
```

### Kill Session Button
```typescript
// Source: Phase 1 API contract (DELETE /sessions/:id)
async function killSession(id: string): Promise<void> {
  await fetch(`http://localhost:3001/sessions/${id}`, { method: 'DELETE' })
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `xterm` (unscoped npm) | `@xterm/xterm` | v5.4.0, 2023 | Unscoped package no longer receives updates; all addons moved to `@xterm/*` |
| Canvas addon for rendering | WebGL addon or DOM renderer | v6.0.0, 2024 | Canvas addon removed in v6; WebGL addon is the GPU-accelerated path |
| Binary WebSocket frames with AttachAddon | JSON-framed messages with manual `onmessage` | Ongoing | This project's protocol is JSON-framed (Phase 1 D-05), making AttachAddon incompatible |
| `windowsMode`, `fastScrollModifier` options | Removed | v6.0.0 | Don't pass these to Terminal constructor |

**Deprecated/outdated:**
- `xterm-addon-fit`, `xterm-addon-attach` (unscoped): Replaced by `@xterm/addon-fit`, `@xterm/addon-attach`. Do not use unscoped versions.
- `@xterm/xterm` v5.x: Still supported, but v6.0.0 is now `latest`. CLAUDE.md says `^5.5.0` — either version works. Use v6.0.0 for new installs.
- `@xterm/addon-fit` beta (0.12.0-beta.195): Only matches xterm v6.1.0 beta. Do not mix beta addons with stable terminal.

---

## Open Questions

1. **Hardcoded `localhost:3001` base URL**
   - What we know: All Phase 1 and Phase 2 patterns use `http://localhost:3001` and `ws://localhost:3001` directly.
   - What's unclear: In Phase 3+, will this be configurable? Should it be in an env var now?
   - Recommendation: Use `process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'` from day one. Zero cost now, avoids hardcoded rewrites later.

2. **xterm.js CSS import compatibility with Turbopack**
   - What we know: Next.js 16 uses Turbopack by default in dev. CSS imports from `node_modules` should work, but xterm.js CSS has not been explicitly verified with Turbopack.
   - What's unclear: Whether `import '@xterm/xterm/css/xterm.css'` inside a dynamic-imported client component works cleanly with Turbopack's CSS pipeline.
   - Recommendation: Test this in Wave 0 / first task. Fallback: import in `layout.tsx` or `globals.css` with `@import`.

3. **params type in Next.js 16 dynamic routes**
   - What we know: Next.js 15 made `params` a `Promise` in Server Components; Next.js 16 continues this.
   - What's unclear: The exact TypeScript type the planner should use (`Promise<{ id: string }>` vs `{ id: string }` with the old pattern).
   - Recommendation: Use `async function` + `await params` pattern in the Server Component wrapper (see Pitfall 5). This is the canonical Next.js 15+ approach.

---

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | vitest (existing in `apps/api/vitest.config.ts`) |
| Config file | `apps/api/vitest.config.ts` (backend only — no frontend test config yet) |
| Quick run command | `pnpm --filter @workspace/api vitest run` |
| Full suite command | `pnpm --filter @workspace/api vitest run` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| TERM-01 | PTY output received by WS client, `output` message written to terminal | Integration (backend WS) | `pnpm --filter @workspace/api vitest run sessions-ws` | ✅ `apps/api/src/__tests__/sessions-ws.test.ts` |
| TERM-02 | `input` message from client forwarded to PTY | Integration (backend WS) | `pnpm --filter @workspace/api vitest run sessions-ws` | ✅ same file |
| TERM-03 | `resize` message from client calls `pty.resize(cols, rows)` | Integration (backend WS) | `pnpm --filter @workspace/api vitest run sessions-ws` | ✅ same file |
| TERM-01 | xterm.js renders output correctly in browser | Manual smoke test | Open `/session/[id]`, verify ANSI colors and text | N/A |
| TERM-02 | Keyboard input reaches claude process | Manual smoke test | Type in terminal, verify claude responds | N/A |
| TERM-03 | Resize browser window, terminal reflows without garble | Manual smoke test | Resize window, verify no garbled output | N/A |

### Sampling Rate
- **Per task commit:** `pnpm --filter @workspace/api vitest run`
- **Per wave merge:** `pnpm --filter @workspace/api vitest run`
- **Phase gate:** Backend tests green + manual browser smoke test before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `apps/web` has no vitest config yet — frontend unit tests are not in scope for Phase 2 (xterm.js is hard to unit test in jsdom); manual smoke tests are the gate
- [ ] Verify `@xterm/xterm/css/xterm.css` imports successfully with Turbopack (quick smoke test in Wave 1, Task 1)

*(Backend test infrastructure covers all automated TERM-0x test cases via existing `sessions-ws.test.ts`)*

---

## Sources

### Primary (HIGH confidence)
- `CLAUDE.md` in project root — authoritative stack spec, exact versions, xterm.js SSR patterns, compatibility matrix
- `apps/api/src/routes/sessions-ws.ts` — confirmed ring buffer flush on connect, WS close code 1008 for not-found, JSON message protocol
- `apps/api/src/session-manager.ts` — confirmed `outputBuffer: string[]`, 500-entry ring buffer, `onData` listener pattern
- `packages/types/src/index.ts` — confirmed `ServerMessage`, `ClientMessage`, `SessionInfo` types
- `npm view @xterm/xterm dist-tags` (run 2026-03-24) — confirmed stable=6.0.0, beta=6.1.0-beta.195
- `npm view @xterm/addon-fit dist-tags` (run 2026-03-24) — confirmed stable=0.11.0
- GitHub xtermjs/xterm.js releases — v6.0.0 breaking changes: canvas addon removed, `windowsMode`/`fastScrollModifier` removed, WebGL is now the GPU path

### Secondary (MEDIUM confidence)
- WebSearch: FitAddon + ResizeObserver + requestAnimationFrame pattern — multiple consistent sources confirm this is the correct approach for container-size-driven terminal resizing
- WebSearch: xterm.js `useEffect` + `dispose()` cleanup pattern — consistent across official GitHub issues and React integration libraries
- WebSearch: Next.js 15+ `params` is `Promise` — confirmed in multiple Next.js 15 migration guides; applies to Next.js 16

### Tertiary (LOW confidence)
- WebSearch: Turbopack CSS import from `node_modules` compatibility — not explicitly verified; marked as Open Question 2

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — versions confirmed with npm registry 2026-03-24
- Architecture: HIGH — patterns derived from existing Phase 1 code + official xterm.js docs + CLAUDE.md
- Pitfalls: HIGH for xterm lifecycle (well-documented in official issues); MEDIUM for Turbopack CSS (unverified)
- Reconnect logic: HIGH — based on existing WS close code 1008 in production code + standard JS WebSocket patterns

**Research date:** 2026-03-24
**Valid until:** 2026-04-24 (stable stack; xterm.js beta cadence is high but stable channel is slow-moving)
