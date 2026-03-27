# Phase 7: Session Persistence - Context

**Gathered:** 2026-03-27
**Status:** Ready for planning

<domain>
## Phase Boundary

Sessions survive server restart — users never return to a blank dashboard. Metadata and terminal history are persisted to SQLite. Closed sessions appear in the dashboard after restart. Users can view history and reopen sessions. Push notifications and PWA are separate phases.

</domain>

<decisions>
## Implementation Decisions

### Storage backend
- **D-01:** SQLite — already specified in PERSIST-01; single-file, no separate process, fits personal tool on Mac

### History flush timing
- **D-02:** Flush outputBuffer to SQLite on session close (status → closed) and on graceful shutdown (SIGTERM handler) only
- **D-03:** SIGKILL / hard crash will lose history for sessions that were active at time of kill — accepted limitation, document it
- **D-04:** No periodic/batch timer flush — adds complexity for an edge case that rarely occurs on a local Mac

### Reopen behavior
- **D-05:** `claude --resume <conversation-id>` passed to PTY spawn on reopen — Claude AI restores conversation context natively
- **D-06:** Terminal starts blank on reopen (no outputBuffer replay) — Claude handles context, no need to inject old chunks
- **D-07:** `claude-conversation-id` must be extracted from PTY output and stored in SQLite alongside session metadata
- **D-08:** Closed session history remains viewable via history modal (read-only) before and after reopen — existing modal UX from Phase 3 is reused

### History size cap
- **D-09:** SQLite stores up to 10,000 chunks per session (vs. 2,000 in-memory ring buffer) — disk is cheap, covers multi-hour sessions
- **D-10:** In-memory ring buffer cap (2,000) unchanged — only the SQLite persistence cap is raised

### Session pruning
- **D-11:** Auto-prune: keep the 100 most recent sessions in SQLite; delete oldest when count exceeds 100
- **D-12:** Prune runs on server startup and after each new session is created
- **D-13:** Bounded storage: 100 sessions × 10,000 chunks × ~300 bytes ≈ 300MB max — stable, does not grow unboundedly

### Claude's Discretion
- SQLite schema design (table structure, indices, migration strategy)
- How to extract `conversation-id` from PTY output (pattern matching on claude CLI output)
- Exact SIGTERM handler placement in server shutdown sequence
- Prune query implementation (DELETE WHERE id NOT IN top 100 by createdAt)

</decisions>

<specifics>
## Specific Ideas

- `claude --resume <conversation-id>` is a built-in Claude Code CLI command — no custom history injection needed on reopen
- History replay for closed sessions reuses the existing Phase 3 history modal (HistoryTerminalLoader) — no new UI component needed

</specifics>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Session persistence requirements
- `.planning/REQUIREMENTS.md` §Persistence — PERSIST-01, PERSIST-02, PERSIST-03 (metadata schema, dashboard display, reopen behavior)

### Roadmap success criteria
- `.planning/ROADMAP.md` §Phase 7 — 4 success criteria including SIGKILL safety note and ANSI correct rendering after restart

### Existing session implementation
- `apps/api/src/session-manager.ts` — SessionRecord shape, outputBuffer (string[], 2000 cap), reopen(), kill() soft-delete, killAll() hard-delete, flush points
- `apps/api/src/routes/sessions.ts` — GET /sessions/:id/output (history replay endpoint), POST /sessions/:id/reopen
- `apps/api/src/index.ts` — server shutdown handler (close-with-grace, 3000ms grace period) — SIGTERM hook goes here

### Existing history UI
- `apps/web/src/` — HistoryTerminalLoader component (Phase 3) — reused for closed session history view after restart

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `outputBuffer: string[]` on SessionRecord: already decoded strings — no base64 encoding needed for SQLite storage
- `reopen()` in session-manager.ts: already spawns PTY with same cwd + flags — add `--resume <id>` to flags array
- `GET /sessions/:id/output`: already serves outputBuffer — Phase 7 makes this load from SQLite when in-memory buffer is empty (post-restart)
- HistoryTerminalLoader (Phase 3): existing history modal — reuse as-is for persisted history

### Established Patterns
- Soft-delete pattern (`kill()` keeps record in Map as "closed"): mirrors what SQLite persistence needs — record stays, status = closed
- `killAll()` currently hard-deletes — must be updated to flush to SQLite before deleting
- close-with-grace in `apps/api/src/index.ts` with 3000ms grace: SIGTERM flush must complete within this window

### Integration Points
- SessionManager needs a SQLite dependency injected or initialized at startup
- `toInfo()` serialization may need to include `conversationId` field for frontend reopen flow
- `packages/types` SessionInfo type may need `conversationId?: string` added

</code_context>

<deferred>
## Deferred Ideas

- Manual delete of individual sessions from dashboard — not in Phase 7 scope; add to backlog if needed
- Export session history as Markdown/text — already in v1.2+ backlog (CONT-01)
- Configurable prune threshold — hardcode 100 for now; can be env var later

</deferred>

---

*Phase: 07-session-persistence*
*Context gathered: 2026-03-27*
