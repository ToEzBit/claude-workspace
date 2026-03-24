# Phase 2: Terminal Pane - Research

**Researched:** 2026-03-24
**Domain:** xterm.js 6.x browser terminal, Next.js 16 App Router, shadcn/ui v4 dark theme, WebSocket reconnection, responsive PTY layout
**Confidence:** HIGH

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Session Access**
- D-01: Home page `/` shows a minimal creation form — user enters a working directory path, clicks Create, and is redirected to the terminal page. No curl required.
- D-02: URL structure: `/` for the creation form, `/session/[id]` for the terminal view. URL changes after session creation so the page is bookmarkable.
- D-03: Phase 2 is single-session only. No multi-session switching. Phase 3 handles that.
- D-04: If the user navigates to `/session/[id]` and the session does not exist (killed or server restarted), show a clear "Session not found" error message with a button to return to `/`.

**Terminal Layout**
- D-05: Terminal page has a minimal header bar at the top showing: working directory (cwd), status badge, Kill Session button, and session ID (for debugging).
- D-06: Terminal pane height is responsive by breakpoint:
  - Desktop (>1024px): `600px` fixed
  - Tablet (≤1024px): `500px` fixed
  - Mobile (≤768px): `calc(100dvh - 48px - 44px)` — subtracts header (48px) and virtual keyboard bar (44px); uses `dvh` to handle iOS URL bar correctly
- D-07: Dark theme throughout — dark background appropriate for a terminal-style interface.

**Responsive Design & Virtual Keyboard**
- D-08: Virtual keyboard bar — fixed at the bottom of the screen on tablet (≤1024px) and mobile (≤768px). Always visible when on the terminal page; not shown on desktop (>1024px).
- D-09: Virtual keyboard bar contains 7 buttons: ↑ ↓ ← → Enter Tab Ctrl+C. Each button sends the appropriate character/sequence via the WebSocket input channel. Ctrl+C sends `\x03`.
- D-10: Virtual keyboard bar height: 44px. Background matches the header bar (`#262626`), 1px top border (`#3f3f3f`). Buttons use the same base button style as the rest of the UI.

**Reconnection UX**
- D-11: On WebSocket disconnect, auto-reconnect up to 3 attempts. After 3 failed attempts, show a manual "Reconnect" button.
- D-12: While auto-reconnecting, show a small banner at the top of the terminal area: "Reconnecting... (1/3)", "(2/3)", "(3/3)". Banner disappears on success.
- D-13: On successful reconnect, re-request output from the backend ring buffer and replay it into xterm.js to restore any output missed during disconnect.

**Design System**
- D-14: Initialize shadcn/ui in `apps/web/` with a dark preset. Claude chooses the specific preset; override two CSS variables: `--primary: oklch(88.58% 0.147 187.3)` (teal accent), `--destructive: #ef4444` (red, for Kill Session). All other tokens at shadcn defaults.
- D-15: Install Phase 2 shadcn components only: `Input`, `Button`, `Badge`. Do not pre-install Phase 3 components.
- D-16: UI-SPEC color values (hex) remain the source of truth for xterm.js theme options (background, foreground, cursor) and any surfaces not covered by shadcn variables. shadcn components use CSS variables; non-component surfaces use hex values from UI-SPEC.

**API & Environment**
- D-17: Two separate env vars for backend URLs:
  - `NEXT_PUBLIC_API_URL` — REST base URL, default `http://localhost:3001`
  - `NEXT_PUBLIC_WS_URL` — WebSocket base URL, default `ws://localhost:3001`
  - Plain `ws://` is correct for local use; no TLS needed for a single-machine personal tool.
- D-18: Create `apps/web/.env.local.example` in the repo with both variables commented and documented. Executor creates the file; do not commit actual `.env.local`.

