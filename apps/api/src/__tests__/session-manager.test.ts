import { describe, it, expect, vi, beforeEach } from 'vitest'
import { nodePtyMock, mockPtyInstance, resetMockPty, simulateOutput, simulateExit, getSpawnArgs } from './helpers/pty-mock.js'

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

    it('reopen() preserves original flags (included after --resume --fork-session --session-id)', () => {
      const flags = ['--dangerously-skip-permissions', '--verbose']
      const record = manager.create('/tmp', undefined, flags)
      manager.kill(record.id)
      // Clear mock call history to isolate reopen's spawn call
      nodePtyMock.spawn.mockClear()
      manager.reopen(record.id)
      // reopen() prepends --resume <conversationId> --fork-session --session-id <newId> before user flags
      expect(nodePtyMock.spawn).toHaveBeenCalledWith(
        'claude',
        expect.arrayContaining(['--resume', '--fork-session', '--dangerously-skip-permissions', '--verbose']),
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

  it('reopen() passes --resume <conversationId> --fork-session --session-id <newId> to pty.spawn', () => {
    const record = manager.create('/tmp')
    const originalConvId = record.conversationId!
    manager.kill(record.id)
    resetMockPty()
    manager.reopen(record.id)
    const args = getSpawnArgs()
    expect(args[0]).toBe('--resume')
    expect(args[1]).toBe(originalConvId)
    expect(args[2]).toBe('--fork-session')
    expect(args[3]).toBe('--session-id')
    expect(args[4]).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('reopen() triggers fresh spawn when Claude outputs "No conversation found" error', async () => {
    const record = manager.create('/tmp')
    const originalConvId = record.conversationId!
    manager.kill(record.id)
    resetMockPty()
    manager.reopen(record.id)
    const firstAttemptConvId = record.conversationId! // newConversationId from first attempt
    expect(firstAttemptConvId).not.toBe(originalConvId)

    // Simulate Claude CLI emitting the fatal error then exiting
    simulateOutput('No conversation found with session ID: ' + originalConvId)
    simulateExit(0)
    await new Promise(r => setTimeout(r, 10))

    // A fresh spawn should have been issued (pty.spawn called again — total: 2 calls)
    expect(nodePtyMock.spawn).toHaveBeenCalledTimes(2)
    // The fresh spawn should NOT include --resume (no valid conversation to resume)
    const freshArgs = getSpawnArgs()
    expect(freshArgs).not.toContain('--resume')
    expect(freshArgs[0]).toBe('--session-id')
    // Record should have a brand-new conversationId (not the original, not the failed attempt)
    expect(record.conversationId).not.toBe(originalConvId)
    expect(record.conversationId).not.toBe(firstAttemptConvId)
    // Note: status may appear closed in unit tests because the mock PTY fires all accumulated
    // onExit callbacks in one shot (including the fresh spawn's handler). In production, the
    // fresh spawn is a separate process whose exit fires independently after real conversation.
  })

  it('reopen() triggers fresh spawn even when VT init escape sequences precede the "No conversation found" error', async () => {
    // Regression test: terminal init sequences (VT100 escape codes emitted by the PTY before
    // Claude output) must NOT set conversationEstablished=true, otherwise the resumeTargetMissing
    // fallback in onExit is blocked and the user is stuck with a permanently failed reopen.
    const record = manager.create('/tmp')
    const originalConvId = record.conversationId!
    manager.kill(record.id)
    resetMockPty()
    manager.reopen(record.id)
    const firstAttemptConvId = record.conversationId!

    // Simulate VT init sequences arriving before the error (matching production PTY behavior)
    simulateOutput('\x1b[?2004h\x1b[?1004h\x1b[>1u\x1b[>4;2m\x1b[?25l')  // init chunk 0
    simulateOutput('\x1b[>0q\x1b[c')                                        // init chunk 1
    simulateOutput('\x1b[>4m\x1b[<u\x1b[?1004l\x1b[?2004l')               // init chunk 2
    // The actual error with ANSI color codes (matching production output)
    simulateOutput('\x1b[?2026h\x1b[38;2;255;107;128mNo conversation found with session ID: ' + originalConvId + '\x1b[39m\r\n\x1b[?2026l')

    simulateExit(0)
    await new Promise(r => setTimeout(r, 10))

    // A fresh spawn should have been issued despite the init sequences arriving first
    expect(nodePtyMock.spawn).toHaveBeenCalledTimes(2)
    const freshArgs = getSpawnArgs()
    expect(freshArgs).not.toContain('--resume')
    expect(freshArgs[0]).toBe('--session-id')
    expect(record.conversationId).not.toBe(originalConvId)
    expect(record.conversationId).not.toBe(firstAttemptConvId)
  })

  it('reopen() marks session closed on exit if Claude never produced valid output (non-resume failure)', async () => {
    const record = manager.create('/tmp')
    manager.kill(record.id)
    resetMockPty()
    manager.reopen(record.id)
    const newConvId = record.conversationId!
    // Simulate Claude process exiting immediately without any meaningful output (e.g. bad flags)
    simulateExit(1)
    await new Promise(r => setTimeout(r, 10))
    // Session should be closed with the new conversationId (not the original)
    expect(record.status).toBe('closed')
    expect(record.conversationId).toBe(newConvId)
  })

  it('reopen() keeps new conversationId when Claude produces valid output', () => {
    const record = manager.create('/tmp')
    manager.kill(record.id)
    resetMockPty()
    manager.reopen(record.id)
    const newConvId = record.conversationId!
    // Simulate normal Claude output (not an error)
    simulateOutput('Welcome to Claude Code')
    // conversationId should remain the new one assigned by reopen()
    expect(record.conversationId).toBe(newConvId)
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

  describe('loadRecord()', () => {
    it('adds a closed session to the Map so get(id) returns it', () => {
      const record = {
        id: 'loaded-id-1',
        name: 'loaded session',
        cwd: '/tmp',
        flags: [],
        conversationId: 'conv-abc',
        status: 'closed' as const,
        createdAt: new Date().toISOString(),
        lastActiveAt: new Date().toISOString(),
        pty: null as any,
        outputBuffer: [],
        statusListeners: new Set<(s: any) => void>(),
      }
      manager.loadRecord(record)
      expect(manager.get('loaded-id-1')).toBeDefined()
      expect(manager.get('loaded-id-1')?.status).toBe('closed')
    })

    it('loaded session appears in list()', () => {
      const record = {
        id: 'loaded-id-2',
        name: 'loaded session 2',
        cwd: '/var/tmp',
        flags: ['--dangerously-skip-permissions'],
        conversationId: undefined,
        status: 'closed' as const,
        createdAt: new Date().toISOString(),
        lastActiveAt: new Date().toISOString(),
        pty: null as any,
        outputBuffer: [],
        statusListeners: new Set<(s: any) => void>(),
      }
      manager.loadRecord(record)
      const all = manager.list()
      expect(all.find(r => r.id === 'loaded-id-2')).toBeDefined()
    })

    it('does not call store.upsert() (load-only, no DB write)', () => {
      const record = {
        id: 'loaded-id-3',
        name: 'loaded session 3',
        cwd: '/tmp',
        flags: [],
        conversationId: undefined,
        status: 'closed' as const,
        createdAt: new Date().toISOString(),
        lastActiveAt: new Date().toISOString(),
        pty: null as any,
        outputBuffer: [],
        statusListeners: new Set<(s: any) => void>(),
      }
      mockStore.upsert.mockClear()
      manager.loadRecord(record)
      expect(mockStore.upsert).not.toHaveBeenCalled()
    })
  })

  describe('ensureOutputBuffer()', () => {
    it('calls store.loadChunks when record is closed and outputBuffer is empty', () => {
      mockStore.loadChunks.mockReturnValue(['chunk1', 'chunk2'])
      const record = {
        id: 'closed-sess-1',
        name: 'closed',
        cwd: '/tmp',
        flags: [],
        conversationId: undefined,
        status: 'closed' as const,
        createdAt: new Date().toISOString(),
        lastActiveAt: new Date().toISOString(),
        pty: null as any,
        outputBuffer: [],
        statusListeners: new Set<(s: any) => void>(),
      }
      manager.loadRecord(record)
      manager.ensureOutputBuffer('closed-sess-1')
      expect(mockStore.loadChunks).toHaveBeenCalledWith('closed-sess-1')
      expect(manager.get('closed-sess-1')?.outputBuffer).toEqual(['chunk1', 'chunk2'])
    })

    it('does NOT call store.loadChunks when outputBuffer is already populated', () => {
      const liveRecord = manager.create('/tmp')
      liveRecord.outputBuffer = ['existing-chunk']
      mockStore.loadChunks.mockClear()
      manager.ensureOutputBuffer(liveRecord.id)
      expect(mockStore.loadChunks).not.toHaveBeenCalled()
    })

    it('does nothing when id is not in the Map', () => {
      // Should not throw
      expect(() => manager.ensureOutputBuffer('nonexistent-id')).not.toThrow()
    })
  })
})
