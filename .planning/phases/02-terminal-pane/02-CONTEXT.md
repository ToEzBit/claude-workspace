# Phase 2: Terminal Pane - Context

**Gathered:** 2026-03-24
**Updated:** 2026-03-24
**Status:** Ready for planning

<domain>
## Phase Boundary

A browser page that opens a WebSocket to a specific session, renders PTY output in xterm.js with full ANSI fidelity, accepts keyboard input, and syncs terminal size on resize. Responsive across desktop, tablet, and mobile (iPhone/iPad). No dashboard yet — single session only.

</domain>

<decisions>
## Implementation Decisions

### Session Access
- **D-01:** Home page `/` shows a minimal creation form — user enters a working directory path, clicks Create, and is redirected to the terminal page. No curl required.
- **D-02:** URL structure: `/` for the creation form, `/session/[id]` for the terminal view. URL changes after session creation so the page is bookmarkable.
- **D-03:** Phase 2 is single-session only. No multi-session switching. Phase 3 handles that.
- **D-04:** If the user navigates to `/session/[id]` and the session does not exist (killed or server restarted), show a clear "Session not found" error message with a button to return to `/`.

### Terminal Layout
- **D-05:** Terminal page has a minimal header bar at the top showing: working directory (cwd), status badge, Kill Session button, and session ID (for debugging).
- **D-06:** Terminal pane height is responsive by breakpoint:
  - Desktop (>1024px): `600px` fixed
  - Tablet (≤1024px): `500px` fixed
  - Mobile (≤768px): `calc(100dvh - 48px - 44px)` — subtracts header (48px) and virtual keyboard bar (44px); uses `dvh` to handle iOS URL bar correctly
- **D-07:** Dark theme throughout — dark background appropriate for a terminal-style interface.

### Responsive Design & Virtual Keyboard
- **D-08:** Virtual keyboard bar — fixed at the bottom of the screen on tablet (≤1024px) and mobile (≤768px). Always visible when on the terminal page; not shown on desktop (>1024px).
- **D-09:** Virtual keyboard bar contains 7 buttons: ↑ ↓ ← → Enter Tab Ctrl+C. Each button sends the appropriate character/sequence via the WebSocket input channel. Ctrl+C sends `\x03`.
- **D-10:** Virtual keyboard bar height: 44px. Background matches the header bar (`#262626`), 1px top border (`#3f3f3f`). Buttons use the same base button style as the rest of the UI.

### Reconnection UX
- **D-11:** On WebSocket disconnect, auto-reconnect up to 3 attempts. After 3 failed attempts, show a manual "Reconnect" button.
- **D-12:** While auto-reconnecting, show a small banner at the top of the terminal area: "Reconnecting... (1/3)", "(2/3)", "(3/3)". Banner disappears on success.
- **D-13:** On successful reconnect, re-request output from the backend ring buffer and replay it into xterm.js to restore any output missed during disconnect.

### Design System
- **D-14:** Initialize shadcn/ui in `apps/web/` with a dark preset. Claude chooses the specific preset; override two CSS variables: `--primary: oklch(88.58% 0.147 187.3)` (teal accent), `--destructive: #ef4444` (red, for Kill Session). All other tokens at shadcn defaults.
- **D-15:** Install Phase 2 shadcn components only: `Input`, `Button`, `Badge`. Do not pre-install Phase 3 components.
- **D-16:** UI-SPEC color values (hex) remain the source of truth for xterm.js theme options (background, foreground, cursor) and any surfaces not covered by shadcn variables. shadcn components use CSS variables; non-component surfaces use hex values from UI-SPEC.

### API & Environment
- **D-17:** Two separate env vars for backend URLs:
  - `NEXT_PUBLIC_API_URL` — REST base URL, default `http://localhost:3001`
  - `NEXT_PUBLIC_WS_URL` — WebSocket base URL, default `ws://localhost:3001`
  - Plain `ws://` is correct for local use; no TLS needed for a single-machine personal tool.
- **D-18:** Create `apps/web/.env.local.example` in the repo with both variables commented and documented. Executor creates the file; do not commit actual `.env.local`.

