import Fastify from 'fastify'
import cors from '@fastify/cors'
import websocket from '@fastify/websocket'
import { sessionRoutes } from './routes/sessions.js'
import { sessionWsRoutes } from './routes/sessions-ws.js'
import { hookRoutes } from './routes/hooks.js'
import { SessionManager } from './session-manager.js'

export async function buildApp() {
  const app = Fastify({ logger: true })
  const sessions = new SessionManager()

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
