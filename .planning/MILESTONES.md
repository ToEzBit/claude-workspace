# Milestones

## v1.0 MVP (Shipped: 2026-03-26)

**Phases completed:** 6 phases, 16 plans, 33 tasks

**Key accomplishments:**

- pnpm + Turborepo monorepo scaffolded with Fastify API stub, Next.js web stub, and shared TypeScript types — turbo build and node-pty native compilation verified
- Fastify backend with node-pty SessionManager, REST CRUD (/sessions), WebSocket streaming (/sessions/:id/ws with JSON framing), and close-with-grace SIGTERM shutdown
- Vitest test suite for Fastify API backend with node-pty mock, Fastify inject pattern, and WebSocket client integration tests; manual smoke test confirms real PTY streaming end-to-end
- Hard-delete session registry with ring buffer PTY output replay — WebSocket clients now receive buffered startup output even when connecting after PTY spawn
- xterm.js 6.0.0 + shadcn/ui dark theme with teal accent, API helper, session creation form, and vitest test infrastructure for Wave 0
- xterm.js 6.0.0 browser terminal connected to live claude PTY over JSON-framed WebSocket, with auto-reconnect, resize sync, virtual keyboard bar, and session header — all 7 smoke tests passing
- 4-state session status machine (idle/working/waiting/closed) with HTTP hook routes for Claude Code lifecycle events, session naming, soft-delete, and WebSocket status push
- Zustand session store with 4-state filter/sort (DASH-04), StatusBadge with oklch colors, and extended API helpers for session management
- SessionCard
- 4-state SessionHeader with History button, WS status message handling in TerminalPane, and read-only HistoryTerminal xterm.js overlay for ring buffer replay
- HistoryTerminalLoader wired into SessionDashboard completing full Phase 3 multi-session dashboard with history replay, 4-state status, and sort/filter — all 7 verification areas confirmed by human review
- PTY approval prompt detection via ╭ + ❯ Yes pattern with 500-char rolling buffer, pulsing amber StatusBadge for 'waiting for input' status
- Full-stack CLI flags support: checkbox for --dangerously-skip-permissions and free-text flags input in CreateSessionModal, wired through API helper and POST /sessions route to pty.spawn args
- All 85 API + 12 web tests pass; both apps compile cleanly; user confirmed Phase 4 UX features in browser
- One-liner:
- CORS origin configurable via ALLOWED_ORIGIN env var; tsup build no longer starts the server process

---
