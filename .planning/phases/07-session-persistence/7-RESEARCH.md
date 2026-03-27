# Phase 7: Session Persistence - Research

**Researched:** 2026-03-27
**Domain:** SQLite persistence (better-sqlite3), Claude CLI session IDs, graceful shutdown flush
**Confidence:** HIGH

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** SQLite — single-file, no separate process, fits personal tool on Mac
- **D-02:** Flush outputBuffer to SQLite on session close (status → closed) and on graceful shutdown (SIGTERM handler) only
- **D-03:** SIGKILL / hard crash will lose history for sessions active at time of kill — accepted limitation, document it
- **D-04:** No periodic/batch timer flush — adds complexity for edge case that rarely occurs on local Mac
- **D-05:** `claude --resume <conversation-id>` passed to PTY spawn on reopen — Claude AI restores conversation context natively
- **D-06:** Terminal starts blank on reopen (no outputBuffer replay) — Claude handles context, no need to inject old chunks
- **D-07:** `claude-conversation-id` must be extracted from PTY output and stored in SQLite alongside session metadata
- **D-08:** Closed session history remains viewable via history modal (read-only) before and after reopen — existing Phase 3 modal reused
- **D-09:** SQLite stores up to 10,000 chunks per session (vs. 2,000 in-memory ring buffer)
- **D-10:** In-memory ring buffer cap (2,000) unchanged
- **D-11:** Auto-prune: keep 100 most recent sessions; delete oldest when count exceeds 100
- **D-12:** Prune runs on server startup and after each new session is created
- **D-13:** Bounded storage: 100 sessions × 10,000 chunks × ~300 bytes ≈ 300MB max

### Claude's Discretion
- SQLite schema design (table structure, indices, migration strategy)
- How to extract `conversation-id` from PTY output (pattern matching on claude CLI output)
- Exact SIGTERM handler placement in server shutdown sequence
- Prune query implementation (DELETE WHERE id NOT IN top 100 by createdAt)

### Deferred Ideas (OUT OF SCOPE)
- Manual delete of individual sessions from dashboard
- Export session history as Markdown/text (v1.2+ backlog, CONT-01)
- Configurable prune threshold — hardcode 100 for now
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| PERSIST-01 | Session metadata (id, name, cwd, flags, status, timestamps) persisted to SQLite on every state change — survives server restart | better-sqlite3 synchronous API; schema design; upsert pattern on status change |
| PERSIST-02 | Persisted sessions appear in dashboard as "closed" after server restart | Startup load from SQLite into sessions Map; toInfo() returns them as closed |
| PERSIST-03 | User can Reopen persisted session — spawns new PTY with same cwd, flags, and `--resume <conversationId>` | `--session-id` flag for known UUID pre-assignment; `--resume` for Claude AI context; reopen() modification |
</phase_requirements>

---

## Summary

Phase 7 adds SQLite persistence behind the existing in-memory `SessionManager`. The library choice (`better-sqlite3`) is locked. Its synchronous API is a natural fit for the Fastify server — no async plumbing needed for INSERT/UPDATE operations that fire on PTY data events. The project already uses ESM (`"type": "module"` in apps/api), and better-sqlite3 v12.8.0 supports `import Database from 'better-sqlite3'` cleanly with tsup external config.

The highest-risk area is extracting Claude's conversation ID from PTY output (D-07). Research reveals that Claude CLI exposes a `--session-id <uuid>` flag which lets the caller *supply* the UUID at spawn time rather than extract it from output. This eliminates the parsing risk entirely: generate a UUID, pass `--session-id <uuid>` when spawning, store that UUID as `conversationId` in SQLite immediately. On reopen, pass `--resume <uuid>` to restore Claude's context. This approach is verified against the official CLI reference.

The second area of care is the tsup/pnpm native module setup. `better-sqlite3` is a native `.node` addon like `node-pty`. The existing pattern — add it to `tsup.config.ts` externals and to `pnpm.onlyBuiltDependencies` — applies directly.

