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

## Cross-Milestone Trends

### Process Evolution

| Milestone | Phases | Plans | Key Change |
|-----------|--------|-------|------------|
| v1.0 | 6 | 16 | Initial project — established all baseline patterns |

### Cumulative Quality

| Milestone | Tests | Notes |
|-----------|-------|-------|
| v1.0 | 101 | 85 API + 12 web + 4 integration |

### Top Lessons (Verified Across Milestones)

1. Backend-first phase ordering reduces integration surprises
2. PTY lifecycle independence from WebSocket is a correctness requirement, not a nice-to-have
