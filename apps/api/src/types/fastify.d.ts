import type { SessionManager } from '../session-manager.js'
import type { PushService } from '../push-service.js'
import type { PushSubscriptionStore } from '../push-subscription-store.js'

declare module 'fastify' {
  interface FastifyInstance {
    sessions: SessionManager
    pushService: PushService
    pushSubscriptionStore: PushSubscriptionStore
  }
}
