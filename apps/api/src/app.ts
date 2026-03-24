import Fastify from 'fastify'
import websocket from '@fastify/websocket'
import { sessionRoutes } from './routes/sessions.js'
import { sessionWsRoutes } from './routes/sessions-ws.js'
import { SessionManager } from './session-manager.js'

export async function buildApp() {
  const app = Fastify({ logger: true })
  const sessions = new SessionManager()

  app.decorate('sessions', sessions)

  await app.register(websocket)
  await app.register(sessionRoutes)
  await app.register(sessionWsRoutes)

  return app
}
