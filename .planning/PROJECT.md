# Claude Code Web Manager

## What This Is

A personal web dashboard for managing multiple Claude Code CLI sessions through the browser. Users can spawn new `claude` CLI processes (each in its own working directory), send and receive messages in real-time via PTY, and monitor session status — all from a single web UI without touching a terminal.

## Core Value

You can control any number of live Claude Code sessions from the browser, with full interactive PTY fidelity — no terminal required.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] Create a new Claude Code session bound to a working directory
- [ ] View a dashboard listing all active/idle/closed sessions with status indicators
- [ ] Select a session and chat with it (send input, stream output in real-time)
- [ ] Close/kill an individual session
- [ ] Session status tracking: idle, working (tool running), waiting for input, closed
- [ ] Real-time output streaming via WebSocket (PTY output → browser)
- [ ] Interactive PTY mode — supports approve/deny tool calls, multi-turn conversation

### Out of Scope

- Authentication / multi-user access — personal tool, no auth needed
- File browser or editor — not part of this tool's scope
- Mobile-optimized UI — desktop web only for now

## Context

- **Runtime**: Node.js (for node-pty native module support)
- **Frontend**: Next.js + shadcn/ui (TypeScript)
- **Backend**: Fastify + node-pty + @fastify/websocket (TypeScript, separate server)
- **PTY layer**: node-pty spawns `claude` CLI processes; each session has its own PTY
- **Communication**: WebSocket for bidirectional real-time streaming between backend and browser
- **Personal use**: single-user, no auth, runs locally or on a private server

## Constraints

- **Tech Stack**: TypeScript/JavaScript throughout — both frontend (Next.js) and backend (Fastify)
- **PTY**: Must use interactive PTY mode (not `--print`) to support multi-turn conversation and tool approval
- **Compatibility**: node-pty requires native compilation — Node.js environment only (not edge/serverless)
- **Scope**: Personal tool — no need for auth, rate limiting, or multi-tenancy

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Fastify over NestJS/Hono | NestJS overkill for personal tool; Hono's WebSocket+PTY ecosystem less mature | — Pending |
| Interactive PTY over --print mode | Need multi-turn conversation and tool call approval | — Pending |
| Separate backend process (not Next.js API routes) | API routes not suitable for long-running PTY processes and WebSocket | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd:transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd:complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-03-22 after initialization*
