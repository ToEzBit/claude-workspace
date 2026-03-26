import { describe, it, expect, vi, beforeEach } from 'vitest'
import { nodePtyMock, mockPtyInstance, resetMockPty, simulateOutput } from './helpers/pty-mock.js'

// Mock node-pty before importing SessionManager
vi.mock('node-pty', () => nodePtyMock)

// Import after mock is set up
const { SessionManager } = await import('../session-manager.js')

describe('approval detection', () => {
  let manager: InstanceType<typeof SessionManager>

  beforeEach(() => {
    resetMockPty()
    manager = new SessionManager()
  })

  it('Test 1: transitions to "waiting for input" when PTY output contains both ╭ and ❯ Yes in the same chunk', () => {
    const record = manager.create('/tmp')
    simulateOutput('some text\n╭──────────────────────────────────╮\n│ ❯ Yes                             │\n╰──────────────────────────────────╯\n')
    expect(record.status).toBe('waiting for input')
  })

  it('Test 2: does NOT transition to "waiting for input" when PTY output contains ╭ alone (no ❯ Yes)', () => {
    const record = manager.create('/tmp')
    simulateOutput('some output ╭ without approval\n')
    expect(record.status).not.toBe('waiting for input')
    expect(record.status).toBe('working')
  })

  it('Test 3: does NOT transition to "waiting for input" when PTY output contains ❯ Yes alone (no ╭)', () => {
    const record = manager.create('/tmp')
    simulateOutput('  ❯ Yes this is just some text\n')
    expect(record.status).not.toBe('waiting for input')
    expect(record.status).toBe('working')
  })

  it('Test 4: after "waiting for input" is set, subsequent PTY output transitions status back to "working"', async () => {
    const record = manager.create('/tmp')
    // Trigger waiting for input
    simulateOutput('╭──────────────────────────────────╮\n│ ❯ Yes                             │\n')
    expect(record.status).toBe('waiting for input')
    // Simulate approval response output (resumes output)
    simulateOutput('Running tool...\n')
    expect(record.status).toBe('working')
  })

  it('Test 5: pattern detection works when ╭ and ❯ Yes arrive across multiple consecutive chunks', () => {
    const record = manager.create('/tmp')
    simulateOutput('some output ╭\n')
    // After first chunk alone, should not be waiting
    expect(record.status).not.toBe('waiting for input')
    // Second chunk brings ❯ Yes — accumulated buffer should match
    simulateOutput('  ❯ Yes\n')
    expect(record.status).toBe('waiting for input')
  })
})
