import { defineConfig } from 'tsup'

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  target: 'node22',
  // Externalize ALL node_modules — only bundle own source code.
  // ws and @fastify/websocket are CJS-only packages; if tsup bundles them
  // into an ESM output they emit dynamic require() calls for Node built-ins
  // (e.g. require('events')) which throw at runtime in ESM context.
  // node-pty requires native .node bindings and must always be external.
  external: ['node-pty', 'ws', '@fastify/websocket', 'fastify', 'close-with-grace', 'better-sqlite3', 'web-push'],
  clean: true,
})
