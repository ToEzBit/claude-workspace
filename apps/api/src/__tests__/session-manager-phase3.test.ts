import { describe, it, expect, vi, beforeEach } from 'vitest'
import { nodePtyMock, mockPtyInstance, resetMockPty, simulateOutput, simulateExit } from './helpers/pty-mock.js'

// Mock node-pty before importing SessionManager
vi.mock('node-pty', () => nodePtyMock)

// Import after mock is set up
const { SessionManager } = await import('../session-manager.js')

describe('SessionManager Phase 3', () => {
  let manager: InstanceType<typeof SessionManager>

  beforeEach(() => {
    resetMockPty()
    manager = new SessionManager()
  })

  describe('create() with name', () => {
    it('defaults name to last cwd path segment', () => {
      const record = manager.create('/tmp/foo')
      expect(record.name).toBe('foo')
    })

    it('uses explicit name when provided', () => {
      const record = manager.create('/tmp/foo', 'My Session')
      expect(record.name).toBe('My Session')
    })

    it('handles trailing slash in cwd gracefully', () => {
      const record = manager.create('/tmp/foo/')
      expect(record.name).toBe('foo')
    })

    it('handles bare root cwd fallback', () => {
      const record = manager.create('/')
      expect(record.name).toBeDefined()
      expect(typeof record.name).toBe('string')
    })
  })

  describe('4-state status machine', () => {
    it('starts with status "idle" after create', () => {
      const record = manager.create('/tmp')
      expect(record.status).toBe('idle')
    })

    it('transitions to "working" when PTY data arrives', () => {
      const record = manager.create('/tmp')
      simulateOutput('hello')
      expect(record.status).toBe('working')
    })

    it('transitions back to "idle" after IDLE_DEBOUNCE_MS with no data', async () => {
      const record = manager.create('/tmp')
      simulateOutput('hello')
      expect(record.status).toBe('working')
      // Wait longer than IDLE_DEBOUNCE_MS (1500ms)
      await new Promise((resolve) => setTimeout(resolve, 1600))
      expect(record.status).toBe('idle')
    }, 3000)

    it('stays "working" if data keeps arriving', async () => {
      const record = manager.create('/tmp')
      simulateOutput('chunk 1')
      await new Promise((resolve) => setTimeout(resolve, 500))
      simulateOutput('chunk 2')
      await new Promise((resolve) => setTimeout(resolve, 500))
      simulateOutput('chunk 3')
      // Only 500ms since last data — not yet debounced
      expect(record.status).toBe('working')
    }, 3000)

    it('transitions to "closed" on PTY exit', () => {
      const record = manager.create('/tmp')
      simulateExit(0)
      expect(record.status).toBe('closed')
    })
  })

  describe('setStatus()', () => {
    it('changes status and notifies listeners', () => {
      const record = manager.create('/tmp')
      const listener = vi.fn()
      record.statusListeners.add(listener)
      manager.setStatus(record, 'working')
      expect(record.status).toBe('working')
      expect(listener).toHaveBeenCalledWith('working')
    })

    it('accepts session ID string instead of record', () => {
      const record = manager.create('/tmp')
      manager.setStatus(record.id, 'working')
      expect(record.status).toBe('working')
    })

    it('does not fire listener if status unchanged', () => {
      const record = manager.create('/tmp')
      const listener = vi.fn()
      record.statusListeners.add(listener)
      manager.setStatus(record, 'idle') // already idle
      expect(listener).not.toHaveBeenCalled()
    })

    it('does nothing for unknown session ID', () => {
      expect(() => manager.setStatus('non-existent', 'working')).not.toThrow()
    })
  })

  describe('statusListeners', () => {
    it('record has empty statusListeners set on create', () => {
      const record = manager.create('/tmp')
      expect(record.statusListeners).toBeDefined()
      expect(record.statusListeners.size).toBe(0)
    })

    it('can register multiple listeners', () => {
      const record = manager.create('/tmp')
      const l1 = vi.fn()
      const l2 = vi.fn()
      record.statusListeners.add(l1)
      record.statusListeners.add(l2)
      manager.setStatus(record, 'working')
      expect(l1).toHaveBeenCalledWith('working')
      expect(l2).toHaveBeenCalledWith('working')
    })

    it('can remove a listener', () => {
      const record = manager.create('/tmp')
      const listener = vi.fn()
      record.statusListeners.add(listener)
      record.statusListeners.delete(listener)
      manager.setStatus(record, 'working')
      expect(listener).not.toHaveBeenCalled()
    })
  })

  describe('soft-delete via kill()', () => {
    it('sets status to "closed" after kill', () => {
      const record = manager.create('/tmp')
      manager.kill(record.id)
      expect(record.status).toBe('closed')
    })

    it('get(id) still returns the record after kill (soft-delete)', () => {
      const record = manager.create('/tmp')
      manager.kill(record.id)
      const retrieved = manager.get(record.id)
      expect(retrieved).toBeDefined()
      expect(retrieved?.id).toBe(record.id)
    })

    it('list() still includes closed records after kill', () => {
      const record = manager.create('/tmp')
      manager.kill(record.id)
      const all = manager.list()
      expect(all.length).toBeGreaterThan(0)
      expect(all.find((r) => r.id === record.id)).toBeDefined()
    })

    it('returns false for unknown session ID', () => {
      expect(manager.kill('non-existent-id')).toBe(false)
    })
  })

  describe('buffer retention after kill', () => {
    it('outputBuffer is preserved after soft-delete', () => {
      const record = manager.create('/tmp')
      simulateOutput('important output')
      manager.kill(record.id)
      expect(record.outputBuffer).toContain('important output')
    })
  })

  describe('ring buffer max 2000', () => {
    it('caps at 2000 entries — oldest items are removed', () => {
      const record = manager.create('/tmp')
      for (let i = 0; i < 2001; i++) {
        simulateOutput(`chunk-${i}`)
      }
      expect(record.outputBuffer.length).toBe(2000)
      // First item should be gone
      expect(record.outputBuffer).not.toContain('chunk-0')
      // Last item should be present
      expect(record.outputBuffer).toContain('chunk-2000')
    })
  })

  describe('lastActiveAt', () => {
    it('initializes lastActiveAt as ISO8601 string', () => {
      const record = manager.create('/tmp')
      expect(typeof record.lastActiveAt).toBe('string')
      expect(new Date(record.lastActiveAt).toISOString()).toBe(record.lastActiveAt)
    })

    it('updates lastActiveAt when PTY data arrives', async () => {
      const record = manager.create('/tmp')
      const before = record.lastActiveAt
      await new Promise((resolve) => setTimeout(resolve, 5))
      simulateOutput('data')
      expect(record.lastActiveAt).not.toBe(before)
    })
  })

  describe('updateName()', () => {
    it('updates the session name and returns true', () => {
      const record = manager.create('/tmp/project')
      const result = manager.updateName(record.id, 'Renamed Session')
      expect(result).toBe(true)
      expect(record.name).toBe('Renamed Session')
    })

    it('returns false for unknown session ID', () => {
      expect(manager.updateName('non-existent', 'Name')).toBe(false)
    })
  })

  describe('toInfo()', () => {
    it('returns extended SessionInfo with name and lastActiveAt', () => {
      const record = manager.create('/tmp/myproject')
      const info = manager.toInfo(record)
      expect(info).toMatchObject({
        id: record.id,
        name: 'myproject',
        cwd: '/tmp/myproject',
        status: 'idle',
        createdAt: record.createdAt,
        lastActiveAt: record.lastActiveAt,
      })
    })

    it('does not include pty or outputBuffer in SessionInfo', () => {
      const record = manager.create('/tmp')
      const info = manager.toInfo(record)
      expect(info).not.toHaveProperty('pty')
      expect(info).not.toHaveProperty('outputBuffer')
    })
  })
})
