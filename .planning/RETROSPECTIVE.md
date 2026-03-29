# Project Retrospective

*A living document updated after each milestone. Lessons feed forward into future planning.*

## Milestone: v1.0 — MVP

**Shipped:** 2026-03-26
**Phases:** 6 | **Plans:** 16 | **Timeline:** 4 days (2026-03-22 → 2026-03-26)

### What Was Built

- Full-stack PTY monorepo: Fastify 5 backend + Next.js 16 frontend + shared types package
- Live PTY streaming from `claude` CLI to xterm.js in the browser via JSON-framed WebSocket
- Multi-session dashboard with 4-state status machine (idle/working/waiting/closed)
- Scrollback ring buffer replay for reconnecting clients
- Tool call approval detection (PTY pattern matching) with pulsing amber badge
- Custom CLI flags support (e.g. `--dangerously-skip-permissions`) on session creation
- 101 automated tests covering API, WebSocket, and web components

### What Worked

- **GSD phase discipline**: Each phase had a clear, testable goal — no scope bleed between phases
- **Backend-first approach**: Building Phase 1 with zero frontend kept correctness concerns isolated
- **PTY mock pattern**: Module-level mutable mock for node-pty enabled full unit test coverage without real processes
- **Hook routes + pattern matching combo**: Using Claude Code's own hook events as the primary status signal was more reliable than pure PTY regex
- **Soft-delete on kill()**: Keeping closed session records in the Map made history replay trivially simple
- **JSON-framed WebSocket protocol**: Separating PTY data from control messages (resize, status) paid off immediately in Phase 3

### What Was Inefficient

- **ROADMAP.md not kept in sync during execution**: Phase 2 and 4 showed "In Progress" status in the progress table even after completion — minor but creates confusion in stats
- **Phase 3 SUMMARY.md one-liner missing for 03-03**: Partial frontmatter caused the milestone complete tool to surface "SessionCard" as a standalone accomplishment
- **Phase 5/6 lacked CONTEXT.md and RESEARCH.md**: Small phases skipped these artifacts — acceptable but broke Nyquist compliance for those phases

### Patterns Established

- One WebSocket per session (not multiplexed): simpler debugging, predictable teardown
- `data-no-navigate` attribute pattern for click-capture in nested interactive components
- `recentChunks` rolling buffer (500 chars, per-session) for multi-chunk PTY pattern matching
- tsup `--external node-pty` to avoid bundling native module
- `postinstall chmod +x` on spawn-helper binary to restore execute bit stripped by pnpm

### Key Lessons

1. **PTY lifecycle must be independent of WebSocket lifecycle** — learned in Phase 1, validated throughout: closing a WS tab should never kill the claude process
2. **Native module setup (pnpm + node-pty) needs explicit postinstall** — `onlyBuiltDependencies` + `chmod +x` on spawn-helper; document this clearly for new dev environments
3. **Status detection needs two signals** — hooks for lifecycle events (start/stop) + PTY pattern matching for waiting-for-input; neither alone is sufficient
4. **dynamic() with ssr:false must live in a 'use client' component** — Next.js 16 Turbopack forbids dynamic() in server components; a loader wrapper component is the clean pattern

### Cost Observations

- Model mix: primarily Sonnet 4.6 throughout (balanced profile)
- Notable: 4 days from zero to fully functional v1.0 MVP

---

## Milestone: v1.1 — Persistence & Notifications

**Shipped:** 2026-03-29
**Phases:** 3 | **Plans:** 8 | **Timeline:** 3 days (2026-03-27 → 2026-03-29)

### What Was Built

- SQLite session persistence via better-sqlite3 (WAL mode, 10k-cap ring buffer, unit-tested SessionStore)
- SessionManager fully wired to SQLite — every state change persists; SIGTERM flushes cleanly
- Startup session reload — closed sessions rehydrate from DB with lazy output replay
- PWA manifest + service worker — app installable to iOS/Android home screen
- Chrome/Edge install button + iOS Safari install banner
- VAPID-based push notifications (web-push) — backend generates keys once, stores in SQLite
- In-app notification bell (Zustand + localStorage) with unread badge and history log
- PushToggle component + usePushSubscription hook + SW push handler — full frontend lifecycle

### What Worked

- **Bottom-up phase ordering**: DB layer (Phase 7) → PWA foundation (Phase 8) → Push (Phase 9) — each built on a stable previous layer
- **SessionStore as injected dependency**: Constructor injection made unit testing trivial (in-memory DB, no mocks)
- **tsup externalize pattern**: Establishing the `--external better-sqlite3` pattern in Phase 7 made externalizing `web-push` in Phase 9 a copy-paste
- **INSERT OR IGNORE for VAPID init**: Idempotent key generation — restarts never overwrite existing subscriptions
- **Debug workflow**: Three bugs caught and fixed post-phase (reopen session ID corruption, ghost sessions after restart) — GSD debug subagent handled them efficiently

### What Was Inefficient

- **iOS PWA requires production build**: Discovered during Phase 8 UAT that `next dev` doesn't serve manifest/SW correctly for iOS install — had to document as constraint and retest on `next start`
- **Push trigger tuned post-phase**: Initially sent push only on `waiting→idle`, but users actually want `working→idle` too — required a fix commit after phase 9 verification
- **Ghost session bug not caught during phase**: The `SessionStore.delete()` gap (kill/remove not deleting from DB) wasn't caught in Phase 7 testing — manifested only when restart was tested end-to-end

### Patterns Established

- `tsup --external` for every native/CJS-only package (better-sqlite3, web-push)
- `INSERT OR IGNORE` for config table init (VAPID keys, any singleton config)
- PWA testing must use `next start` (production mode) — not `next dev`
- Push notification trigger: capture `previousStatus` before overwriting in `setStatus()` to enable `working→idle` detection

### Key Lessons

1. **Production-only PWA features require a production test environment** — build a `npm run test:pwa` script that spins up `next start` rather than testing in dev mode
2. **Hard-delete must accompany soft-delete** — any "delete" path that only mutates in-memory state and writes `status=closed` to DB will produce ghost rows on restart; always pair with a `store.delete()` call
3. **Push subscriptions need graceful stale cleanup** — 410/404 responses from push providers must auto-remove the subscription row, otherwise stale subs accumulate silently

### Cost Observations

- Model mix: primarily Sonnet 4.6 (balanced profile)
- Notable: 3 days for 3 phases (persistence, PWA, push) — similar velocity to v1.0

---

## Cross-Milestone Trends

### Process Evolution

| Milestone | Phases | Plans | Key Change |
|-----------|--------|-------|------------|
| v1.0 | 6 | 16 | Initial project — established all baseline patterns |
| v1.1 | 3 | 8 | Added persistence layer; first PWA/push features |

### Cumulative Quality

| Milestone | Tests | Notes |
|-----------|-------|-------|
| v1.0 | 101 | 85 API + 12 web + 4 integration |
| v1.1 | 111+ | +10 SessionStore unit tests; PWA/push covered by E2E UAT |

### Top Lessons (Verified Across Milestones)

1. Backend-first phase ordering reduces integration surprises
2. PTY lifecycle independence from WebSocket is a correctness requirement, not a nice-to-have
3. Hard-delete must accompany soft-delete — status-only updates in DB produce ghost rows on restart
4. Production-mode testing required for any PWA/SW feature — dev server behaves differently
