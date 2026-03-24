import { describe, it, expect, vi, beforeEach } from 'vitest'
import { nodePtyMock, mockPtyInstance, resetMockPty, simulateOutput } from './helpers/pty-mock.js'

// Mock node-pty before importing SessionManager
vi.mock('node-pty', () => nodePtyMock)

// Import after mock is set up
const { SessionManager } = await import('../session-manager.js')

describe('SessionManager', () => {
  let manager: InstanceType<typeof SessionManager>

  beforeEach(() => {
    resetMockPty()
    manager = new SessionManager()
  })

  describe('create()', () => {
    it('returns a SessionRecord with UUID id', () => {
      const record = manager.create('/tmp')
      expect(record.id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
      )
    })

    it('returns a SessionRecord with matching cwd', () => {
      const record = manager.create('/home/user/project')
      expect(record.cwd).toBe('/home/user/project')
    })

    it('returns a SessionRecord with status "running"', () => {
      const record = manager.create('/tmp')
      expect(record.status).toBe('running')
    })

    it('returns a SessionRecord with ISO8601 createdAt', () => {
      const record = manager.create('/tmp')
      expect(() => new Date(record.createdAt)).not.toThrow()
      expect(new Date(record.createdAt).toISOString()).toBe(record.createdAt)
    })

    it('stores the session so get(id) returns it', () => {
      const record = manager.create('/tmp')
      const retrieved = manager.get(record.id)
      expect(retrieved).toBeDefined()
      expect(retrieved?.id).toBe(record.id)
    })
  })

  describe('list()', () => {
    it('returns all created sessions', () => {
      manager.create('/tmp/a')
      manager.create('/tmp/b')
      manager.create('/tmp/c')
      const sessions = manager.list()
      expect(sessions).toHaveLength(3)
    })

    it('returns empty array when no sessions exist', () => {
      expect(manager.list()).toEqual([])
    })
  })

  describe('kill()', () => {
    it('calls pty.kill("SIGTERM") and returns true', () => {
      const record = manager.create('/tmp')
      const killed = manager.kill(record.id)
      expect(killed).toBe(true)
      expect(mockPtyInstance.kill).toHaveBeenCalledWith('SIGTERM')
    })

    it('removes session from Map after kill', () => {
      const record = manager.create('/tmp')
      manager.kill(record.id)
      expect(manager.get(record.id)).toBeUndefined()
    })

    it('list() returns empty after kill', () => {
      const record = manager.create('/tmp')
      manager.kill(record.id)
      expect(manager.list()).toEqual([])
    })

    it('returns false for unknown session ID', () => {
      const result = manager.kill('non-existent-id')
      expect(result).toBe(false)
    })

    it('returns false for already-closed session', () => {
      const record = manager.create('/tmp')
      manager.kill(record.id) // First kill
      const result = manager.kill(record.id) // Second kill — record deleted, get() returns undefined
      expect(result).toBe(false)
    })
  })

  describe('killAll()', () => {
    it('kills all running sessions and list() returns []', () => {
      manager.create('/tmp/a')
      manager.create('/tmp/b')
      manager.killAll()
      expect(manager.list()).toEqual([])
    })
  })

  describe('outputBuffer', () => {
    it('create() returns record with outputBuffer: []', () => {
      const record = manager.create('/tmp')
      expect(record.outputBuffer).toEqual([])
    })

    it('simulateOutput populates outputBuffer', () => {
      const record = manager.create('/tmp')
      simulateOutput('hello')
      expect(record.outputBuffer).toContain('hello')
    })

    it('buffer caps at 500 entries — oldest items are removed', () => {
      const record = manager.create('/tmp')
      for (let i = 0; i < 600; i++) {
        simulateOutput(`chunk-${i}`)
      }
      expect(record.outputBuffer.length).toBe(500)
      // First 100 items (chunk-0 to chunk-99) should be gone
      expect(record.outputBuffer).not.toContain('chunk-0')
      expect(record.outputBuffer).not.toContain('chunk-99')
      // Last item should be present
      expect(record.outputBuffer).toContain('chunk-599')
    })
  })

  describe('toInfo()', () => {
    it('returns SessionInfo without the pty property', () => {
      const record = manager.create('/tmp')
      const info = manager.toInfo(record)
      expect(info).toEqual({
        id: record.id,
        cwd: record.cwd,
        status: record.status,
        createdAt: record.createdAt,
      })
      expect(info).not.toHaveProperty('pty')
    })

    it('does not include outputBuffer in SessionInfo', () => {
      const record = manager.create('/tmp')
      const info = manager.toInfo(record)
      expect(info).not.toHaveProperty('outputBuffer')
    })
  })
})
