---
phase: 01-foundation
plan: 01
subsystem: infra
tags: [pnpm, turborepo, typescript, fastify, next.js, node-pty, tsup, monorepo]

# Dependency graph
requires: []
provides:
  - pnpm + Turborepo 2.x monorepo with apps/api, apps/web, packages/types
  - Shared TypeScript types: SessionInfo, ServerMessage, ClientMessage, ApiError
  - apps/api scaffold with Fastify, @fastify/websocket, node-pty (native compiled)
  - apps/web Next.js 16.2.1 stub with app router layout and placeholder page
  - turbo build pipeline: packages/types -> apps/api + apps/web in parallel
  - tsup ESM build for Fastify backend with node-pty as external
affects:
  - 01-02-api-server
  - 01-03-session-manager
  - all subsequent plans

# Tech tracking
tech-stack:
  added:
    - pnpm@10.32.1 workspaces
    - turbo@2.8.20
    - typescript@5.x (root + per-package)
    - fastify@^5.8.2
    - "@fastify/websocket@^11.2.0"
    - node-pty@^1.1.0 (native compiled)
    - close-with-grace@^2.5.0
    - tsup@^8.5.1
    - next@^16.2.1
    - react@^19
    - vitest@^4.1.0
  patterns:
    - pnpm workspace:^ protocol for cross-package deps
    - tsup ESM build with external native modules
    - turbo build dependsOn ^build for correct ordering
    - tsconfig.base.json extended per-package
    - packages/types exports TypeScript source directly (no compile step needed)

key-files:
  created:
    - pnpm-workspace.yaml
    - package.json
    - turbo.json
    - tsconfig.base.json
    - .gitignore
    - .npmrc
    - pnpm-lock.yaml
    - packages/types/package.json
    - packages/types/tsconfig.json
    - packages/types/src/index.ts
    - apps/api/package.json
    - apps/api/tsconfig.json
    - apps/api/tsup.config.ts
    - apps/api/src/index.ts
    - apps/web/package.json
    - apps/web/tsconfig.json
    - apps/web/next.config.ts
    - apps/web/src/app/layout.tsx
    - apps/web/src/app/page.tsx
  modified: []

key-decisions:
  - "pnpm onlyBuiltDependencies added for node-pty, esbuild, sharp to enable native compilation in pnpm v10"
  - "apps/web tsconfig.json omits rootDir to allow .next/types/**/*.ts inclusion without TypeScript errors"
  - "packages/types exports ./src/index.ts directly (no build step) — both apps import source at dev time"

patterns-established:
  - "tsup with external: ['node-pty'] — never bundle native modules"
  - "turbo.json uses 'tasks' key (not 'pipeline') for Turborepo 2.x"
  - "apps/web tsconfig overrides module/moduleResolution to ESNext/bundler for Next.js compatibility"

requirements-completed: [SESS-01, SESS-02]

# Metrics
duration: 3min
completed: 2026-03-24
---

# Phase 1 Plan 1: Monorepo Scaffold Summary

**pnpm + Turborepo monorepo scaffolded with Fastify API stub, Next.js web stub, and shared TypeScript types — turbo build and node-pty native compilation verified**

## Performance

- **Duration:** ~3 min
- **Started:** 2026-03-24T05:03:02Z
- **Completed:** 2026-03-24T05:05:47Z
- **Tasks:** 2
- **Files modified:** 19

## Accomplishments
- Full monorepo structure: apps/api, apps/web, packages/types under pnpm workspaces + Turborepo 2.x
- Shared type definitions (SessionInfo, ServerMessage, ClientMessage, ApiError) in packages/types, importable by both apps
- node-pty 1.1.0 native compilation succeeded on macOS (Darwin 25.3.0, Node 24.13.0) — no fallback needed
- `turbo build` succeeds for all 3 packages: packages/types, apps/api (tsup ESM), apps/web (Next.js 16.2.1)

## Task Commits

Each task was committed atomically:

1. **Task 1: Create monorepo root config and packages/types** - `afe98b3` (feat)
2. **Task 2: Create apps/api and apps/web scaffolds, install dependencies, verify build** - `3f41ebd` (feat)

**Plan metadata:** (docs commit — see below)

## Files Created/Modified
- `pnpm-workspace.yaml` - Workspace declarations for apps/* and packages/*
- `package.json` - Root with turbo scripts and pnpm onlyBuiltDependencies
- `turbo.json` - Build/dev/test pipeline with "tasks" key (Turborepo 2.x)
- `tsconfig.base.json` - Shared TypeScript config: Node16 module, strict, declarations
- `.gitignore` - Standard node_modules/dist/.next/.turbo entries
- `.npmrc` - ignore-scripts=false for build compatibility
- `pnpm-lock.yaml` - Lockfile with all resolved dependencies
- `packages/types/src/index.ts` - SessionInfo, ServerMessage, ClientMessage, ApiError types
- `apps/api/tsup.config.ts` - tsup ESM build config with node-pty as external
- `apps/api/src/index.ts` - Placeholder importing @workspace/types for type validation
- `apps/web/src/app/layout.tsx` - Root layout with metadata
- `apps/web/src/app/page.tsx` - Placeholder home page

## Decisions Made
- Added `pnpm.onlyBuiltDependencies` to root package.json for node-pty, esbuild, sharp — required by pnpm v10 security model to allow native build scripts
- Removed `rootDir: "src"` from apps/web tsconfig to allow `.next/types/**/*.ts` inclusion without "not under rootDir" TypeScript error

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed apps/web tsconfig rootDir conflict with .next types**
- **Found during:** Task 2 (build verification)
- **Issue:** `apps/web/tsconfig.json` had `rootDir: "src"` but also included `.next/types/**/*.ts`, causing TypeScript error: "File is not under rootDir"
- **Fix:** Removed `rootDir` from apps/web tsconfig.json compilerOptions, matching standard Next.js tsconfig pattern
- **Files modified:** apps/web/tsconfig.json
- **Verification:** `turbo build` exits 0 with TypeScript passing for all packages
- **Committed in:** 3f41ebd (Task 2 commit)

**2. [Rule 3 - Blocking] Added pnpm onlyBuiltDependencies to enable node-pty native compilation**
- **Found during:** Task 2 (pnpm install)
- **Issue:** pnpm v10 security model silently ignored node-pty build scripts ("Ignored build scripts: esbuild, node-pty, sharp"), preventing native compilation
- **Fix:** Added `"pnpm": { "onlyBuiltDependencies": ["esbuild", "node-pty", "sharp"] }` to root package.json; added .npmrc with ignore-scripts=false
- **Files modified:** package.json, .npmrc
- **Verification:** Re-ran pnpm install — node-pty compiled successfully; `node -e "require('node-pty')"` exits 0 from apps/api context
- **Committed in:** 3f41ebd (Task 2 commit)

---

**Total deviations:** 2 auto-fixed (1 bug, 1 blocking)
**Impact on plan:** Both required for build correctness. No scope creep.

## Issues Encountered
- pnpm v10 introduced a security model requiring explicit opt-in for packages running install scripts. Documentation and plan templates should note `onlyBuiltDependencies` for native module projects.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Monorepo structure is complete. Plan 02 can add Fastify server logic to apps/api/src/ without any restructuring.
- node-pty native compilation confirmed working — Plan 02 can use it immediately.
- @workspace/types importable from both apps — no friction for Plan 02 type imports.
- Known: Next.js warns about workspace root inference ("multiple lockfiles"). Can be silenced in Plan 02 by adding `turbopack.root` to next.config.ts if desired.

---
*Phase: 01-foundation*
*Completed: 2026-03-24*