**Primary recommendation:** Use better-sqlite3 v12.8.0 with WAL mode; use `--session-id <uuid>` at spawn time to store conversationId without PTY output parsing; flush outputBuffer in the onExit handler and in the SIGTERM path inside `close-with-grace`; load persisted sessions as closed records into the Map at server startup.

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| better-sqlite3 | 12.8.0 | SQLite persistence for session metadata + history chunks | Fastest Node.js SQLite; synchronous API matches Fastify's event-loop model; native .node addon, same pattern as node-pty; ESM import works with tsup external |
| @types/better-sqlite3 | 7.6.13 | TypeScript type definitions | DefinitelyTyped package; comprehensive types for Statement, Database, RunResult |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| (none new) | — | Schema migrations | Phase 7 has a single schema version; raw `CREATE TABLE IF NOT EXISTS` is sufficient. Add a migration library only when a second schema version is needed. |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| better-sqlite3 | node:sqlite (Node 22.5+ built-in) | Built-in avoids native addon; but still experimental and API surface is smaller. better-sqlite3 is battle-tested, has richer API, and is the correct standard for production use. |
| better-sqlite3 | sqlite3 (async) | Async API adds complexity for a write path triggered inside synchronous PTY data events. better-sqlite3 synchronous API is simpler and faster here. |
| better-sqlite3 | prisma + SQLite | ORM overhead not justified for 3 tables. |

**Installation:**
```bash
pnpm --filter @workspace/api add better-sqlite3
pnpm --filter @workspace/api add -D @types/better-sqlite3
```

Then add to root `package.json` pnpm section:
```json
"pnpm": {
  "onlyBuiltDependencies": ["esbuild", "node-pty", "sharp", "better-sqlite3"]
}
```

And add to `apps/api/tsup.config.ts` externals:
```typescript
external: ['node-pty', 'ws', '@fastify/websocket', 'fastify', 'close-with-grace', 'better-sqlite3'],
```

**Version verification:** better-sqlite3@12.8.0 published 2026-03-14. @types/better-sqlite3@7.6.13 confirmed via npm registry. Node.js engine requirement: `20.x || 22.x || 23.x || 24.x || 25.x` — compatible with project's Node 22 LTS.

---

## Architecture Patterns

### Recommended Project Structure
```
apps/api/src/
├── db.ts                    # Database singleton: open, pragmas, CREATE TABLE IF NOT EXISTS
├── session-store.ts         # Data-access layer: upsert, saveChunks, loadAll, prune
├── session-manager.ts       # Existing — inject SessionStore; call store on create/close/killAll
├── index.ts                 # Existing — SIGTERM flush hook added here
└── __tests__/
    └── session-store.test.ts  # Unit tests with in-memory :memory: DB
```

### Pattern 1: Database Singleton with WAL Mode
**What:** Open one Database instance at server startup, configure pragmas, pass to SessionManager.
**When to use:** Always — better-sqlite3 is not thread-safe; one connection for the main thread.

```typescript
// Source: https://github.com/WiseLibs/better-sqlite3/blob/master/docs/api.md
import Database from 'better-sqlite3'

export function openDb(path: string): Database.Database {
  const db = new Database(path)
  db.pragma('journal_mode = WAL')   // concurrent reads while writing
  db.pragma('synchronous = NORMAL') // safe with WAL; faster than FULL
  db.pragma('busy_timeout = 5000')  // wait up to 5s on lock before throwing
  return db
}
```

### Pattern 2: Schema Design
**What:** Two tables — `sessions` for metadata, `output_chunks` for history buffer.

```sql
-- sessions table
CREATE TABLE IF NOT EXISTS sessions (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  cwd          TEXT NOT NULL,
  flags        TEXT NOT NULL DEFAULT '[]',   -- JSON array stored as TEXT
  status       TEXT NOT NULL DEFAULT 'closed',
  conversation_id TEXT,                       -- claude --session-id value (UUID)
  created_at   TEXT NOT NULL,                -- ISO8601
  last_active_at TEXT NOT NULL               -- ISO8601
);

-- output_chunks table (ring buffer, capped at 10,000 per session)
CREATE TABLE IF NOT EXISTS output_chunks (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  seq        INTEGER NOT NULL,               -- insertion order within session
  data       TEXT NOT NULL                   -- decoded string (already UTF-8 from node-pty)
);

CREATE INDEX IF NOT EXISTS idx_chunks_session ON output_chunks(session_id, seq);
```

**Why `flags` as JSON text:** SQLite has no array type. `JSON.stringify(flags)` / `JSON.parse` on read. Simple, no extra table needed for a personal tool.

**Why `seq` on output_chunks:** Preserves exact ordering for history replay. `AUTOINCREMENT` id guarantees global insert order but `seq` scoped per-session is cleaner for the 10,000-cap prune query.

