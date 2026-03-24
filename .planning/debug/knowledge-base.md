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
