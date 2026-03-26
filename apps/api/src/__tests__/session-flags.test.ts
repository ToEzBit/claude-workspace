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

  it('passes --dangerously-skip-permissions to pty.spawn args', () => {
    manager.create('/tmp', undefined, ['--dangerously-skip-permissions'])
    expect(nodePtyMock.spawn).toHaveBeenCalledWith(
      'claude',
      ['--dangerously-skip-permissions'],
      expect.objectContaining({ cwd: '/tmp' })
    )
  })

  it('passes multiple flags to pty.spawn args', () => {
    manager.create('/tmp', undefined, ['--verbose', '--model', 'claude-opus-4-5'])
    expect(nodePtyMock.spawn).toHaveBeenCalledWith(
      'claude',
      ['--verbose', '--model', 'claude-opus-4-5'],
      expect.objectContaining({ cwd: '/tmp' })
    )
  })

  it('passes empty array to pty.spawn args when flags omitted (backward compatible)', () => {
    manager.create('/tmp')
    expect(nodePtyMock.spawn).toHaveBeenCalledWith(
      'claude',
      [],
      expect.objectContaining({ cwd: '/tmp' })
    )
  })

  it('passes empty array to pty.spawn args when flags is empty array', () => {
    manager.create('/tmp', undefined, [])
    expect(nodePtyMock.spawn).toHaveBeenCalledWith(
      'claude',
      [],
      expect.objectContaining({ cwd: '/tmp' })
    )
  })
})
