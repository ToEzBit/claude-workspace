import { describe, it, expect, vi, beforeEach } from 'vitest'
import { nodePtyMock, mockPtyInstance, resetMockPty, simulateOutput, getSpawnArgs } from './helpers/pty-mock.js'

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

    it('returns a SessionRecord with status "idle"', () => {
      const record = manager.create('/tmp')
      expect(record.status).toBe('idle')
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

    it('keeps session in Map after kill (soft-delete)', () => {
      const record = manager.create('/tmp')
      manager.kill(record.id)
      expect(manager.get(record.id)).toBeDefined()
    })

    it('list() still includes session after kill (soft-delete)', () => {
      const record = manager.create('/tmp')
      manager.kill(record.id)
      const all = manager.list()
      expect(all.find((r) => r.id === record.id)).toBeDefined()
    })

    it('returns false for unknown session ID', () => {
      const result = manager.kill('non-existent-id')
      expect(result).toBe(false)
    })

    it('returns true for already-closed session (soft-delete: record still in Map)', () => {
      const record = manager.create('/tmp')
      manager.kill(record.id) // First kill — sets status to closed, keeps in Map
      const result = manager.kill(record.id) // Second kill — record still in Map, kill again
      expect(result).toBe(true)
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

    it('buffer caps at 2000 entries — oldest items are removed', () => {
      const record = manager.create('/tmp')
      for (let i = 0; i < 2100; i++) {
        simulateOutput(`chunk-${i}`)
      }
      expect(record.outputBuffer.length).toBe(2000)
      // First 100 items should be gone
      expect(record.outputBuffer).not.toContain('chunk-0')
      expect(record.outputBuffer).not.toContain('chunk-99')
      // Last item should be present
      expect(record.outputBuffer).toContain('chunk-2099')
    })
  })

  describe('flags persistence', () => {
    it('stores flags on SessionRecord when provided', () => {
      const record = manager.create('/tmp', undefined, ['--dangerously-skip-permissions'])
      expect(record.flags).toEqual(['--dangerously-skip-permissions'])
    })

    it('defaults flags to empty array when not provided', () => {
      const record = manager.create('/tmp')
      expect(record.flags).toEqual([])
    })

    it('reopen() preserves original flags (included after --resume and --session-id)', () => {
      const flags = ['--dangerously-skip-permissions', '--verbose']
      const record = manager.create('/tmp', undefined, flags)
      manager.kill(record.id)
      // Clear mock call history to isolate reopen's spawn call
      nodePtyMock.spawn.mockClear()
      manager.reopen(record.id)
      // reopen() now prepends --resume <conversationId> --session-id <newId> before user flags
      expect(nodePtyMock.spawn).toHaveBeenCalledWith(
        'claude',
        expect.arrayContaining(['--resume', '--dangerously-skip-permissions', '--verbose']),
        expect.objectContaining({ cwd: '/tmp' })
      )
    })
  })

  describe('toInfo()', () => {
    it('returns SessionInfo without the pty property', () => {
      const record = manager.create('/tmp')
      const info = manager.toInfo(record)
      expect(info).toMatchObject({
        id: record.id,
        cwd: record.cwd,
        status: record.status,
        createdAt: record.createdAt,
        name: record.name,
        lastActiveAt: record.lastActiveAt,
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

describe('SessionManager with SessionStore', () => {
  let manager: InstanceType<typeof SessionManager>
  let mockStore: {
    upsert: ReturnType<typeof vi.fn>
    flushChunks: ReturnType<typeof vi.fn>
    prune: ReturnType<typeof vi.fn>
    loadAll: ReturnType<typeof vi.fn>
    loadChunks: ReturnType<typeof vi.fn>
  }

  beforeEach(() => {
    resetMockPty()
    mockStore = {
      upsert: vi.fn(),
      flushChunks: vi.fn(),
      prune: vi.fn(),
      loadAll: vi.fn().mockReturnValue([]),
      loadChunks: vi.fn().mockReturnValue([]),
    }
    manager = new SessionManager(mockStore as any)
  })

  it('create() passes --session-id <uuid> as first two spawn args', () => {
    manager.create('/tmp')
    const args = getSpawnArgs()
    expect(args[0]).toBe('--session-id')
    expect(args[1]).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('create() stores conversationId on the returned record', () => {
    const record = manager.create('/tmp')
    expect(record.conversationId).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('create() calls store.upsert() after creating session', () => {
    manager.create('/tmp')
    expect(mockStore.upsert).toHaveBeenCalledOnce()
    expect(mockStore.upsert.mock.calls[0][0]).toMatchObject({ status: 'idle' })
  })

  it('create() calls store.prune() after upsert', () => {
    manager.create('/tmp')
    expect(mockStore.prune).toHaveBeenCalledOnce()
  })

  it('onExit calls flushChunks with outputBuffer contents', async () => {
    const record = manager.create('/tmp')
    simulateOutput('some output')
    await new Promise(r => setTimeout(r, 10))
    mockPtyInstance.simulateExit()
    await new Promise(r => setTimeout(r, 10))
    expect(mockStore.flushChunks).toHaveBeenCalledWith(record.id, expect.arrayContaining(['some output']))
  })

  it('kill() calls flushChunks', () => {
    const record = manager.create('/tmp')
    simulateOutput('data')
    manager.kill(record.id)
    expect(mockStore.flushChunks).toHaveBeenCalledWith(record.id, expect.any(Array))
  })

  it('updateName() calls store.upsert with new name', () => {
    const record = manager.create('/tmp')
    mockStore.upsert.mockClear()
    manager.updateName(record.id, 'new name')
    expect(mockStore.upsert.mock.calls[0][0]).toMatchObject({ name: 'new name' })
  })

  it('reopen() passes --resume <conversationId> as first two args to pty.spawn', () => {
    const record = manager.create('/tmp')
    const originalConvId = record.conversationId!
    manager.kill(record.id)
    resetMockPty()
    manager.reopen(record.id)
    const args = getSpawnArgs()
    expect(args[0]).toBe('--resume')
    expect(args[1]).toBe(originalConvId)
  })

  it('flushAll() calls flushChunks for active (non-closed) sessions', () => {
    manager.create('/tmp/a')
    manager.create('/tmp/b')
    mockStore.flushChunks.mockClear()
    manager.flushAll()
    expect(mockStore.flushChunks).toHaveBeenCalledTimes(2)
  })

  it('killAll() calls flushAll before deleting sessions', () => {
    manager.create('/tmp/a')
    mockStore.flushChunks.mockClear()
    manager.killAll()
    expect(mockStore.flushChunks).toHaveBeenCalled()
  })
})