### Pattern 3: Upsert on Every Metadata Change
**What:** Use `INSERT OR REPLACE` (or `ON CONFLICT DO UPDATE`) to persist metadata whenever session state changes.
**When to use:** On `create()`, `setStatus()`, `updateName()`, `reopen()`.

```typescript
// Source: https://github.com/WiseLibs/better-sqlite3/blob/master/docs/api.md
const upsertSession = db.prepare(`
  INSERT INTO sessions (id, name, cwd, flags, status, conversation_id, created_at, last_active_at)
  VALUES (@id, @name, @cwd, @flags, @status, @conversationId, @createdAt, @lastActiveAt)
  ON CONFLICT(id) DO UPDATE SET
    name = excluded.name,
    status = excluded.status,
    conversation_id = excluded.conversation_id,
    last_active_at = excluded.last_active_at
`)
```

### Pattern 4: Bulk Chunk Flush via Transaction
**What:** Insert outputBuffer array in a single transaction. better-sqlite3 transactions are ~10-50x faster than individual inserts.
**When to use:** On session close and on SIGTERM shutdown.

```typescript
// Source: https://github.com/WiseLibs/better-sqlite3/blob/master/docs/api.md
const insertChunk = db.prepare(`
  INSERT INTO output_chunks (session_id, seq, data) VALUES (?, ?, ?)
`)

const flushChunks = db.transaction((sessionId: string, chunks: string[]) => {
  // Delete existing chunks for this session first (idempotent on re-flush)
  db.prepare('DELETE FROM output_chunks WHERE session_id = ?').run(sessionId)
  chunks.forEach((data, i) => insertChunk.run(sessionId, i, data))
})
```

### Pattern 5: Session ID Pre-Assignment (KEY FINDING)
**What:** Pass `--session-id <uuid>` when spawning `claude` so the conversation ID is known upfront — no PTY output parsing needed.
**When to use:** Always on `create()`.

```typescript
// Source: Official Claude Code CLI reference https://code.claude.com/docs/en/cli-reference
// --session-id <uuid>: Use a specific session ID for the conversation (must be a valid UUID)
const conversationId = randomUUID()  // crypto.randomUUID() — already imported in session-manager.ts
const ptyProcess = pty.spawn('claude', ['--session-id', conversationId, ...flags], { ... })
record.conversationId = conversationId
// On reopen: pty.spawn('claude', ['--resume', conversationId, ...flags], { ... })
```

**Why this matters:** D-07 says "extract from PTY output" — but the `--session-id` flag makes extraction unnecessary. Claude CLI stores sessions in `~/.claude/sessions/<pid>.json` under that UUID, and `--resume <uuid>` uses it to restore context. No regex pattern matching on ANSI output needed.

### Pattern 6: Startup Load
**What:** On server start, query all rows from `sessions` table and re-populate the in-memory Map as closed records (no PTY, no statusListeners, empty outputBuffer).
**When to use:** Once at `buildApp()` time, before routes register.

```typescript
const rows = db.prepare('SELECT * FROM sessions').all() as SessionRow[]
for (const row of rows) {
  const record: SessionRecord = {
    id: row.id,
    name: row.name,
    cwd: row.cwd,
    flags: JSON.parse(row.flags),
    conversationId: row.conversation_id ?? undefined,
    status: 'closed',          // All persisted sessions come back as closed
    createdAt: row.created_at,
    lastActiveAt: row.last_active_at,
    pty: null as unknown as IPty,   // No live PTY — must guard all pty calls with status check
    outputBuffer: [],          // Loaded lazily by GET /sessions/:id/output
    statusListeners: new Set(),
  }
  sessions.set(record.id, record)
}
```

### Pattern 7: Lazy outputBuffer Load
**What:** `GET /sessions/:id/output` already returns `record.outputBuffer`. For post-restart closed sessions, `outputBuffer` is empty (not loaded at startup to save memory). Load from SQLite on first request.
**When to use:** In the `/output` route handler when `record.status === 'closed' && record.outputBuffer.length === 0`.

```typescript
// In GET /sessions/:id/output route:
if (record.outputBuffer.length === 0 && record.status === 'closed') {
  const chunks = db.prepare(
    'SELECT data FROM output_chunks WHERE session_id = ? ORDER BY seq ASC'
  ).all(record.id) as { data: string }[]
  record.outputBuffer = chunks.map(c => c.data)
}
reply.send(record.outputBuffer)
```

