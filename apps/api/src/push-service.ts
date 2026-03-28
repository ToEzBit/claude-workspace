import webpush from 'web-push'
import type { PushSubscriptionStore } from './push-subscription-store.js'
import type { SessionStatus } from '@workspace/types'

interface PushableRecord {
  id: string
  name: string
  status: SessionStatus
}

export class PushService {
  private vapidPublicKey: string | null = null

  constructor(private subscriptionStore: PushSubscriptionStore) {}

  async initialize(): Promise<void> {
    let publicKey = this.subscriptionStore.getConfig('vapid_public_key')
    let privateKey = this.subscriptionStore.getConfig('vapid_private_key')

    if (!publicKey || !privateKey) {
      const keys = webpush.generateVAPIDKeys()
      this.subscriptionStore.setConfig('vapid_public_key', keys.publicKey)
      this.subscriptionStore.setConfig('vapid_private_key', keys.privateKey)
      publicKey = keys.publicKey
      privateKey = keys.privateKey
    }

    this.vapidPublicKey = publicKey
    webpush.setVapidDetails('mailto:admin@localhost', publicKey, privateKey)
  }

  getVapidPublicKey(): string | null {
    return this.vapidPublicKey
  }

  onStatusChange(record: PushableRecord, previousStatus: SessionStatus, newStatus: SessionStatus): void {
    if (newStatus === 'waiting for input') {
      this.sendPush(record, 'Waiting for input', 'Claude needs your approval to continue.')
    } else if (newStatus === 'idle' && (previousStatus === 'waiting for input' || previousStatus === 'working')) {
      this.sendPush(record, 'Task complete', 'Claude finished and is ready for your next message.')
    } else if (newStatus === 'closed') {
      this.sendPush(record, 'Session closed', 'The session exited unexpectedly.')
    }
  }

  private sendPush(record: PushableRecord, eventLabel: string, body: string): void {
    const subscriptions = this.subscriptionStore.loadAll()
    const title = `${record.name} \u2014 ${eventLabel}`
    const payload = JSON.stringify({ title, body, sessionId: record.id })

    console.log(`[push] ${eventLabel} for "${record.name}" — ${subscriptions.length} subscriber(s)`)

    for (const sub of subscriptions) {
      const pushSub = {
        endpoint: sub.endpoint,
        keys: { p256dh: sub.p256dh, auth: sub.auth },
      }
      webpush.sendNotification(pushSub, payload).then(() => {
        console.log(`[push] sent OK → ${sub.endpoint.slice(0, 60)}...`)
      }).catch((err: unknown) => {
        const statusCode = (err as { statusCode?: number }).statusCode
        console.error(`[push] failed (${statusCode}) → ${sub.endpoint.slice(0, 60)}...`)
        if (statusCode === 404 || statusCode === 410) {
          this.subscriptionStore.deleteByEndpoint(sub.endpoint)
        }
      })
    }
  }
}
