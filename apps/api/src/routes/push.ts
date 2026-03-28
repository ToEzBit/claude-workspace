import type { FastifyPluginAsync } from 'fastify'

interface SubscribeBody {
  endpoint: string
  keys: { p256dh: string; auth: string }
}

interface UnsubscribeBody {
  endpoint: string
}

export const pushRoutes: FastifyPluginAsync = async (app) => {
  // GET /push/vapid-public-key — returns the VAPID public key for frontend subscription
  app.get('/push/vapid-public-key', async (_req, reply) => {
    const key = app.pushService.getVapidPublicKey()
    if (!key) return reply.status(503).send({ error: 'Push not initialized' })
    reply.send({ publicKey: key })
  })

  // POST /push/subscribe — store a push subscription
  app.post<{ Body: SubscribeBody }>('/push/subscribe', async (req, reply) => {
    const { endpoint, keys } = req.body
    if (!endpoint || !keys?.p256dh || !keys?.auth) {
      return reply.status(400).send({ error: 'Missing endpoint or keys' })
    }
    app.pushSubscriptionStore.upsert(endpoint, keys.p256dh, keys.auth)
    console.log(`[push] subscription saved → ${endpoint.slice(0, 60)}...`)
    reply.status(201).send({ ok: true })
  })

  // DELETE /push/subscribe — remove a push subscription
  app.delete<{ Body: UnsubscribeBody }>('/push/subscribe', async (req, reply) => {
    const { endpoint } = req.body
    if (!endpoint) return reply.status(400).send({ error: 'Missing endpoint' })
    app.pushSubscriptionStore.deleteByEndpoint(endpoint)
    reply.send({ ok: true })
  })
}