### Pattern 8: Prune Query
**What:** Keep only the 100 most recently created sessions. Delete the rest (cascades to output_chunks via ON DELETE CASCADE).
**When to use:** On startup and after each `create()`.

```typescript
const pruneOldSessions = db.prepare(`
  DELETE FROM sessions
  WHERE id NOT IN (
    SELECT id FROM sessions ORDER BY created_at DESC LIMIT 100
  )
`)
pruneOldSessions.run()
```

### Pattern 9: SIGTERM Flush Hook Placement
**What:** In `apps/api/src/index.ts`, modify the `close-with-grace` handler to flush all active sessions before `killAll()`.
**When to use:** In the existing shutdown path, before `app.sessions.killAll()`.

```typescript
// apps/api/src/index.ts — existing file
const closeListeners = closeWithGrace({ delay: 3000 }, async ({ err }) => {
  if (err) app.log.error(err)
  // PHASE 7 ADDITION: flush all active session outputBuffers to SQLite
  app.sessions.flushAll()  // synchronous better-sqlite3 transaction — completes within grace window
  app.sessions.killAll()
  await app.close()
})
```

The 3000ms grace window is sufficient — `better-sqlite3` synchronous writes for up to 100 sessions × 2000 chunks = 200,000 inserts complete in ~200ms in WAL mode.

### Anti-Patterns to Avoid
- **Parsing conversation ID from PTY output:** Fragile, ANSI-contaminated, race-condition-prone. Use `--session-id <uuid>` at spawn time instead.
- **Opening multiple Database connections:** better-sqlite3 is not thread-safe. One connection, main thread only.
- **Individual inserts in a loop (no transaction):** 10x slower. Use `db.transaction()` for bulk chunk flush.
- **Loading all outputBuffer at startup:** Memory waste. Load lazily only when `/output` is requested.
- **Using `INSERT OR REPLACE` for chunks:** Drops and re-inserts the row, resetting AUTOINCREMENT. Use explicit DELETE + INSERT in a transaction.
- **Async wrapper around better-sqlite3:** Defeats its design. Its synchronous API is safe in Node.js event loop for typical row counts.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| SQLite connection + queries | Custom file I/O or JSON file store | better-sqlite3 | WAL, transactions, ACID, concurrent reads |
| Bulk insert performance | Manual batching logic | `db.transaction()` wrapper | Automatic rollback, 10-50x faster than individual inserts |
| Schema initialization | Runtime migration runner | `CREATE TABLE IF NOT EXISTS` for v1, add library when v2 needed | Single schema version; over-engineering for one table |
| Session ID for Claude resume | Regex on PTY ANSI output | `--session-id <uuid>` CLI flag | Verified by official docs; no parsing needed |
| Graceful shutdown sequencing | Custom SIGTERM listener | Existing `close-with-grace` + add flush before killAll | Already handles 3000ms grace period and error forwarding |

**Key insight:** The `--session-id` flag eliminates the hardest problem in D-07 (extracting conversation ID from PTY output). The session ID is set by the caller at spawn time, not discovered after the fact.

---

## Common Pitfalls

### Pitfall 1: Native Module Not in pnpm.onlyBuiltDependencies
**What goes wrong:** `better-sqlite3` fails to load `.node` binding at runtime: `Cannot find module '...better_sqlite3.node'`
**Why it happens:** pnpm v10 requires native addon packages to be listed in `onlyBuiltDependencies` so their `install` scripts run. The project already handles this for `node-pty`.
**How to avoid:** Add `"better-sqlite3"` to `pnpm.onlyBuiltDependencies` in root `package.json`.
**Warning signs:** `Error: The module '...better_sqlite3.node' was compiled against a different Node.js version` or `Cannot find module` at server start.

### Pitfall 2: better-sqlite3 Not in tsup externals
**What goes wrong:** tsup bundles `better-sqlite3` into the ESM output, causing `require()` calls in an ESM context that throw at runtime.
**Why it happens:** same pattern as `ws`, `@fastify/websocket` — CJS/native modules must be external in tsup ESM output.
**How to avoid:** Add `'better-sqlite3'` to `external` array in `apps/api/tsup.config.ts`.
**Warning signs:** `Dynamic require of "path" is not supported` or `ReferenceError: require is not defined`.

