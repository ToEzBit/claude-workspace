import Fastify from 'fastify'
import cors from '@fastify/cors'
import websocket from '@fastify/websocket'
import { sessionRoutes } from './routes/sessions.js'
import { sessionWsRoutes } from './routes/sessions-ws.js'
import { hookRoutes } from './routes/hooks.js'
import { SessionManager } from './session-manager.js'
import type { SessionRecord } from './session-manager.js'
import { getDb } from './db.js'
import { SessionStore } from './session-store.js'
import type { IPty } from 'node-pty'

export async function buildApp() {
  const app = Fastify({ logger: true })

  const db = getDb()
  const store = new SessionStore(db)
  const sessions = new SessionManager(store)

  // Startup: prune then load persisted sessions as closed records
  store.prune()
  const rows = store.loadAll()
  for (const row of rows) {
    const record: SessionRecord = {
      id: row.id,
      name: row.name,
      cwd: row.cwd,
      flags: JSON.parse(row.flags) as string[],
      conversationId: row.conversation_id ?? undefined,
      status: 'closed',
      createdAt: row.created_at,
      lastActiveAt: row.last_active_at,
      pty: null as unknown as IPty, // No live PTY — routes must guard status before writing
      outputBuffer: [],             // Lazy-loaded by GET /sessions/:id/output on request
      statusListeners: new Set(),
    }
    sessions.loadRecord(record)
  }

  app.decorate('sessions', sessions)

  await app.register(cors, {
    origin: process.env.ALLOWED_ORIGIN ?? 'http://localhost:3000',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  })
  await app.register(websocket)
  await app.register(sessionRoutes)
  await app.register(sessionWsRoutes)
  await app.register(hookRoutes)

  return app
}
