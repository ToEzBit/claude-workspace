import { describe, it, expect, beforeEach } from 'vitest'
import { openDb } from '../db.js'
import { PushSubscriptionStore } from '../push-subscription-store.js'

describe('PushSubscriptionStore', () => {
  let store: PushSubscriptionStore

  beforeEach(() => {
    const db = openDb(':memory:')
    store = new PushSubscriptionStore(db)
  })

  describe('upsert() and loadAll()', () => {
    it('stores endpoint + keys.p256dh + keys.auth; loadAll() returns it', () => {
      store.upsert('https://push.example.com/endpoint1', 'p256dh-key-abc', 'auth-key-xyz')
      const rows = store.loadAll()
      expect(rows).toHaveLength(1)
      expect(rows[0].endpoint).toBe('https://push.example.com/endpoint1')
      expect(rows[0].p256dh).toBe('p256dh-key-abc')
      expect(rows[0].auth).toBe('auth-key-xyz')
    })

    it('upsert same endpoint overwrites — no duplicate rows', () => {
      store.upsert('https://push.example.com/endpoint1', 'p256dh-original', 'auth-original')
      store.upsert('https://push.example.com/endpoint1', 'p256dh-updated', 'auth-updated')
      const rows = store.loadAll()
      expect(rows).toHaveLength(1)
      expect(rows[0].p256dh).toBe('p256dh-updated')
      expect(rows[0].auth).toBe('auth-updated')
    })
  })

  describe('deleteByEndpoint()', () => {
    it('removes subscription; loadAll() returns empty', () => {
      store.upsert('https://push.example.com/endpoint1', 'p256dh-key', 'auth-key')
      store.deleteByEndpoint('https://push.example.com/endpoint1')
      expect(store.loadAll()).toHaveLength(0)
    })
  })

  describe('getConfig()', () => {
    it('returns null for non-existent key', () => {
      expect(store.getConfig('nonexistent_key')).toBeNull()
    })
  })

  describe('setConfig() and getConfig()', () => {
    it('stores key-value pair; getConfig retrieves it', () => {
      store.setConfig('vapid_public_key', 'BPubKeyValue123')
      expect(store.getConfig('vapid_public_key')).toBe('BPubKeyValue123')
    })

    it('setConfig with existing key does NOT overwrite (INSERT OR IGNORE)', () => {
      store.setConfig('vapid_public_key', 'original-key')
      store.setConfig('vapid_public_key', 'new-key')
      expect(store.getConfig('vapid_public_key')).toBe('original-key')
    })
  })
})
