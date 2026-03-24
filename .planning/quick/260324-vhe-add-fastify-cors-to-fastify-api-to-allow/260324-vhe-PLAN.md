---
phase: quick
plan: 260324-vhe
type: execute
wave: 1
depends_on: []
files_modified:
  - apps/api/package.json
  - apps/api/src/app.ts
autonomous: true
requirements: [QUICK-CORS]
must_haves:
  truths:
    - "Fastify API accepts requests from http://localhost:3000 without CORS error"
    - "Browser fetch/WebSocket from Next.js frontend reaches the API successfully"
  artifacts:
    - path: "apps/api/src/app.ts"
      provides: "@fastify/cors registered before routes"
      contains: "import cors"
  key_links:
    - from: "apps/api/src/app.ts"
      to: "origin: http://localhost:3000"
      via: "@fastify/cors options"
      pattern: "localhost:3000"
---

<objective>
Register @fastify/cors in the Fastify backend so the Next.js frontend at localhost:3000 can make HTTP and WebSocket requests without browser CORS errors.

Purpose: Phase 02 (terminal-pane) requires the browser UI to call Fastify API endpoints. Without CORS headers the browser blocks all cross-origin requests.
Output: @fastify/cors installed and registered in apps/api/src/app.ts with origin set to http://localhost:3000.
</objective>

<execution_context>
@~/.claude/get-shit-done/workflows/execute-plan.md
@~/.claude/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/STATE.md
@apps/api/src/app.ts
</context>

<tasks>

<task type="auto">
  <name>Task 1: Install @fastify/cors and register in app.ts</name>
  <files>apps/api/package.json, apps/api/src/app.ts</files>
  <action>
    1. In the monorepo root run: pnpm --filter @workspace/api add @fastify/cors
    2. In apps/api/src/app.ts:
       - Add import: `import cors from '@fastify/cors'`
       - Register the plugin BEFORE websocket and route plugins:
         ```typescript
         await app.register(cors, {
           origin: 'http://localhost:3000',
           methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
         })
         ```
    Register order must be: cors -> websocket -> routes (cors must be first so its hooks apply to all routes).
  </action>
  <verify>
    <automated>cd /Users/toezbit/Documents/Project/workspace && pnpm --filter @workspace/api exec tsc --noEmit</automated>
  </verify>
  <done>TypeScript compiles without errors; @fastify/cors appears in apps/api/package.json dependencies; cors is registered before other plugins in app.ts</done>
</task>

</tasks>

<verification>
After task completes, start the API server and verify CORS headers:

```bash
# Terminal 1
pnpm --filter @workspace/api dev

# Terminal 2
curl -i -X OPTIONS http://localhost:3001/api/sessions \
  -H "Origin: http://localhost:3000" \
  -H "Access-Control-Request-Method: GET"
# Expected: response includes Access-Control-Allow-Origin: http://localhost:3000
```
</verification>

<success_criteria>
- curl OPTIONS request to Fastify returns `Access-Control-Allow-Origin: http://localhost:3000`
- TypeScript compilation passes with no errors
- No existing tests broken
</success_criteria>

<output>
After completion, create `.planning/quick/260324-vhe-add-fastify-cors-to-fastify-api-to-allow/260324-vhe-SUMMARY.md`
</output>