### Pitfall 3: Writing to a Closed PTY on Restart
**What goes wrong:** `record.pty.write()` called on a session loaded from SQLite that has `pty: null` — throws with `Cannot read properties of null`.
**Why it happens:** Persisted sessions loaded at startup have no live PTY. Existing routes call `record.pty.write()` through the WS handler.
**How to avoid:** Guard all PTY write/resize operations: `if (record.status === 'closed' || !record.pty) return`. Already partially guarded via status checks; add null guard.
**Warning signs:** Server crashes with null-access error on WebSocket connection to a closed session.

### Pitfall 4: Double Chunk Flush
**What goes wrong:** Session closes (onExit fires → flushChunks), then SIGTERM also calls flushAll() → second flush for same session inserts duplicate chunks.
**Why it happens:** Both flush paths fire for sessions that closed naturally before server shutdown.
**How to avoid:** In `flushChunks()`, use DELETE + INSERT in a transaction (Pattern 4 above) — idempotent. Or track a `flushedToDb: boolean` flag on SessionRecord.
**Warning signs:** History modal shows doubled output after server restart.

### Pitfall 5: killAll() Hard-Deletes from Map Before Flush
**What goes wrong:** Current `killAll()` calls `sessions.delete(id)` which removes records. If flush happens after delete, there's nothing to flush.
**Why it happens:** CONTEXT.md notes this: `killAll()` currently hard-deletes — must be updated to flush to SQLite before deleting.
**How to avoid:** Call `flushAll()` before the `sessions.delete(id)` loop in `killAll()`.
**Warning signs:** All session history lost on graceful shutdown.

### Pitfall 6: Flags JSON Roundtrip
**What goes wrong:** `flags` stored as `'["--dangerously-skip-permissions"]'` but read back as string, not parsed → `reopen()` passes a string as flags array → PTY spawn fails.
**Why it happens:** `JSON.stringify(flags)` on write but forgetting `JSON.parse` on read.
**How to avoid:** Always `JSON.parse(row.flags)` when constructing SessionRecord from a SQLite row.
**Warning signs:** PTY spawn error: `spawn ENOENT` or unexpected flag string passed as single argument.

---

## Code Examples

Verified patterns from official sources:

### Database Initialization (db.ts)
```typescript
// Source: https://github.com/WiseLibs/better-sqlite3/blob/master/docs/api.md
import Database from 'better-sqlite3'
import path from 'path'

const DB_PATH = path.join(process.env.DATA_DIR ?? process.cwd(), 'sessions.db')

let _db: Database.Database | null = null

export function getDb(): Database.Database {
  if (_db) return _db
  _db = new Database(DB_PATH)
  _db.pragma('journal_mode = WAL')
  _db.pragma('synchronous = NORMAL')
  _db.pragma('busy_timeout = 5000')
  _db.pragma('foreign_keys = ON')  // enforce ON DELETE CASCADE
  initSchema(_db)
  return _db
}

function initSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id              TEXT PRIMARY KEY,
      name            TEXT NOT NULL,
      cwd             TEXT NOT NULL,
      flags           TEXT NOT NULL DEFAULT '[]',
      status          TEXT NOT NULL DEFAULT 'closed',
      conversation_id TEXT,
      created_at      TEXT NOT NULL,
      last_active_at  TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS output_chunks (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
      seq        INTEGER NOT NULL,
      data       TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_chunks_session ON output_chunks(session_id, seq);
  `)
}
```

### Session Store Data-Access Object (session-store.ts)
```typescript
// Source: https://github.com/WiseLibs/better-sqlite3/blob/master/docs/api.md
import type Database from 'better-sqlite3'

const CHUNK_CAP = 10_000

export class SessionStore {
  private upsertStmt: Database.Statement
  private flushStmt: Database.Statement
  private insertChunkStmt: Database.Statement
  private pruneStmt: Database.Statement
  private loadAllStmt: Database.Statement
  private loadChunksStmt: Database.Statement

