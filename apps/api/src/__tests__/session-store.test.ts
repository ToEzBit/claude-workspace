import { describe, it, expect, beforeEach } from 'vitest'
import { openDb } from '../db.js'
import { SessionStore } from '../session-store.js'
import type { SessionUpsertData } from '../session-store.js'

function makeSession(overrides: Partial<SessionUpsertData> = {}): SessionUpsertData {
  return {
    id: 'test-id-1',
    name: 'test session',
    cwd: '/tmp',
    flags: '[]',
    status: 'idle',
    conversationId: null,
    createdAt: new Date().toISOString(),
    lastActiveAt: new Date().toISOString(),
    ...overrides,
  }
}

describe('SessionStore', () => {
  let store: SessionStore

  beforeEach(() => {
    const db = openDb(':memory:')
    store = new SessionStore(db)
  })

  describe('upsert()', () => {
    it('inserts a new session row', () => {
      store.upsert(makeSession({ id: 'abc-1' }))
      const rows = store.loadAll()
      expect(rows).toHaveLength(1)
      expect(rows[0].id).toBe('abc-1')
    })

    it('updates name/status/last_active_at on conflict — no duplicate rows', () => {
      const now = new Date().toISOString()
      store.upsert(makeSession({ id: 'abc-2', name: 'original', status: 'idle' }))
      store.upsert(makeSession({ id: 'abc-2', name: 'updated', status: 'closed', lastActiveAt: now }))
      const rows = store.loadAll()
      expect(rows).toHaveLength(1)
      expect(rows[0].name).toBe('updated')
      expect(rows[0].status).toBe('closed')
      expect(rows[0].last_active_at).toBe(now)
    })

    it('stores conversationId as conversation_id column', () => {
      const uuid = '11111111-1111-1111-1111-111111111111'
      store.upsert(makeSession({ id: 'abc-3', conversationId: uuid }))
      const rows = store.loadAll()
      expect(rows[0].conversation_id).toBe(uuid)
    })
  })

  describe('flushChunks()', () => {
    beforeEach(() => {
      store.upsert(makeSession({ id: 'sess-1' }))
    })

    it('inserts chunks with sequential seq values', () => {
      store.flushChunks('sess-1', ['a', 'b', 'c'])
      expect(store.loadChunks('sess-1')).toEqual(['a', 'b', 'c'])
    })

    it('is idempotent — second flush replaces first', () => {
      store.flushChunks('sess-1', ['a', 'b'])
      store.flushChunks('sess-1', ['x', 'y', 'z'])
      expect(store.loadChunks('sess-1')).toEqual(['x', 'y', 'z'])
    })

    it('enforces 10,000 chunk cap — keeps last 10,000 when over', () => {
      const chunks = Array.from({ length: 10_005 }, (_, i) => `chunk-${i}`)
      store.flushChunks('sess-1', chunks)
      const loaded = store.loadChunks('sess-1')
      expect(loaded).toHaveLength(10_000)
      // Last 10,000 means starting at index 5
      expect(loaded[0]).toBe('chunk-5')
      expect(loaded[9_999]).toBe('chunk-10004')
    })
  })

  describe('loadChunks()', () => {
    it('returns [] when session has no chunks', () => {
      store.upsert(makeSession({ id: 'empty-sess' }))
      expect(store.loadChunks('empty-sess')).toEqual([])
    })

    it('returns chunks in seq order', () => {
      store.upsert(makeSession({ id: 'ordered-sess' }))
      store.flushChunks('ordered-sess', ['first', 'second', 'third'])
      expect(store.loadChunks('ordered-sess')).toEqual(['first', 'second', 'third'])
    })
  })

  describe('prune()', () => {
    it('is a no-op when session count is <= 100', () => {
      for (let i = 0; i < 5; i++) {
        store.upsert(makeSession({ id: `sess-${i}`, createdAt: new Date(Date.now() + i * 1000).toISOString() }))
      }
      store.prune()
      expect(store.loadAll()).toHaveLength(5)
    })

    it('deletes oldest sessions when count exceeds 100', () => {
      for (let i = 0; i < 105; i++) {
        store.upsert(makeSession({
          id: `sess-${String(i).padStart(3, '0')}`,
          createdAt: new Date(Date.now() + i * 1000).toISOString(),
        }))
      }
      store.prune()
      const remaining = store.loadAll()
      expect(remaining).toHaveLength(100)
      // Most recent should be sess-104 through sess-005
      const ids = remaining.map(r => r.id)
      expect(ids).toContain('sess-104')
      expect(ids).not.toContain('sess-000')
      expect(ids).not.toContain('sess-004')
    })
  })
})