### Claude's Discretion
- Retry delay between reconnect attempts (exponential backoff recommended: 1s, 2s, 4s)
- xterm.js addon selection (FitAddon required; WebLinksAddon and WebGL renderer at Claude's discretion)
- Exact form validation on the cwd input field
- State management approach (Zustand vs local React state — single session, so local state is fine)
- shadcn preset selection (dark-based; must be compatible with `--primary` and `--destructive` overrides above)
- Virtual keyboard button sizing and spacing within the 44px bar

</decisions>

<specifics>
## Specific Ideas

- The creation form on `/` is minimal — just a cwd input and a Create button. No extra options in Phase 2.
- "Session not found" page should feel helpful, not just an error — include a back button to `/`.
- The reconnect banner should not block the terminal content — overlay at top of terminal area, not a modal.
- Virtual keyboard bar buttons: small, touch-friendly (minimum 32px tap target height). Arrow keys grouped together; Ctrl+C and Tab separated slightly.
- On mobile, the page should not zoom when tapping the cwd input — set `font-size: 16px` on inputs (iOS zooms if font-size < 16px).

</specifics>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Tech stack and library choices
- `CLAUDE.md` — Full stack spec: exact package versions, xterm.js addon versions (`@xterm/addon-fit ^0.10`, `@xterm/addon-attach ^0.11`), SSR notes (`dynamic(() => ..., { ssr: false })` required for xterm.js), compatibility matrix.

### WebSocket protocol (already defined in Phase 1)
- `.planning/phases/01-foundation/01-CONTEXT.md` §WebSocket Message Protocol — D-05 through D-07: JSON-framed messages (`output`, `input`, `resize`), bidirectional on single connection per session.

### Requirements
- `.planning/REQUIREMENTS.md` — TERM-01 (real-time output), TERM-02 (keyboard input), TERM-03 (resize sync) are the Phase 2 requirements.

### Roadmap
- `.planning/ROADMAP.md` §Phase 2 — Success criteria (4 items), phase goal, dependencies.

### Backend API
- `apps/api/src/routes/sessions.ts` — POST /sessions accepts `{ cwd: string }`, returns `{ id, cwd, status, createdAt }`.
- `apps/api/src/routes/sessions-ws.ts` — WS endpoint `/sessions/:id/ws`; flushes ring buffer on connect; handles `input` and `resize` messages.

### UI Design Contract
- `.planning/phases/02-terminal-pane/02-UI-SPEC.md` — component inventory, color tokens, spacing scale, copywriting contract, interaction flows. **Note:** UI-SPEC was written before the responsive/virtual keyboard and shadcn decisions in this update. Executor must apply D-06 through D-18 over UI-SPEC where they conflict. Specifically: terminal height (D-06), virtual keyboard bar (D-08 to D-10), shadcn components replacing plain HTML (D-14 to D-16), env vars (D-17 to D-18).

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `packages/types/src/index.ts` — `SessionInfo`, `ServerMessage`, `ClientMessage` types. Import directly; no build step needed.
- `apps/api/src/session-manager.ts` — `outputBuffer: string[]` ring buffer already implemented (500 entries max). WS route flushes it on connect.

### Established Patterns
- JSON-framed WebSocket messages (not binary): `{ type: 'output', data }` server→client; `{ type: 'input', data }` and `{ type: 'resize', cols, rows }` client→server.
- xterm.js must be dynamically imported with `ssr: false` — it accesses `window` and `document` (Next.js constraint, per CLAUDE.md).
- Initialize xterm `Terminal` instance in `useEffect`, not during render.

### Integration Points
- `apps/web/src/app/page.tsx` — currently a stub placeholder; replace with the session creation form.
- New route: `apps/web/src/app/session/[id]/page.tsx` — the terminal view page.
- Backend REST: `${NEXT_PUBLIC_API_URL}/sessions` for POST/GET/DELETE.
- Backend WS: `${NEXT_PUBLIC_WS_URL}/sessions/:id/ws` for WebSocket connection.

</code_context>

<deferred>
## Deferred Ideas

- Multiple sessions / switching between sessions — Phase 3 (DASH-02)
- Scrollback replay on page reload — Phase 3 (TERM-04); Phase 2 only replays on WS reconnect within the same page load
- Session name/label — Phase 3 (SESS-03)
- Status detection (idle/working/waiting) — Phase 3 (STAT-01); Phase 2 status badge shows "running" / "closed" only
- wss:// (secure WebSocket) support — not needed for single-machine use; revisit if remote access is added

</deferred>

---

*Phase: 02-terminal-pane*
*Context gathered: 2026-03-24*
*Context updated: 2026-03-24*
