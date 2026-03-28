import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { openDb } from '../db.js'
import { PushSubscriptionStore } from '../push-subscription-store.js'

// Mock web-push before importing PushService
vi.mock('web-push', () => {
  return {
    default: {
      generateVAPIDKeys: vi.fn(() => ({
        publicKey: 'mock-public-key',
        privateKey: 'mock-private-key',
      })),
      setVapidDetails: vi.fn(),
      sendNotification: vi.fn().mockResolvedValue({}),
    },
  }
})

import webpush from 'web-push'
import { PushService } from '../push-service.js'

describe('PushService', () => {
  let store: PushSubscriptionStore
  let service: PushService

  beforeEach(() => {
    const db = openDb(':memory:')
    store = new PushSubscriptionStore(db)
    service = new PushService(store)
    vi.clearAllMocks()
    // Reset mock to default resolved behavior
    ;(webpush.sendNotification as ReturnType<typeof vi.fn>).mockResolvedValue({})
    ;(webpush.generateVAPIDKeys as ReturnType<typeof vi.fn>).mockReturnValue({
      publicKey: 'mock-public-key',
      privateKey: 'mock-private-key',
    })
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  describe('initialize()', () => {
    it('generates VAPID keys via webpush.generateVAPIDKeys() if config table has no keys, stores them, calls setVapidDetails', async () => {
      await service.initialize()

      expect(webpush.generateVAPIDKeys).toHaveBeenCalledOnce()
      expect(store.getConfig('vapid_public_key')).toBe('mock-public-key')
      expect(store.getConfig('vapid_private_key')).toBe('mock-private-key')
      expect(webpush.setVapidDetails).toHaveBeenCalledWith(
        'mailto:admin@localhost',
        'mock-public-key',
        'mock-private-key'
      )
    })

    it('loads existing VAPID keys from config table on second call — does not regenerate', async () => {
      store.setConfig('vapid_public_key', 'existing-public-key')
      store.setConfig('vapid_private_key', 'existing-private-key')

      await service.initialize()

      expect(webpush.generateVAPIDKeys).not.toHaveBeenCalled()
      expect(webpush.setVapidDetails).toHaveBeenCalledWith(
        'mailto:admin@localhost',
        'existing-public-key',
        'existing-private-key'
      )
    })
  })

  describe('onStatusChange()', () => {
    const record = { id: 'sess-1', name: 'My Session', status: 'working' as const }

    beforeEach(async () => {
      await service.initialize()
      store.upsert('https://push.example.com/sub1', 'p256dh-1', 'auth-1')
    })

    it("transition to 'waiting for input' calls sendNotification with title '[session name] -- Waiting for input'", async () => {
      service.onStatusChange(record, 'working', 'waiting for input')

      // Allow microtasks/promise chain to run
      await vi.waitFor(() => {
        expect(webpush.sendNotification).toHaveBeenCalledOnce()
      })

      const [pushSub, payloadStr] = (webpush.sendNotification as ReturnType<typeof vi.fn>).mock.calls[0]
      const payload = JSON.parse(payloadStr as string) as { title: string; body: string; sessionId: string }
      expect(payload.title).toBe('My Session \u2014 Waiting for input')
      expect(payload.body).toBe('Claude needs your approval to continue.')
      expect(payload.sessionId).toBe('sess-1')
      expect(pushSub.endpoint).toBe('https://push.example.com/sub1')
    })

    it("transition to 'idle' with previousStatus='waiting for input' calls sendNotification with title '[session name] -- Task complete'", async () => {
      service.onStatusChange(record, 'waiting for input', 'idle')

      await vi.waitFor(() => {
        expect(webpush.sendNotification).toHaveBeenCalledOnce()
      })

      const [, payloadStr] = (webpush.sendNotification as ReturnType<typeof vi.fn>).mock.calls[0]
      const payload = JSON.parse(payloadStr as string) as { title: string }
      expect(payload.title).toBe('My Session \u2014 Task complete')
    })

    it("transition to 'idle' with previousStatus='working' does NOT call sendNotification (D-14)", async () => {
      service.onStatusChange(record, 'working', 'idle')

      // Small delay to confirm no calls
      await new Promise((resolve) => setTimeout(resolve, 10))
      expect(webpush.sendNotification).not.toHaveBeenCalled()
    })

    it("transition to 'closed' calls sendNotification with title '[session name] -- Session closed'", async () => {
      service.onStatusChange(record, 'working', 'closed')

      await vi.waitFor(() => {
        expect(webpush.sendNotification).toHaveBeenCalledOnce()
      })

      const [, payloadStr] = (webpush.sendNotification as ReturnType<typeof vi.fn>).mock.calls[0]
      const payload = JSON.parse(payloadStr as string) as { title: string }
      expect(payload.title).toBe('My Session \u2014 Session closed')
    })

    it("transition to 'working' does NOT call sendNotification", async () => {
      service.onStatusChange(record, 'idle', 'working')

      await new Promise((resolve) => setTimeout(resolve, 10))
      expect(webpush.sendNotification).not.toHaveBeenCalled()
    })
  })

  describe('sendNotification stale subscription cleanup', () => {
    const record = { id: 'sess-2', name: 'Test Session', status: 'working' as const }

    beforeEach(async () => {
      await service.initialize()
      store.upsert('https://push.example.com/stale', 'p256dh-stale', 'auth-stale')
    })

    it('sendNotification error with statusCode 410 deletes subscription from store (PUSH-06)', async () => {
      const err410 = Object.assign(new Error('Gone'), { statusCode: 410 })
      ;(webpush.sendNotification as ReturnType<typeof vi.fn>).mockRejectedValueOnce(err410)

      service.onStatusChange(record, 'working', 'waiting for input')

      await vi.waitFor(() => {
        expect(store.loadAll()).toHaveLength(0)
      })
    })

    it('sendNotification error with statusCode 404 deletes subscription from store (PUSH-06)', async () => {
      const err404 = Object.assign(new Error('Not Found'), { statusCode: 404 })
      ;(webpush.sendNotification as ReturnType<typeof vi.fn>).mockRejectedValueOnce(err404)

      service.onStatusChange(record, 'working', 'waiting for input')

      await vi.waitFor(() => {
        expect(store.loadAll()).toHaveLength(0)
      })
    })

    it('sendNotification error with statusCode 500 does NOT delete subscription', async () => {
      const err500 = Object.assign(new Error('Server Error'), { statusCode: 500 })
      ;(webpush.sendNotification as ReturnType<typeof vi.fn>).mockRejectedValueOnce(err500)

      service.onStatusChange(record, 'working', 'waiting for input')

      await vi.waitFor(() => {
        expect(webpush.sendNotification).toHaveBeenCalledOnce()
      })
      // Wait a bit for the catch handler
      await new Promise((resolve) => setTimeout(resolve, 20))
      expect(store.loadAll()).toHaveLength(1)
    })
  })
})
