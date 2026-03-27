import { describe, it, expect, vi, beforeEach } from 'vitest'
import { nodePtyMock, mockPtyInstance, resetMockPty } from './helpers/pty-mock.js'

// Mock node-pty before importing SessionManager
vi.mock('node-pty', () => nodePtyMock)

// Import after mock is set up
const { SessionManager } = await import('../session-manager.js')

describe('SessionManager — CLI flags passthrough', () => {
  let manager: InstanceType<typeof SessionManager>

  beforeEach(() => {
    resetMockPty()
    manager = new SessionManager()
  })

  it('passes --dangerously-skip-permissions to pty.spawn args (after --session-id <uuid>)', () => {
    manager.create('/tmp', undefined, ['--dangerously-skip-permissions'])
    expect(nodePtyMock.spawn).toHaveBeenCalledWith(
      'claude',
      expect.arrayContaining(['--session-id', '--dangerously-skip-permissions']),
      expect.objectContaining({ cwd: '/tmp' })
    )
  })

  it('passes multiple flags to pty.spawn args (after --session-id <uuid>)', () => {
    manager.create('/tmp', undefined, ['--verbose', '--model', 'claude-opus-4-5'])
    expect(nodePtyMock.spawn).toHaveBeenCalledWith(
      'claude',
      expect.arrayContaining(['--session-id', '--verbose', '--model', 'claude-opus-4-5']),
      expect.objectContaining({ cwd: '/tmp' })
    )
  })

  it('passes only --session-id <uuid> when no user flags supplied (backward compatible)', () => {
    manager.create('/tmp')
    const call = nodePtyMock.spawn.mock.calls[0]
    expect(call[0]).toBe('claude')
    expect(call[1][0]).toBe('--session-id')
    expect(call[1][1]).toMatch(/^[0-9a-f-]{36}$/)
    expect(call[1].length).toBe(2)
    expect(call[2]).toMatchObject({ cwd: '/tmp' })
  })

  it('passes only --session-id <uuid> when flags is empty array', () => {
    manager.create('/tmp', undefined, [])
    const call = nodePtyMock.spawn.mock.calls[0]
    expect(call[0]).toBe('claude')
    expect(call[1][0]).toBe('--session-id')
    expect(call[1][1]).toMatch(/^[0-9a-f-]{36}$/)
    expect(call[1].length).toBe(2)
    expect(call[2]).toMatchObject({ cwd: '/tmp' })
  })
})
