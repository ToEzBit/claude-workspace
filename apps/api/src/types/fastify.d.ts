import type { SessionManager } from '../session-manager.js'

declare module 'fastify' {
  interface FastifyInstance {
    sessions: SessionManager
  }
}