  constructor(private db: Database.Database) {
    this.upsertStmt = db.prepare(`
      INSERT INTO sessions (id, name, cwd, flags, status, conversation_id, created_at, last_active_at)
      VALUES (@id, @name, @cwd, @flags, @status, @conversationId, @createdAt, @lastActiveAt)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        status = excluded.status,
        conversation_id = excluded.conversation_id,
        last_active_at = excluded.last_active_at
    `)
    this.flushStmt = db.prepare('DELETE FROM output_chunks WHERE session_id = ?')
    this.insertChunkStmt = db.prepare(
      'INSERT INTO output_chunks (session_id, seq, data) VALUES (?, ?, ?)'
    )
    this.pruneStmt = db.prepare(`
      DELETE FROM sessions
      WHERE id NOT IN (SELECT id FROM sessions ORDER BY created_at DESC LIMIT 100)
    `)
    this.loadAllStmt = db.prepare('SELECT * FROM sessions ORDER BY created_at DESC')
    this.loadChunksStmt = db.prepare(
      'SELECT data FROM output_chunks WHERE session_id = ? ORDER BY seq ASC'
    )
  }

  upsert(record: SessionUpsertData): void {
    this.upsertStmt.run(record)
  }

  flushChunks(sessionId: string, chunks: string[]): void {
    const doFlush = this.db.transaction(() => {
      this.flushStmt.run(sessionId)
      // Respect 10,000 cap — take last CHUNK_CAP if buffer overflows
      const toFlush = chunks.length > CHUNK_CAP
        ? chunks.slice(chunks.length - CHUNK_CAP)
        : chunks
      toFlush.forEach((data, i) => this.insertChunkStmt.run(sessionId, i, data))
    })
    doFlush()
  }

  loadAll(): SessionRow[] {
    return this.loadAllStmt.all() as SessionRow[]
  }

  loadChunks(sessionId: string): string[] {
    const rows = this.loadChunksStmt.all(sessionId) as { data: string }[]
    return rows.map(r => r.data)
  }

  prune(): void {
    this.pruneStmt.run()
  }
}
```

### `--session-id` and `--resume` Spawn Pattern
```typescript
// Source: Official Claude Code CLI reference https://code.claude.com/docs/en/cli-reference
// --session-id <uuid>  Use a specific session ID for the conversation (must be a valid UUID)
// --resume <value>     Resume a conversation by session ID or name

// On CREATE: pre-assign UUID so we know conversationId immediately
const conversationId = randomUUID()
pty.spawn('claude', ['--session-id', conversationId, ...flags], { cwd, ... })

