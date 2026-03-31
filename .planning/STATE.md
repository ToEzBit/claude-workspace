---
gsd_state_version: 1.0
milestone: v2.0
milestone_name: Automation
status: defining_requirements
stopped_at: —
last_updated: "2026-03-31T00:00:00.000Z"
progress:
  total_phases: 0
  completed_phases: 0
  total_plans: 0
  completed_plans: 0
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-03-31)

**Core value:** Control any number of live Claude Code sessions from the browser, with full interactive PTY fidelity — no terminal required.
**Current focus:** Defining requirements for v2.0

## Current Position

Phase: Not started (defining requirements)
Plan: —
Status: Defining requirements
Last activity: 2026-03-31 — Milestone v2.0 started

## Performance Metrics

**Velocity:**

- Total plans completed: 0 (v1.2)
- Average duration: -
- Total execution time: 0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| - | - | - | - |

**Recent Trend:**

- Last 5 plans: none yet (v1.2)
- Trend: -

*Updated after each plan completion*

**v1.1 historical reference:**
| Phase 07-session-persistence P01 | 3 | 3 tasks | 7 files |
| Phase 07-session-persistence P02 | 5 | 2 tasks | 5 files |
| Phase 07-session-persistence P03 | 5 | 2 tasks | 9 files |
| Phase 08-pwa-installability P01 | 5 | 3 tasks | 13 files |
| Phase 08-pwa-installability P02 | 3 | 2 tasks | 5 files |
| Phase 08-pwa-installability P02 | 5 | 3 tasks | 5 files |
| Phase 09 P02 | 2 | 2 tasks | 5 files |
| Phase 09-push-notifications P01 | 197 | 2 tasks | 11 files |
| Phase 09-push-notifications P03 | 2 | 2 tasks | 5 files |
| Phase 09-push-notifications P03 | 30 | 3 tasks | 7 files |
| Phase 10-global-theme-foundation P01 | 2 | 2 tasks | 2 files |
| Phase 10 P02 | 30 | 3 tasks | 2 files |
| Phase 11-dashboard-cyberpunk P01 | 12 | 3 tasks | 6 files |
| Phase 12-terminal-modals-cyberpunk P01 | 3 | 1 tasks | 5 files |
| Phase 12 P02 | 45 | 3 tasks | 6 files |

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- [Init]: Fastify over NestJS/Hono — NestJS overkill; Hono WS+PTY ecosystem less mature
- [Init]: Interactive PTY over --print mode — need multi-turn conversation and tool call approval
- [Init]: Separate Fastify backend — Next.js API routes cannot host long-running PTY processes
- [Phase 01-foundation]: pnpm v10 requires onlyBuiltDependencies for native modules like node-pty to run build scripts
- [Phase 01-foundation]: apps/web tsconfig omits rootDir to allow .next/types inclusion alongside src files
- [Phase 01-foundation]: packages/types exports ./src/index.ts directly with no build step needed
- [Phase 01-foundation]: Grace period 3000ms for close-with-grace — claude child processes may need longer to clean up on SIGTERM
- [Phase 01-foundation]: PTY default size 80x24; browser sends resize message after WS connect
- [Phase 01-foundation]: Server bound to 127.0.0.1 only — personal tool, no network exposure needed
- [Phase 01-foundation]: node-pty mock exposed as module-level mutable object — tests import mockPtyInstance to call simulateOutput()
- [Phase 01-foundation]: postinstall chmod +x on spawn-helper prebuilt binary — pnpm strips execute bit; required for real PTY in smoke test
- [Phase 01-foundation]: kill() removes status check — relies on Map presence only; deleted records have no entry, so double-kill returns false correctly
- [Phase 01-foundation]: pty-mock upgraded to multi-listener arrays for onData and onExit — single IPty mock shared across sessions requires broadcast semantics
- [Phase 01-foundation]: WebSocket buffer flush uses WebSocket.OPEN static constant (not socket.OPEN instance property which is undefined in @fastify/websocket)
- [Phase 02-terminal-pane]: Do NOT install @xterm/addon-attach — incompatible with JSON-framed WebSocket protocol
- [Phase 02-terminal-pane]: Hardcode dark class on html element instead of ThemeProvider — tool is dark-only, no toggle needed
- [Phase 02-terminal-pane]: Use Tailwind CSS v4 with @tailwindcss/postcss — no tailwind.config.js needed with v4
- [Phase 02-terminal-pane]: Teal primary oklch(88.58% 0.147 187.3) overrides default shadcn zinc primary in .dark block
- [Phase 02-terminal-pane]: dynamic() with ssr:false must live in a 'use client' component (TerminalViewLoader) — Next.js 16 Turbopack forbids dynamic() in server components
- [Phase 02-terminal-pane]: Double requestAnimationFrame + terminal.refresh() after resize fixes blank screen in DevTools responsive mode
- [Phase 02-terminal-pane]: GET /sessions/:id route was missing from backend — added during smoke test (Rule 1 auto-fix)
- [Phase 03]: Extend packages/types with SessionStatus as Rule 3 auto-fix — Plan 02 imports SessionStatus but Plan 01 (parallel wave) had not yet run
- [Phase 03]: STATUS_SORT_ORDER priority: waiting for input(0) > working(1) > idle(2) > closed(3) per DASH-04
- [Phase 03-dashboard-status]: Debounce heuristic supersedes D-08 PTY logger: hooks are authoritative, debounce handles working/idle without regex
- [Phase 03-dashboard-status]: Soft-delete on kill(): record stays in Map with status=closed for history replay
- [Phase 03-dashboard-status]: statusListeners as Set on SessionRecord for WS status push with proper lifetime management
- [Phase 03-dashboard-status]: historySession state stored in SessionDashboard for Plan 04 to wire HistoryTerminalLoader
- [Phase 03-dashboard-status]: data-no-navigate attribute pattern used on InlineNameEditor and ExternalLink containers to suppress card navigation
- [Phase 03-dashboard-status]: TerminalView.tsx is the actual logic component; TerminalViewLoader is just a dynamic wrapper and did not need changes
- [Phase 03-dashboard-status]: onStatusChange('idle') called in ws.onopen to report initial connected state consistent with 4-state model
- [Phase 03-dashboard-status]: HistoryTerminalLoader rendered inside TerminalView to share session info state without an extra API call
- [Phase 03]: HistoryTerminalLoader rendered conditionally on historySession state — null closes modal, non-null opens it with session id and name
- [Phase 03]: pty-mock vi.fn() type signatures fixed for Vitest 4.x compatibility — IPty interface requires explicit return types on all mock functions
- [Phase 04-ux-polish]: recentChunks accumulator scoped per-session (500-char ring) for multi-chunk PTY pattern matching without cross-session interference
- [Phase 04-ux-polish]: badgeClassName in STATUS_CONFIG for badge-level animation separate from dotClassName — waiting for input pulses full badge, working pulses only dot
- [Phase 04-ux-polish]: flags ?? [] default in pty.spawn preserves backward compatibility when create() called without flags
- [Phase 04-ux-polish]: onOpenChange handler resets all CreateSessionModal form state on every open — not just on submit
- [Phase 04-ux-polish]: No client-side validation on additional flags — invalid flags surface as PTY error output
- [Phase 05-ux-fixes]: flags stored on SessionRecord at create() so reopen() replays original spawn flags exactly
- [Phase 05-ux-fixes]: CreateSessionForm.tsx deleted — dead code since Phase 3 introduced CreateSessionModal with flags support
- [Phase 06]: ALLOWED_ORIGIN env var with ?? fallback to http://localhost:3000 — no breaking change when unset
- [Phase 06]: tsup onSuccess removed from config and added as CLI flag in dev script only — build script exits cleanly
- [Phase 07-session-persistence]: better-sqlite3 externalized in tsup config — native .node binding cannot be bundled by esbuild
- [Phase 07-session-persistence]: openDb() accepts path string to enable in-memory DB for unit tests without touching file system
- [Phase 07-session-persistence]: SessionStore uses DELETE+re-INSERT transaction for flushChunks idempotency; pre-compiled statements in constructor
- [Phase 07-session-persistence]: SessionStore injected via optional constructor param — no store = no-op, enables backward-compatible SessionManager use without SQLite
- [Phase 07-session-persistence]: upsertRecord() private helper centralizes all store.upsert() calls — setStatus, updateName, create, reopen all persist immediately
- [Phase 07-session-persistence]: killAll() calls flushAll() before hard-delete — preserves outputBuffer history on graceful server shutdown (Pitfall 5)
- [Phase 07-session-persistence]: In-memory DB mock per buildApp() call: vi.mock returns fresh openDb(':memory:') each getDb() call — prevents cross-test session bleed in startup load
- [Phase 07-session-persistence]: loadRecord() is read-only (no store.upsert) — startup population skips redundant DB writes for data already in SQLite
- [Phase 07-session-persistence]: ensureOutputBuffer() lazy-loads SQLite only when status=closed AND outputBuffer.length=0 — live sessions skip DB read
- [Phase 08-pwa-installability]: manifest.ts at apps/web/app/ (App Router root) — Next.js only auto-serves manifest from app directory root, not src/app/
- [Phase 08-pwa-installability]: generate-icons.ts uses fileURLToPath(import.meta.url) — tsx runs in CJS mode where import.meta.dirname is undefined
- [Phase 08-pwa-installability]: purpose: 'maskable' cast with 'as any' — MetadataRoute.Manifest type does not include 'maskable' as valid purpose value
- [Phase 08-pwa-installability]: BeforeInstallPromptEvent declared with local interface — not in TypeScript lib.dom.d.ts, must be typed manually
- [Phase 08-pwa-installability]: InstallButton renders null when canInstall=false — no layout impact when hidden in SessionHeader
- [Phase 08-pwa-installability]: IOSInstallBanner uses localStorage key ios-install-banner-dismissed for persistent dismissal across page reloads
- [Phase 09]: unreadCount resets on page load (acceptable for personal tool) -- only entries persist
- [Phase 09]: previousStatusesRef (useRef Map) tracks prior statuses for transition detection without re-render loop
- [Phase 09]: Transition detection: only waiting-for-input, idle-after-waiting, and closed events are logged (D-17)
- [Phase 09-push-notifications]: web-push externalized in tsup — CJS package cannot be safely bundled into ESM
- [Phase 09-push-notifications]: INSERT OR IGNORE for setConfig ensures VAPID keys are written once and never overwritten
- [Phase 09-push-notifications]: previousStatus captured before record.status overwrite in setStatus() for idle-after-waiting distinction
- [Phase 09-push-notifications]: urlBase64ToUint8Array uses explicit ArrayBuffer allocation — TypeScript strict rejects Uint8Array.from() buffer type for applicationServerKey
- [Phase 09-push-notifications]: Notification.requestPermission() called inside subscribe() in onClick chain — user-gesture requirement preserved per D-03
- [Phase 09-push-notifications]: PushToggle returns null when Notification API or serviceWorker not available — hides on unsupported browsers
- [Phase 09-push-notifications]: PushToggle uses mounted state guard to avoid SSR hydration mismatch when checking Notification/serviceWorker APIs
- [Phase 09-push-notifications]: working→idle transition added to notification triggers — primary 'Claude finished' signal alongside waiting→idle
- [Phase 10]: --radius overridden to 0 in .dark block for sharp corners globally across shadcn components
- [Phase 10]: body::before/after (scanline/vignette) use pointer-events:none to never block interactive elements
- [Phase 10]: bg-background/text-foreground removed from body className — cyberpunk tokens in globals.css body rule take precedence
- [Phase 10]: Static string ══╡ SESSIONS ╞══ per D-12 — no generator, aria-hidden for decorative divider
- [Phase 11-dashboard-cyberpunk]: CSS class pattern for cyberpunk components: globals.css owns all animation/glow rules; components reference classes by name — keeps Tailwind utilities out of visual-state logic
- [Phase 11-dashboard-cyberpunk]: Glitch animation conditional on working state only — status === 'working' guard prevents visual noise on idle/closed cards
- [Phase 11-dashboard-cyberpunk]: InlineNameEditor display span stripped of text-lg/font-semibold/text-[#d4d4d4] Tailwind overrides so .card-name parent CSS (8px pixel font, teal) is properly inherited
- [Phase 12-terminal-modals-cyberpunk]: TERMINAL_THEME defined at module level so theme is stable across Terminal re-init on route change
- [Phase 12-terminal-modals-cyberpunk]: HistoryTerminal reuses .session-header CSS class with --text-dim color override to visually distinguish history from live terminal
- [Phase 12]: CVA base class delegates all cyberpunk behavior to globals.css .cyber-btn — CVA remains the variant registry, CSS owns the aesthetics
- [Phase 12]: Tailwind ring utilities stripped from input.tsx to prevent shadcn focus-visible:ring-2 from overriding box-shadow in .cyber-input:focus-visible (modal-form Pitfall 4)
- [Phase 12]: pixel-checkbox root replaces all shadcn checkbox utilities to avoid rounded-sm/border-primary conflicts with teal glow styling

### Pending Todos

None.

### Known Risks (v1.2)

- [Phase 10]: Press Start 2P is a very small font — verify legibility at typical label sizes (12–14px) before committing; VT323 is larger and may be preferred for body labels
- [Phase 10]: Scanline overlay z-index must sit above all content but below interactive elements (pointer-events: none required) — test over modals and dropdowns
- [Phase 12]: xterm.js theme overrides are applied at Terminal instantiation; if TerminalView reinitializes on route change, theme must be re-applied in the same useEffect — verify no flash of default theme
- [Phase 12]: Neon glow via box-shadow on focused inputs may conflict with shadcn's ring utility classes — audit which CSS wins and override at the right layer

### Quick Tasks Completed

| # | Description | Date | Commit | Directory |
|---|-------------|------|--------|-----------|
| 260324-vhe | Add @fastify/cors to Fastify API to allow requests from localhost:3000 | 2026-03-24 | df27ebf | [260324-vhe-add-fastify-cors-to-fastify-api-to-allow](./quick/260324-vhe-add-fastify-cors-to-fastify-api-to-allow/) |
| 260326-skm | fix red border on invalid path input in CreateSessionModal | 2026-03-26 | 8591688 | [260326-skm-fix-red-border-on-invalid-path-input-in-](./quick/260326-skm-fix-red-border-on-invalid-path-input-in-/) |
| 260330-wp1 | Fix SESSIONS ASCII divider to extend full width | 2026-03-30 | edd4410 | [260330-wp1](./quick/260330-wp1-fix-sessions-ascii-divider-to-extend-ful/) |
| 260331-l6g | Fix kill() soft-delete regression in session-manager.ts | 2026-03-31 | f45f145 | [260331-l6g](./quick/260331-l6g-fix-kill-soft-delete-regression-in-sessi/) |
| 260331-nk7 | Add confirmation dialog before deleting a session from the dashboard | 2026-03-31 | 9640626 | [260331-nk7-modal-confirm-delete-session-dashboard](./quick/260331-nk7-modal-confirm-delete-session-dashboard/) |

## Session Continuity

Last activity: 2026-03-31 - Completed quick task 260331-nk7: เพิ่ม modal confirm delete session ในหน้า dashboard
Stopped at: Completed quick/260331-nk7-SUMMARY.md
Resume file: None
