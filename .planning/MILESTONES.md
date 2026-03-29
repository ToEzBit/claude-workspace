# Milestones

## v1.1 Persistence & Notifications (Shipped: 2026-03-29)

**Phases completed:** 3 phases, 8 plans, 18 tasks

**Key accomplishments:**

- better-sqlite3 native module installed and wired as SQLite singleton with WAL mode; SessionStore data-access class provides idempotent upsert, transactional chunk flush with 10,000-cap, and prune-to-100 — all verified by 10 unit tests using in-memory DB
- SessionManager wired to SQLite via SessionStore injection: every create/status/name change upserts to DB, outputBuffer flushed on close, reopen passes --resume + --session-id to Claude CLI
- Persisted sessions load on startup as closed records with lazy SQLite output replay; SIGTERM gracefully flushes all active buffers before killing PTYs
- Next.js PWA manifest at /manifest.webmanifest, service worker with skipWaiting/clients.claim, three maskable PNG icons, and ServiceWorkerRegistrar component — app now satisfies browser installability checks
- PWA install UX with useInstallPrompt hook, Chrome/Edge Install button in SessionHeader, and iOS Safari Add to Home Screen banner in SessionDashboard
- PushSubscriptionStore
- Zustand notification log with localStorage persistence, teal bell icon badge in dashboard header, and session status transition detection feeding log entries
- Service worker push handler, usePushSubscription hook with permission/subscription lifecycle, and PushToggle component wired into SessionDashboard header

---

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
