# GSD Debug Knowledge Base

Resolved debug sessions. Used by `gsd-debugger` to surface known-pattern hypotheses at the start of new investigations.

---

## api-esm-dynamic-require — tsup bundles CJS ws into ESM output causing dynamic require error
- **Date:** 2026-03-24
- **Error patterns:** Dynamic require, events, ws, ESM, tsup, @fastify/websocket, node-pty, __require
- **Root cause:** tsup.config.ts only externalized 'node-pty'. ws (CJS-only, no "type":"module") gets bundled inline into the ESM output via its transitive import through @fastify/websocket. At runtime the inlined ws code calls require('events') — a dynamic require forbidden in ESM context. tsup's __require shim throws "Dynamic require of 'events' is not supported".
- **Fix:** Added 'ws', '@fastify/websocket', 'fastify', and 'close-with-grace' to the external array in tsup.config.ts so all node_modules are resolved at runtime by Node's native CJS interop loader instead of being bundled inline.
- **Files changed:** apps/api/tsup.config.ts
---

## reopen-session-id-flag-error — --fork-session flag missing and conversationId corrupted on failed reopen
- **Date:** 2026-03-28
- **Error patterns:** --session-id, --fork-session, --resume, reopen, No conversation found, session-id flag, reopen fails, fork-session required
- **Root cause:** Two bugs in reopen(). (1) Claude CLI now requires --fork-session when --session-id is combined with --resume — missing flag caused immediate exit with error. (2) reopen() was writing record.conversationId = newConversationId before the new Claude process confirmed success. Each failed reopen permanently updated the DB with a UUID that had no backing .jsonl file, so every subsequent reopen passed a non-existent ID to --resume and got "No conversation found".
- **Fix:** Added --fork-session to reopen() spawnArgs. Added previousConversationId tracking and a conversationEstablished flag; onData reverts conversationId on "No conversation found" pattern; onExit reverts to previousConversationId if conversationEstablished is still false before persisting to DB.
- **Files changed:** apps/api/src/session-manager.ts, apps/api/src/__tests__/session-manager.test.ts
---

## session-ghost-after-restart — deleted sessions reappear in GET /sessions after API server restart
- **Date:** 2026-03-29
- **Error patterns:** deleted session, reappear, restart, GET /sessions, ghost session, loadAll, status closed
- **Root cause:** SessionManager.kill() and remove() both wrote or left the sessions row in SQLite (kill() upserted status='closed'; remove() only deleted from the in-memory Map). On restart, SessionStore.loadAll() used SELECT * with no status filter and app.ts unconditionally called loadRecord() for every row, re-hydrating all deleted sessions into memory.
- **Fix:** Added SessionStore.delete(id) which deletes output_chunks then sessions row. Wired it into kill() (after flushChunks, replaces the soft-delete comment) and remove() (after this.sessions.delete(id)). Deleted sessions now vanish from DB immediately so loadAll() on restart cannot surface them.
- **Files changed:** apps/api/src/session-store.ts, apps/api/src/session-manager.ts
---