### Claude's Discretion
- Retry delay between reconnect attempts (exponential backoff recommended: 1s, 2s, 4s)
- xterm.js addon selection (FitAddon required; WebLinksAddon and WebGL renderer at Claude's discretion)
- Exact form validation on the cwd input field
- State management approach (Zustand vs local React state — single session, so local state is fine)
- shadcn preset selection (dark-based; must be compatible with `--primary` and `--destructive` overrides above)
- Virtual keyboard button sizing and spacing within the 44px bar

### Deferred Ideas (OUT OF SCOPE)
- Multiple sessions / switching between sessions — Phase 3 (DASH-02)
- Scrollback replay on page reload — Phase 3 (TERM-04); Phase 2 only replays on WS reconnect within the same page load
- Session name/label — Phase 3 (SESS-03)
- Status detection (idle/working/waiting) — Phase 3 (STAT-01); Phase 2 status badge shows "running" / "closed" only
- wss:// (secure WebSocket) support — not needed for single-machine use; revisit if remote access is added
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| TERM-01 | User sees real-time PTY output from claude streamed into the browser via xterm.js | xterm.js 6.0.0 Terminal API; JSON-framed `output` messages from Phase 1 WS protocol; manual `ws.onmessage` → `terminal.write()` bridge |
| TERM-02 | User can type keyboard input in the terminal pane and have it sent to the claude process | `terminal.onData()` → `ws.send(JSON.stringify({ type: 'input', data }))` pattern; virtual keyboard bar for mobile sends explicit VT100 sequences |
| TERM-03 | User can resize the terminal pane and have cols/rows forwarded to the PTY process | `@xterm/addon-fit` + ResizeObserver → `terminal.onResize()` → `ws.send(JSON.stringify({ type: 'resize', cols, rows }))` pattern |
</phase_requirements>

---

## Summary

Phase 2 is a frontend milestone that wires a browser xterm.js terminal to the Phase 1 Fastify WebSocket backend. The core work is: (1) scaffold two Next.js App Router pages, (2) initialize shadcn/ui with dark theme, (3) implement xterm.js with FitAddon and ResizeObserver for TERM-03, (4) write JSON-framed WebSocket logic for output streaming (TERM-01) and keyboard input (TERM-02), and (5) handle reconnection with exponential backoff and ring buffer replay.

The stack is specified in CLAUDE.md and locked in CONTEXT.md. The primary research concern for this phase is xterm.js version alignment: **the current npm latest is `@xterm/xterm@6.0.0`** (not 5.5.0 as documented in CLAUDE.md — that document was written before v6 released). All addons have also advanced to match: `@xterm/addon-fit@0.11.0`, `@xterm/addon-attach@0.12.0`, `@xterm/addon-webgl@0.19.0`. The v6 breaking changes relevant to this phase are minimal — the Canvas renderer addon was removed (use WebGL or DOM renderer instead), `windowsMode` and `fastScrollModifier` options were removed, and the overview ruler option was restructured. None of these affect our use case. xterm.js 6.0.0 is the recommended version to install.

A secondary concern is shadcn/ui CLI v4 (March 2026): preset initialization via `pnpm dlx shadcn@latest init` is the current CLI flow. The dark base preset ("zinc" or similar) is chosen interactively, then the D-14 OKLCH overrides are applied to `globals.css` post-init. Tailwind CSS v4 is in play — no `tailwind.config.js` needed; CSS variables are defined directly in `globals.css` using the `@theme` directive.

**Primary recommendation:** Use `@xterm/xterm@6.0.0` with `@xterm/addon-fit@0.11.0`. Do NOT use `@xterm/addon-attach` — it sends raw binary frames and is incompatible with the JSON-framed protocol established in Phase 1. Attach xterm to the WS manually: parse JSON in `ws.onmessage`, call `terminal.write(msg.data)` for `output` type messages, and send `{ type: 'input', data }` from `terminal.onData`.

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| @xterm/xterm | 6.0.0 | Browser terminal emulator | Current npm latest; official scoped package; powers VS Code; ships TypeScript types; ANSI/VT100 fidelity |
| @xterm/addon-fit | 0.11.0 | Resize terminal to container | Current npm latest; fires `terminal.onResize` with correct cols/rows after fitting; required for TERM-03 |
| next | ^16.2.1 | Frontend framework | Already installed; App Router + React 19; Turbopack default |
| @workspace/types | workspace:^ | Shared `SessionInfo`, `ServerMessage`, `ClientMessage` | Already in repo; compile-time safety across WS boundary |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @xterm/addon-webgl | 0.19.0 | GPU-accelerated rendering | Use for heavy PTY output performance; falls back to DOM renderer automatically if WebGL2 unavailable |
| @xterm/addon-web-links | 0.12.0 | Clickable URLs in terminal | Minimal cost; improves UX for file paths and npm install URLs in claude output |
| next-themes | ^0.4.x | Class-based dark mode for shadcn | Required by shadcn dark mode setup; wraps layout with ThemeProvider using `.dark` class |
| shadcn/ui (CLI) | v4 (CLI 4.1.0) | Component library — Input, Button, Badge | D-14: dark preset initialization; D-15: three components only in Phase 2 |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Manual JSON WS parsing | `@xterm/addon-attach` | addon-attach sends raw binary PTY bytes — incompatible with Phase 1's JSON-framed protocol (`{ type: 'output', data }`). Manual parsing is required. |
| Local React state | zustand | Phase 2 is single-session; local state in the page component is sufficient. Zustand adds unnecessary complexity here. Phase 3 should adopt zustand when session list is needed. |
| ResizeObserver | `window.addEventListener('resize')` | ResizeObserver fires on container size changes (e.g., flex layout shifts), not just viewport resize. More accurate for terminal fitting. |
| @xterm/addon-webgl | Default DOM renderer | WebGL renderer is faster for dense ANSI output from claude; DOM renderer is fine for low-frequency text but may lag with rapid output |

**Installation (new packages for apps/web — not yet installed):**
```bash
cd apps/web
pnpm add @xterm/xterm@6.0.0 @xterm/addon-fit@0.11.0 @xterm/addon-webgl@0.19.0 @xterm/addon-web-links@0.12.0
pnpm add next-themes
```

**shadcn init (run once in apps/web):**
```bash
# Interactive init — select dark base (zinc recommended)
pnpm dlx shadcn@latest init
# Then add only the three Phase 2 components:
pnpm dlx shadcn@latest add input button badge
```

**Version verification (confirmed 2026-03-24 via `npm view`):**
- `@xterm/xterm`: 6.0.0
- `@xterm/addon-fit`: 0.11.0
- `@xterm/addon-attach`: 0.12.0 (not used — documented for reference)
- `@xterm/addon-webgl`: 0.19.0
- `@xterm/addon-web-links`: 0.12.0
- `shadcn` CLI: 4.1.0

---

## Architecture Patterns

### Recommended Project Structure
```
apps/web/src/
├── app/
│   ├── layout.tsx               # RootLayout — wraps with ThemeProvider (dark class)
│   ├── globals.css              # shadcn CSS variables + D-14 dark overrides
│   ├── page.tsx                 # / route — replaces stub with CreateSessionForm
│   └── session/
│       └── [id]/
│           └── page.tsx         # /session/[id] route — terminal view page
├── components/
│   ├── CreateSessionForm.tsx    # Home form — cwd input + Create button
│   ├── SessionHeader.tsx        # Header bar — cwd, status badge, kill, session ID
│   ├── TerminalPane.tsx         # xterm.js owner — dynamically imported ssr:false
│   └── VirtualKeyboard.tsx      # Bottom bar on tablet/mobile (D-08, D-09)
```

### Pattern 1: Dynamic Import with SSR Disabled (xterm.js)
**What:** xterm.js accesses `window` and `document` at module load time. Next.js App Router runs server components by default. Dynamic import with `ssr: false` defers the import to the browser only.
**When to use:** Always — for `TerminalPane.tsx` and any file that imports from `@xterm/xterm`.
**Example:**
```typescript
// apps/web/src/app/session/[id]/page.tsx
// Source: CLAUDE.md + vercel/next.js discussion #22409
import dynamic from 'next/dynamic'

const TerminalPane = dynamic(
  () => import('@/components/TerminalPane'),
  {
    ssr: false,
    loading: () => <div style={{ color: '#737373' }}>Loading terminal…</div>,
  }
)
```

### Pattern 2: xterm.js Initialization in useEffect
**What:** `Terminal` instance must be created inside `useEffect` — the DOM container ref must exist and the browser must be available. The `'use client'` directive is required on `TerminalPane.tsx`.
**When to use:** Always — inside `TerminalPane.tsx`.
**Example:**
```typescript
// Source: CLAUDE.md + xtermjs.org official docs
'use client'
import { useEffect, useRef } from 'react'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'  // REQUIRED

export default function TerminalPane({ sessionId }: { sessionId: string }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const terminalRef = useRef<Terminal | null>(null)
  const fitAddonRef = useRef<FitAddon | null>(null)

  useEffect(() => {
    if (!containerRef.current) return
    const terminal = new Terminal({
      theme: {
        background: '#1a1a1a',
        foreground: '#d4d4d4',
        cursor: '#d4d4d4',
        cursorAccent: '#1a1a1a',
      },
      fontFamily: '"Cascadia Code", "Fira Code", "Consolas", monospace',
      fontSize: 14,
      lineHeight: 1.0,
      cursorBlink: true,
      scrollback: 5000,
    })
    const fitAddon = new FitAddon()
    terminal.loadAddon(fitAddon)
    terminal.open(containerRef.current)
    requestAnimationFrame(() => fitAddon.fit())
    terminalRef.current = terminal
    fitAddonRef.current = fitAddon
    return () => { terminal.dispose() }
  }, [])

  return <div ref={containerRef} style={{ width: '100%', height: '600px' }} />
}
```

### Pattern 3: ResizeObserver for Terminal Fitting (TERM-03)
**What:** ResizeObserver fires when the container div changes dimensions. Wrap `fitAddon.fit()` in `requestAnimationFrame` to let layout settle first. Forward new cols/rows to backend via WS.
**When to use:** Always in TerminalPane — more accurate than `window.addEventListener('resize')`.
**Example:**
```typescript
// Source: github.com/xtermjs/xterm.js/tree/master/addons/addon-fit
useEffect(() => {
  const container = containerRef.current
  const fitAddon = fitAddonRef.current
  const terminal = terminalRef.current
  if (!container || !fitAddon || !terminal) return

  const observer = new ResizeObserver(() => {
    requestAnimationFrame(() => fitAddon.fit())
  })
  observer.observe(container)

  // onResize fires after fit() with calculated cols/rows
  const disposeResize = terminal.onResize(({ cols, rows }) => {
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'resize', cols, rows }))
    }
  })

  return () => {
    observer.disconnect()
    disposeResize.dispose()
  }
}, [ws])
```

### Pattern 4: JSON-Framed WebSocket Protocol (TERM-01, TERM-02)
**What:** Phase 1 backend sends `{ type: 'output', data: string }` messages. Do NOT use `@xterm/addon-attach` — it cannot decode this JSON protocol. Parse JSON manually in `ws.onmessage`.
**When to use:** Always — this is the Phase 1 protocol contract from `packages/types/src/index.ts`.
**Example:**
```typescript
// Source: Phase 1 sessions-ws.ts + packages/types/src/index.ts
import type { ServerMessage, ClientMessage } from '@workspace/types'

const wsUrl = `${process.env.NEXT_PUBLIC_WS_URL}/sessions/${sessionId}/ws`
const ws = new WebSocket(wsUrl)

ws.onmessage = (event: MessageEvent<string>) => {
  try {
    const msg = JSON.parse(event.data) as ServerMessage
    if (msg.type === 'output') {
      terminalRef.current?.write(msg.data)
    }
  } catch {
    // ignore malformed
  }
}

// keyboard input -> PTY (TERM-02)
terminal.onData((data: string) => {
  if (ws.readyState === WebSocket.OPEN) {
    const msg: ClientMessage = { type: 'input', data }
    ws.send(JSON.stringify(msg))
  }
})
```

### Pattern 5: Exponential Backoff Reconnection (D-11, D-12, D-13)
**What:** On WS `onclose` (code != 1008), retry up to 3 times with delays 1s / 2s / 4s. Show banner. After 3 failures, show manual reconnect button. On success, clear terminal and let the backend ring buffer replay automatically.
**When to use:** Always in TerminalPane for non-fatal disconnects.
**Example:**
```typescript
// Source: CONTEXT.md D-11, D-12, D-13 + exponential backoff standard pattern
const RETRY_DELAYS = [1000, 2000, 4000]
const sessionKilledRef = useRef(false)

function connect(attempt: number = 0) {
  const ws = new WebSocket(`${WS_URL}/sessions/${sessionId}/ws`)

  ws.onopen = () => {
    setConnectionState('connected')
    // Backend automatically flushes ring buffer on every new WS connect (Phase 1 behavior)
    // terminal.clear() was called before this connect — no duplicate output
  }

  ws.onclose = (event: CloseEvent) => {
    if (event.code === 1008) {
      setConnectionState('not-found')
      return  // session gone — never reconnect
    }
    if (sessionKilledRef.current) {
      return  // intentional kill — bypass reconnect logic
    }
    if (attempt < 3) {
      setConnectionState('reconnecting')
      setReconnectAttempt(attempt + 1)
      setTimeout(() => {
        terminalRef.current?.clear()  // prevent ring buffer duplication
        connect(attempt + 1)
      }, RETRY_DELAYS[attempt])
    } else {
      setConnectionState('reconnect-failed')
    }
  }
}
```

**Key insight on ring buffer replay (D-13):** The Phase 1 backend flushes `record.outputBuffer` automatically on every new WS connection (see `apps/api/src/routes/sessions-ws.ts` lines 19-25). No special "replay request" message is needed from the client — simply opening a new connection triggers the replay. Call `terminal.clear()` before the new connection to prevent duplicate output.

### Pattern 6: shadcn/ui Dark Mode Setup
**What:** shadcn/ui v4 with Tailwind CSS v4 uses CSS variables in `globals.css`. Dark mode applies via a `.dark` class on `<html>`. Use `next-themes` ThemeProvider with `defaultTheme="dark"` — no toggle needed for this tool.
**When to use:** Once, in `apps/web/src/app/layout.tsx`.
**Example:**
```typescript
// Source: ui.shadcn.com/docs/dark-mode/next
'use client'  // ThemeProvider must be a client component

// apps/web/src/components/ThemeProviderWrapper.tsx
import { ThemeProvider } from 'next-themes'
export function ThemeProviderWrapper({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" disableTransitionOnChange>
      {children}
    </ThemeProvider>
  )
}

// apps/web/src/app/layout.tsx (server component — wraps with client ThemeProvider)
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProviderWrapper>{children}</ThemeProviderWrapper>
      </body>
    </html>
  )
}
```

**CSS variable overrides for D-14 in `globals.css`:**
```css
/* After shadcn init — append to the .dark block: */
.dark {
  --primary: oklch(88.58% 0.147 187.3);    /* teal — D-14 */
  --primary-foreground: oklch(20% 0 0);     /* dark text on teal */
  --destructive: oklch(62.8% 0.258 29.23);  /* approx #ef4444 */
}
```

### Pattern 7: Virtual Keyboard VT100 Sequences (D-09)
**What:** The 7 virtual keyboard buttons each send a well-known VT100/ANSI escape sequence to the PTY via the WS input channel.
**When to use:** In `VirtualKeyboard.tsx` — rendered on tablet/mobile only via CSS media query.
**Byte sequences:**
```typescript
// Source: Standard VT100/ANSI escape codes (RFC)
const VKEYS = [
  { label: '↑',      data: '\x1b[A' },
  { label: '↓',      data: '\x1b[B' },
  { label: '←',      data: '\x1b[D' },
  { label: '→',      data: '\x1b[C' },
  { label: 'Enter',  data: '\r' },
  { label: 'Tab',    data: '\t' },
  { label: 'Ctrl+C', data: '\x03' },
]
```

### Anti-Patterns to Avoid
- **Using `@xterm/addon-attach` with JSON-framed protocol:** addon-attach passes raw WS frames directly to the terminal. Phase 1's WS sends JSON (`{ type: 'output', data: "..." }`), which renders verbatim with curly braces in the terminal. Always parse manually.
- **Killing PTY on WS disconnect:** Already solved in Phase 1. `sessions-ws.ts` `onclose` only disposes the `onData` listener, never kills the PTY. The frontend reconnect flow is designed around PTY persistence.
- **Creating `Terminal` instance outside `useEffect`:** xterm.js accesses `document` at construction time. Server-side, `document` is undefined and the module will crash.
- **Using `window.addEventListener('resize')` instead of ResizeObserver:** Viewport events don't fire for container-level size changes. ResizeObserver observes the container directly.
- **Calling `fitAddon.fit()` synchronously immediately after `terminal.open()`:** The container may not have settled its final dimensions in the same frame. Wrap in `requestAnimationFrame`.
- **Not calling `terminal.clear()` before reconnect:** Ring buffer is replayed on every new WS connect. Without clearing, all previous output appears twice after reconnect.
- **Using `@xterm/addon-canvas`:** This addon was removed in xterm.js v6. Use `@xterm/addon-webgl` or the default DOM renderer.
- **Not adding `suppressHydrationWarning` to `<html>`:** next-themes sets the `.dark` class client-side; without this attribute, React logs a hydration mismatch warning.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Terminal ANSI rendering | Custom ANSI parser | `@xterm/xterm` | VT100/VT220 has 200+ escape sequences; xterm.js has 15 years of edge case handling including mouse events, 256 colors, Unicode |
| Terminal resize calculation | Manual cols/rows from px | `@xterm/addon-fit` | Font metrics, line height, device pixel ratio, and scrollbar width all affect cols/rows — extremely error-prone to calculate manually |
| WebSocket binary framing for PTY | Custom protocol | JSON-framed messages (Phase 1) | Protocol is established and working; backend already validates `type`, `data`, `cols`, `rows` |
| Dark mode class toggling | Manual `document.documentElement.classList` | `next-themes` | Handles flash-of-unstyled-content, SSR hydration mismatch, system preference detection |
| VT100 key sequences | Reverse-engineering key codes | Constants from VT100 spec (Pattern 7) | Arrow keys, Ctrl+C, and Tab are standardized — use well-known values |

**Key insight:** The browser xterm.js terminal is not a `<textarea>` or `<input>`. It is a full VT100/VT220 terminal emulator. Any attempt to intercept or transform key events outside of xterm's `onData` callback will break multi-byte sequences like arrow keys, backspace, and Ctrl+C.

---

## Common Pitfalls

### Pitfall 1: addon-attach Incompatible with JSON Protocol
**What goes wrong:** Developer installs `@xterm/addon-attach`, attaches it to the WebSocket, and sees JSON text rendered verbatim: `{"type":"output","data":"..."}`.
**Why it happens:** addon-attach passes raw WS frames to the terminal directly. Phase 1's WS sends JSON-framed messages, not raw PTY bytes.
**How to avoid:** Do not use addon-attach. Write a `ws.onmessage` handler that parses JSON and calls `terminal.write(msg.data)` for `output` messages only.
**Warning signs:** Terminal renders `{"type":` and `"output"` text immediately on connect.

### Pitfall 2: xterm.js Canvas Renderer Removed in v6
**What goes wrong:** Developer finds old docs referencing `@xterm/addon-canvas` and tries to install it. The package version compatible with v6 does not exist on npm.
**Why it happens:** xterm.js 6.0.0 removed the Canvas renderer addon entirely.
**How to avoid:** Use `@xterm/addon-webgl` (GPU-accelerated, auto-fallback to DOM) or simply the default DOM renderer.
**Warning signs:** `npm install @xterm/addon-canvas@latest` installs a v5-era version incompatible with xterm 6.

### Pitfall 3: Double Ring Buffer Replay on Reconnect
**What goes wrong:** Terminal shows all previous output twice after reconnect.
**Why it happens:** Phase 1 backend flushes the ring buffer on every new WS connection. If `terminal.clear()` is not called before reconnect, the existing output plus the ring buffer replay produce duplicates.
**How to avoid:** Call `terminal.clear()` just before opening the new WebSocket connection in the reconnect flow.
**Warning signs:** Doubled output in the terminal immediately after reconnection success.

### Pitfall 4: iOS Safari `dvh` and Virtual Keyboard Layout
**What goes wrong:** Terminal height collapses or is obscured when the iOS software keyboard appears.
**Why it happens:** `100vh` is the full viewport including browser chrome — it does not shrink when the keyboard appears. `100dvh` (dynamic viewport height) adjusts dynamically.
**How to avoid:** D-06 specifies `calc(100dvh - 48px - 44px)` for mobile. `dvh` has full support in Safari 15.4+. Do not use `vh` for the mobile breakpoint.
**Warning signs:** Terminal content disappears behind the iOS keyboard; user must scroll to see terminal.

### Pitfall 5: ResizeObserver Loop Warning in Chrome
**What goes wrong:** Chrome DevTools console shows "ResizeObserver loop completed with undelivered notifications." Benign but noisy.
**Why it happens:** `fitAddon.fit()` changes DOM layout (recalculates rows/cols), which triggers another observation cycle.
**How to avoid:** Wrap `fitAddon.fit()` calls in `requestAnimationFrame`. This defers the call to after the current paint, breaking the loop.
**Warning signs:** Console warnings during window resize; not a crash but indicates incorrect implementation.

### Pitfall 6: iOS Input Zoom on cwd Field
**What goes wrong:** iOS Safari zooms in on the cwd input when the user taps it, making the creation form hard to use.
**Why it happens:** iOS zooms on any `<input>` with `font-size < 16px`.
**How to avoid:** Set `font-size: 16px` on the cwd input. shadcn's `Input` component default may be smaller — override with explicit style or className.
**Warning signs:** Page zooms when tapping the cwd input on an iPhone.

### Pitfall 7: next-themes Hydration Mismatch
**What goes wrong:** React hydration error: "Prop `className` did not match. Server: `''` Client: `'dark'`".
**Why it happens:** The server renders `<html>` without the `.dark` class; next-themes adds it on the client during hydration.
**How to avoid:** Add `suppressHydrationWarning` to the `<html>` tag in `layout.tsx`. This is the documented fix in the official next-themes README.
**Warning signs:** Hydration error in browser console; brief flash of unstyled/light content on first load.

### Pitfall 8: Missing xterm.css Import
**What goes wrong:** Terminal renders with zero height, broken scrollbar, or characters that overlap each other.
**Why it happens:** `@xterm/xterm/css/xterm.css` contains critical layout styles for the terminal container. Without it, the terminal DOM structure has no baseline sizing.
**How to avoid:** Import `@xterm/xterm/css/xterm.css` in either `globals.css` (`@import "@xterm/xterm/css/xterm.css"`) or at the top of `TerminalPane.tsx`.
**Warning signs:** Terminal container appears empty or has zero height despite `terminal.open()` being called successfully.

---

## Code Examples

Verified patterns from official sources:

### xterm.js Terminal Constructor (v6 options)
```typescript
// Source: xtermjs.org + Phase 2 UI-SPEC terminal options
import { Terminal } from '@xterm/xterm'
import '@xterm/xterm/css/xterm.css'  // MUST import

const terminal = new Terminal({
  theme: {
    background: '#1a1a1a',
    foreground: '#d4d4d4',
    cursor: '#d4d4d4',
    cursorAccent: '#1a1a1a',
  },
  fontFamily: '"Cascadia Code", "Fira Code", "Consolas", monospace',
  fontSize: 14,
  lineHeight: 1.0,
  cursorBlink: true,
  scrollback: 5000,
})
```

### FitAddon with ResizeObserver
```typescript
// Source: github.com/xtermjs/xterm.js/tree/master/addons/addon-fit
import { FitAddon } from '@xterm/addon-fit'

const fitAddon = new FitAddon()
terminal.loadAddon(fitAddon)
terminal.open(containerElement)
requestAnimationFrame(() => fitAddon.fit())  // first fit after open

const observer = new ResizeObserver(() => {
  requestAnimationFrame(() => fitAddon.fit())
})
observer.observe(containerElement)

terminal.onResize(({ cols, rows }) => {
  ws.send(JSON.stringify({ type: 'resize', cols, rows }))
})

// Cleanup:
// observer.disconnect()
// terminal.dispose()
```

### WebGL Renderer Addon
```typescript
// Source: github.com/xtermjs/xterm.js/tree/master/addons/addon-webgl
// Load after terminal.open() — requires the canvas to exist in the DOM
import { WebglAddon } from '@xterm/addon-webgl'

const webgl = new WebglAddon()
webgl.onContextLoss(() => {
  webgl.dispose()  // falls back to DOM renderer automatically
})
terminal.loadAddon(webgl)
```

### shadcn CSS Variable Overrides (globals.css)
```css
/* Source: ui.shadcn.com/docs/theming — after shadcn init */
/* Append to the .dark block generated by shadcn init: */
.dark {
  --primary: oklch(88.58% 0.147 187.3);    /* teal — D-14 */
  --primary-foreground: oklch(20% 0 0);
  --destructive: oklch(62.8% 0.258 29.23);  /* approx #ef4444 — D-14 */
}
```

### Session Not Found Detection (WS close code 1008)
```typescript
// Source: apps/api/src/routes/sessions-ws.ts line 12
// Backend closes with code 1008 when session not found or closed
ws.onclose = (event: CloseEvent) => {
  if (event.code === 1008) {
    setPageState('not-found')
    return  // do not reconnect
  }
  // ... reconnect logic for all other close codes
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `xterm` (unscoped npm) | `@xterm/xterm` | v5.4.0 (2023) | Unscoped package no longer receives updates |
| `xterm-addon-*` | `@xterm/addon-*` | v5.4.0 (2023) | All addons moved to scoped namespace |
| `@xterm/addon-canvas` | `@xterm/addon-webgl` or DOM renderer | v6.0.0 (2025) | Canvas renderer removed in v6 |
| `@xterm/xterm@5.5.0` (CLAUDE.md) | `@xterm/xterm@6.0.0` (current) | 2025 | v6 is current stable; v5 no longer the latest |
| `tailwind.config.js` + HSL tokens | CSS-native `@theme` directive + OKLCH | shadcn v4 / Tailwind v4 (2025-2026) | No JS config file needed; CSS variables defined in globals.css |
| `shadcn@latest init` (interactive) | `shadcn@latest init --preset <code>` | CLI v4 (March 2026) | Preset codes for reproducible init; interactive path still works |

**Deprecated/outdated:**
- `@xterm/addon-canvas`: Removed in v6. Use `@xterm/addon-webgl` or the default DOM renderer.
- `@xterm/xterm@5.x`: Still functional but not current. Install `@xterm/xterm@6.0.0`.
- CLAUDE.md version references (5.5.0, addon-fit ^0.10, addon-attach ^0.11): Accurate when written; npm latest has advanced. Use versions documented in this RESEARCH.md.

---

## Open Questions

1. **shadcn dark preset selection**
   - What we know: D-14 requires a dark preset with `--primary` teal and `--destructive` red overrides. shadcn CLI v4 supports both interactive init and `--preset <code>` from ui.shadcn.com/create.
   - What's unclear: The exact preset code. The "zinc" dark base is the most neutral choice and compatible with OKLCH overrides — recommend it.
   - Recommendation: Run `pnpm dlx shadcn@latest init` interactively in `apps/web/`, select "zinc" dark base, then apply D-14 overrides to `globals.css` manually. Interactive init is simpler and produces a correct `components.json`.

2. **xterm.js CSS import and Turbopack**
   - What we know: `@xterm/xterm/css/xterm.css` must be imported. In Next.js 16 with Turbopack, CSS imports in dynamically-imported components may have timing edge cases.
   - What's unclear: Whether `import '@xterm/xterm/css/xterm.css'` inside `TerminalPane.tsx` (a dynamic import) works reliably with Turbopack, or must be in `globals.css`.
   - Recommendation: Add it to `globals.css` as a belt-and-suspenders approach: `@import "@xterm/xterm/css/xterm.css";`. LOW confidence on Turbopack specifics — verify at implementation time.

3. **WS close code after Kill Session**
   - What we know: Phase 1 sends close code `1008` for "session not found or closed". Kill Session calls `DELETE /sessions/:id`, which calls `pty.kill()` — the backend's WS connection likely closes with 1008 or 1000.
   - What's unclear: Exact close code the backend sends when the PTY dies after kill. The `sessionKilledRef` flag approach in D-11 safeguards against this regardless of close code.
   - Recommendation: The `sessionKilledRef` flag is the correct safeguard. Set it to `true` before `DELETE` fetch. Check `sessionKilledRef.current` first in `ws.onclose` before checking `event.code === 1008`. This handles intentional kill regardless of close code.

---

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | vitest (established in Phase 1) |
| Config file | `apps/web/vitest.config.ts` (may need creation — check Phase 1 output) |
| Quick run command | `pnpm --filter @workspace/web test --run` |
| Full suite command | `pnpm --filter @workspace/web test` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| TERM-01 | PTY output received via WS renders in terminal | unit (mock WS + mock Terminal) | `pnpm --filter @workspace/web test --run tests/TerminalPane.test.tsx` | ❌ Wave 0 |
| TERM-02 | Keyboard input sends `{ type: 'input', data }` via WS | unit (mock Terminal.onData + mock WS) | `pnpm --filter @workspace/web test --run tests/TerminalPane.test.tsx` | ❌ Wave 0 |
| TERM-03 | Container resize triggers `{ type: 'resize', cols, rows }` via WS | unit (mock ResizeObserver + mock FitAddon + mock WS) | `pnpm --filter @workspace/web test --run tests/TerminalPane.test.tsx` | ❌ Wave 0 |
| D-04 | WS close code 1008 triggers "not-found" state | unit (mock WS close event) | `pnpm --filter @workspace/web test --run tests/TerminalPane.test.tsx` | ❌ Wave 0 |
| D-11 | 3 auto-reconnect attempts with correct delays | unit (mock WS + fake timers) | `pnpm --filter @workspace/web test --run tests/TerminalPane.test.tsx` | ❌ Wave 0 |
| D-01 | CreateSessionForm submits cwd and redirects | unit (mock fetch + mock router) | `pnpm --filter @workspace/web test --run tests/CreateSessionForm.test.tsx` | ❌ Wave 0 |

**Note on xterm.js mocking:** xterm.js requires `window` and `document`. In vitest with jsdom environment, mock the Terminal class:
```typescript
vi.mock('@xterm/xterm', () => ({
  Terminal: vi.fn().mockImplementation(() => ({
    open: vi.fn(),
    write: vi.fn(),
    clear: vi.fn(),
    dispose: vi.fn(),
    onData: vi.fn().mockReturnValue({ dispose: vi.fn() }),
    onResize: vi.fn().mockReturnValue({ dispose: vi.fn() }),
    loadAddon: vi.fn(),
  })),
}))
vi.mock('@xterm/addon-fit', () => ({
  FitAddon: vi.fn().mockImplementation(() => ({
    fit: vi.fn(),
    dispose: vi.fn(),
  })),
}))
```

### Sampling Rate
- **Per task commit:** `pnpm --filter @workspace/web test --run`
- **Per wave merge:** `pnpm --filter @workspace/web test --run && pnpm --filter @workspace/api test --run`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `apps/web/tests/TerminalPane.test.tsx` — covers TERM-01, TERM-02, TERM-03, D-04, D-11
- [ ] `apps/web/tests/CreateSessionForm.test.tsx` — covers D-01, form validation, API error handling
- [ ] `apps/web/vitest.config.ts` — needs jsdom environment for DOM APIs; confirm if Phase 1 already created this
- [ ] `apps/web/tests/setup.ts` — shared test setup (jsdom, global mocks for ResizeObserver and WebSocket)

---

## Sources

### Primary (HIGH confidence)
- `npm view @xterm/xterm version` — 6.0.0 verified (2026-03-24)
- `npm view @xterm/addon-fit version` — 0.11.0 verified (2026-03-24)
- `npm view @xterm/addon-webgl version` — 0.19.0 verified (2026-03-24)
- `npm view @xterm/addon-web-links version` — 0.12.0 verified (2026-03-24)
- `npm view shadcn version` — CLI 4.1.0 verified (2026-03-24)
- `github.com/xtermjs/xterm.js/releases/tag/6.0.0` — v6 breaking changes: Canvas renderer removed, `windowsMode`/`fastScrollModifier` removed, overview ruler restructured
- `apps/api/src/routes/sessions-ws.ts` — Phase 1 WS protocol; ring buffer flush on connect (lines 19-25); close code 1008 for session not found (line 12)
- `packages/types/src/index.ts` — `ServerMessage`, `ClientMessage`, `SessionInfo` canonical types
- `CLAUDE.md` — canonical stack spec, SSR/dynamic import pattern, xterm constructor options, version compatibility matrix
- `ui.shadcn.com/docs/theming` — CSS variable naming, `.dark` class, OKLCH format (verified 2026-03-24)
- `ui.shadcn.com/docs/changelog/2026-03-cli-v4` — CLI v4 preset support (verified 2026-03-24)

### Secondary (MEDIUM confidence)
- `ui.shadcn.com/docs/dark-mode/next` — next-themes ThemeProvider setup, `attribute="class"`, `suppressHydrationWarning`
- `github.com/xtermjs/xterm.js/tree/master/addons/addon-fit` — ResizeObserver usage with `requestAnimationFrame` wrapper
- WebSearch (multiple sources): ResizeObserver loop warning is benign, fixed by `requestAnimationFrame` wrapping

### Tertiary (LOW confidence)
- xterm.js CSS import placement in Turbopack context — no official source; open question flagged above

---

## Metadata

**Confidence breakdown:**
- Standard stack (xterm.js 6.0.0 + addons): HIGH — verified from npm registry 2026-03-24
- Architecture patterns: HIGH — derived from Phase 1 contracts, CLAUDE.md, official xterm.js docs
- shadcn/ui init and CSS variables: MEDIUM — CLI v4 init process documented; exact preset code is implementation-time decision
- Pitfalls: HIGH — most derived from Phase 1 codebase, official v6 breaking change notes, and verified common issues
- Test setup: MEDIUM — vitest is Phase 1 standard; web app vitest config may need creation

**Research date:** 2026-03-24
**Valid until:** 2026-04-24 (30 days — xterm.js and shadcn move fast; recheck addon versions before install)
