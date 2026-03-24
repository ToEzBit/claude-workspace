---
status: resolved
trigger: "API server fails to start with Dynamic require of 'events' is not supported — ws/CJS modules being bundled into ESM output via tsup"
created: 2026-03-24T00:00:00Z
updated: 2026-03-24T00:01:00Z
---

## Current Focus

hypothesis: CONFIRMED — tsup bundles ws (a CJS-only package) into the ESM output. ws uses dynamic require() for Node built-ins like 'events'. In an ESM context these calls throw because there is no require() at runtime.
test: CONFIRMED via dist/index.js — lines 7-11 show the __require shim that throws "Dynamic require of X is not supported", and the file contains inlined ws source (constants.js, buffer-util.js, etc.)
expecting: fixing tsup.config.ts to add ws and @fastify/websocket to externals will prevent bundling and the error will disappear
next_action: update tsup.config.ts to externalize ws, @fastify/websocket, and all other non-tree-shakeable CJS deps

## Symptoms

expected: pnpm build && pnpm start in apps/api runs the Fastify server successfully
actual: Node.js throws "Dynamic require of 'events' is not supported" at startup
errors: |
  Error: Dynamic require of "events" is not supported
      at file:///Users/toezbit/Documents/Project/workspace/apps/api/dist/index.js:11:9
      at ../../node_modules/.pnpm/ws@8.20.0/node_modules/ws/lib/websocket.js
      at __require2 (file:///Users/toezbit/Documents/Project/workspace/apps/api/dist/index.js:14:50)
      at ../../node_modules/.pnpm/ws@8.20.0/node_modules/ws/lib/stream.js
reproduction: cd apps/api && pnpm build && pnpm start
started: after Phase 2 execution (02-01, 02-02 plans) added WebSocket support to the Fastify backend

## Eliminated

(none yet)

## Evidence

- timestamp: 2026-03-24T00:01:00Z
  checked: apps/api/tsup.config.ts
  found: format is 'esm', only external is 'node-pty'. ws and @fastify/websocket are NOT in externals.
  implication: tsup bundles ws source inline. ws is pure CJS and uses dynamic require() for Node built-ins.

- timestamp: 2026-03-24T00:01:00Z
  checked: apps/api/dist/index.js lines 7-14
  found: tsup emitted a __require shim that throws "Dynamic require of X is not supported" when called in ESM context, followed by inlined ws/lib/constants.js, ws/lib/buffer-util.js, etc.
  implication: The error in the stack trace is exactly this shim being invoked by the inlined ws code when it calls require('events').

- timestamp: 2026-03-24T00:01:00Z
  checked: apps/api/package.json
  found: "type": "module" — package is ESM-first. ws@8.20.0 is a devDependency (used in tests) but @fastify/websocket@^11.2.0 is a runtime dep that pulls in ws as its own dependency.
  implication: ws ends up being bundled transitively through @fastify/websocket. Both must be externalized.

- timestamp: 2026-03-24T00:02:00Z
  checked: @fastify/websocket and ws package.json "type" fields
  found: @fastify/websocket is "type": "commonjs"; ws has no "type" field (defaults to CJS). Neither ships native ESM.
  implication: When tsup bundles either of these into ESM output, their internal require() calls for Node built-ins become unsupported dynamic require() calls.

- timestamp: 2026-03-24T00:03:00Z
  checked: build output after fix (dist/index.js — 184 lines)
  found: No __require shim, no inlined ws source. All deps appear as proper ESM import statements. Bundle is 4.63 KB (was hundreds of KB with ws inlined).
  implication: Fix confirmed structurally.

- timestamp: 2026-03-24T00:03:00Z
  checked: live server startup — node dist/index.js + curl http://127.0.0.1:3001/sessions
  found: Server logs "Server listening at http://127.0.0.1:3001", responds to GET /sessions with [], exits cleanly on SIGTERM.
  implication: Original error is gone. Server starts and handles requests correctly.

## Resolution

root_cause: tsup.config.ts only externalized 'node-pty'. ws (a CJS-only package, no "type":"module") gets bundled inline into the ESM output via its transitive import through @fastify/websocket. At runtime, the inlined ws code calls require('events') — a dynamic require that is forbidden in ESM context. tsup's __require shim (injected for CJS interop) throws "Dynamic require of 'events' is not supported".
fix: Added 'ws', '@fastify/websocket', 'fastify', and 'close-with-grace' to the external array in tsup.config.ts. These packages are all left as proper ESM import statements in the output, resolved at runtime by Node's native CJS interop loader. Only own source code is bundled.
verification: pnpm build produces 4.63 KB dist/index.js with no inlined ws or __require shim. Server starts, responds to GET /sessions with [], and shuts down gracefully. No "Dynamic require" error.
files_changed: [apps/api/tsup.config.ts]