// On REOPEN: use --resume to restore Claude's context
pty.spawn('claude', ['--resume', conversationId, ...flags], { cwd, ... })
```

### SessionInfo Type Extension (packages/types/src/index.ts)
```typescript
export interface SessionInfo {
  id: string
  name: string
  cwd: string
  status: SessionStatus
  createdAt: string
  lastActiveAt: string
  conversationId?: string   // ADD: needed for reopen UI flow (optional — null for sessions created before Phase 7)
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Extract conversation ID by parsing PTY ANSI output | Supply `--session-id <uuid>` at spawn time | Claude Code CLI (current, confirmed 2026-03-27) | Eliminates regex fragility; ID is known before first byte arrives |
| sqlite3 (async callback-based) | better-sqlite3 (synchronous) | ~2020 | Faster, simpler, better TypeScript support |
| Manual PRAGMA strings | `db.pragma()` method | better-sqlite3 v7+ | Safer — returns result object, auto-parses |

**Deprecated/outdated:**
- `sqlite3` npm package: Still maintained but better-sqlite3 is the community standard for synchronous Node.js SQLite in 2025.
- `node-sqlite3` (kriasoft wrapper): Adds async API on top of sqlite3; unnecessary complexity vs. better-sqlite3.

---

## Open Questions

1. **Where should `sessions.db` be stored?**
   - What we know: `process.cwd()` resolves to repo root when running `node dist/index.js`; this puts the file in the workspace root.
   - What's unclear: Should it live in `apps/api/` or at workspace root? Is it gitignored?
   - Recommendation: Store at `apps/api/sessions.db`, add `apps/api/sessions.db` to `.gitignore`. Or use `DATA_DIR` env var defaulting to `apps/api/`.

2. **outputBuffer for the history modal: is it populated at startup or lazily?**
   - What we know: Loading 100 sessions × 2000-10000 chunks at startup = up to 1M string loads; potentially slow.
   - Recommendation: Lazy load in `GET /sessions/:id/output` handler. Already documented in Pattern 7. No open question, just flag for implementation.

3. **Flag: `flushedToDb` on SessionRecord vs. idempotent flush?**
   - What we know: Both approaches work. Idempotent flush (DELETE + INSERT) is simpler; flag avoids redundant writes.
   - Recommendation: Use idempotent flush for simplicity. Add `flushedToDb` flag only if profiling shows repeated SIGTERM flushes are slow (extremely unlikely for a local personal tool).

---

## Validation Architecture

> `workflow.nyquist_validation` is `true` in `.planning/config.json` — section required.

### Test Framework
| Property | Value |
|----------|-------|
| Framework | vitest v4.1.0 |
| Config file | `apps/api/vitest.config.ts` |
| Quick run command | `pnpm --filter @workspace/api test` |
| Full suite command | `pnpm --filter @workspace/api test` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| PERSIST-01 | Session metadata upserted to SQLite on create, status change, name change | unit | `pnpm --filter @workspace/api test -- --reporter=verbose session-store` | ❌ Wave 0 |
| PERSIST-01 | outputBuffer flushed to output_chunks on session close | unit | `pnpm --filter @workspace/api test -- --reporter=verbose session-store` | ❌ Wave 0 |
| PERSIST-01 | SIGTERM path calls flushAll before killAll | unit | `pnpm --filter @workspace/api test -- --reporter=verbose session-manager` | ❌ Wave 0 (extend existing) |
| PERSIST-02 | Persisted sessions loaded as closed on startup (Map populated from SQLite rows) | unit | `pnpm --filter @workspace/api test -- --reporter=verbose session-manager` | ❌ Wave 0 (extend existing) |
| PERSIST-02 | GET /sessions returns persisted closed sessions after restart simulation | integration | `pnpm --filter @workspace/api test -- --reporter=verbose sessions` | ❌ Wave 0 (extend existing) |
| PERSIST-03 | reopen() spawns PTY with `--resume <conversationId>` flag | unit | `pnpm --filter @workspace/api test -- --reporter=verbose session-manager` | ❌ Wave 0 (extend existing) |
| PERSIST-03 | POST /sessions/:id/reopen returns updated SessionInfo with new status | integration | `pnpm --filter @workspace/api test -- --reporter=verbose sessions` | ❌ Wave 0 (extend existing) |

### Sampling Rate
- **Per task commit:** `pnpm --filter @workspace/api test`
- **Per wave merge:** `pnpm --filter @workspace/api test`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `apps/api/src/__tests__/session-store.test.ts` — covers PERSIST-01 metadata upsert and chunk flush, using `:memory:` DB
- [ ] Extend `apps/api/src/__tests__/session-manager.test.ts` — startup load from SQLite, flushAll, reopen with --resume flag
- [ ] Extend `apps/api/src/__tests__/sessions.test.ts` — GET /sessions returns closed persisted sessions; POST /reopen
- [ ] Framework install: already present (vitest@4.1.0) — no new install needed
- [ ] Mock pattern for `better-sqlite3`: use `:memory:` database in tests (no mock needed — better-sqlite3 `:memory:` is fast and correct)

---

## Sources

### Primary (HIGH confidence)
- Official Claude Code CLI reference: https://code.claude.com/docs/en/cli-reference — `--session-id` and `--resume` flags verified
- GitHub issue #1335 anthropics/claude-code — confirmed `--session-id` approach; `/status` in-session shows session ID
- better-sqlite3 API docs: https://github.com/WiseLibs/better-sqlite3/blob/master/docs/api.md — Database, prepare, transaction, pragma APIs
- npm registry: better-sqlite3@12.8.0 (2026-03-14), @types/better-sqlite3@7.6.13 — version verified
- Claude session file format: `~/.claude/sessions/<pid>.json` inspected locally — confirms `sessionId` UUID field

### Secondary (MEDIUM confidence)
- https://betterstack.com/community/guides/scaling-nodejs/nodejs-sqlite/ — WAL mode + NORMAL synchronous pragma pattern
- WebSearch: better-sqlite3 ESM import works with `"type": "module"` confirmed by multiple sources + npm page

### Tertiary (LOW confidence)
- None

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — better-sqlite3 v12.8.0 verified on npm registry; Node 22 compatibility confirmed
- Architecture: HIGH — patterns derived from official better-sqlite3 API docs; `--session-id` flag from official CLI reference
- Pitfalls: HIGH — native module pitfalls drawn from existing project patterns (node-pty handling in tsup + pnpm)

**Research date:** 2026-03-27
**Valid until:** 2026-04-27 (better-sqlite3 is stable; Claude CLI flags are stable; 30-day window appropriate)
