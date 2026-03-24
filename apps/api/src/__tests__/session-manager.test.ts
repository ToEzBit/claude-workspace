import { describe, it, expect, vi, beforeEach } from 'vitest'
import { nodePtyMock, mockPtyInstance, resetMockPty } from './helpers/pty-mock.js'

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
    it('calls pty.kill("SIGTERM") and sets status to "closed"', () => {
      const record = manager.create('/tmp')
      const killed = manager.kill(record.id)
      expect(killed).toBe(true)
      expect(mockPtyInstance.kill).toHaveBeenCalledWith('SIGTERM')
      expect(record.status).toBe('closed')
    })

    it('returns false for unknown session ID', () => {
      const result = manager.kill('non-existent-id')
      expect(result).toBe(false)
    })

    it('returns false for already-closed session', () => {
      const record = manager.create('/tmp')
      manager.kill(record.id) // First kill
      const result = manager.kill(record.id) // Second kill — already closed
      expect(result).toBe(false)
    })
  })

  describe('killAll()', () => {
    it('kills all running sessions', () => {
      manager.create('/tmp/a')
      manager.create('/tmp/b')
      manager.killAll()
      const sessions = manager.list()
      expect(sessions.every((s) => s.status === 'closed')).toBe(true)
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
  })
})
