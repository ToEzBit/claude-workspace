import { vi, type Mock } from 'vitest'
import type { IPty } from 'node-pty'

// State shared across mock instances — reset via resetMockPty()
// Supports multiple onData and onExit listeners (separate sessions and listeners per session)
let onDataCallbacks: Array<(data: string) => void> = []
let onExitCallbacks: Array<(e: { exitCode: number; signal?: number }) => void> = []

type MockPtyInstance = {
  pid: number
  process: string
  cols: number
  rows: number
  handleFlowControl: boolean
  write: Mock<(data: string) => void>
  resize: Mock<(cols: number, rows: number) => void>
  kill: Mock<(signal?: string) => void>
  pause: Mock<() => void>
  resume: Mock<() => void>
  onData: Mock<(callback: (data: string) => void) => { dispose: () => void }>
  onExit: Mock<(callback: (e: { exitCode: number; signal?: number }) => void) => { dispose: () => void }>
  on: Mock<() => void>
  off: Mock<() => void>
  emit: Mock<() => void>
  addListener: Mock<() => void>
  removeListener: Mock<() => void>
  removeAllListeners: Mock<() => void>
  listeners: Mock<() => unknown[]>
  rawListeners: Mock<() => unknown[]>
  listenerCount: Mock<() => number>
  eventNames: Mock<() => unknown[]>
  getMaxListeners: Mock<() => number>
  setMaxListeners: Mock<() => void>
  once: Mock<() => void>
  prependListener: Mock<() => void>
  prependOnceListener: Mock<() => void>
  simulateExit: (exitCode?: number) => void
}

// spawnArgs captures the most recent args passed to pty.spawn() — reset in resetMockPty()
// Access via getSpawnArgs() to get the current value (avoids ESM live-binding issues in Vitest)
let _spawnArgs: string[] = []
export function getSpawnArgs(): string[] { return _spawnArgs }

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const mockPtyInstance: MockPtyInstance = {
  pid: 12345,
  process: 'claude',
  cols: 80,
  rows: 24,
  handleFlowControl: false,
  simulateExit: (exitCode = 0) => {
    for (const cb of onExitCallbacks) {
      cb({ exitCode })
    }
  },
  write: vi.fn<(data: string) => void>(),
  resize: vi.fn<(cols: number, rows: number) => void>(),
  kill: vi.fn<(signal?: string) => void>((signal?: string) => {
    // Trigger all onExit callbacks when kill is called
    for (const cb of onExitCallbacks) {
      cb({ exitCode: 0, signal: signal === 'SIGKILL' ? 9 : 15 })
    }
  }),
  pause: vi.fn(),
  resume: vi.fn(),
  onData: vi.fn<(callback: (data: string) => void) => { dispose: () => void }>((callback) => {
    onDataCallbacks.push(callback)
    const dispose = vi.fn(() => {
      onDataCallbacks = onDataCallbacks.filter((cb) => cb !== callback)
    })
    return { dispose }
  }),
  onExit: vi.fn<(callback: (e: { exitCode: number; signal?: number }) => void) => { dispose: () => void }>((callback) => {
    onExitCallbacks.push(callback)
    const dispose = vi.fn(() => {
      onExitCallbacks = onExitCallbacks.filter((cb) => cb !== callback)
    })
    return { dispose }
  }),
  on: vi.fn(),
  off: vi.fn(),
  emit: vi.fn(),
  addListener: vi.fn(),
  removeListener: vi.fn(),
  removeAllListeners: vi.fn(),
  listeners: vi.fn(() => []),
  rawListeners: vi.fn(() => []),
  listenerCount: vi.fn(() => 0),
  eventNames: vi.fn(() => []),
  getMaxListeners: vi.fn(() => 10),
  setMaxListeners: vi.fn(),
  once: vi.fn(),
  prependListener: vi.fn(),
  prependOnceListener: vi.fn(),
} satisfies Partial<IPty> & MockPtyInstance as MockPtyInstance

// Helper: simulate PTY producing output — fires all registered data listeners
export function simulateOutput(data: string): void {
  for (const cb of onDataCallbacks) {
    cb(data)
  }
}

// Helper: simulate PTY process exit — fires all registered exit listeners
export function simulateExit(exitCode: number): void {
  for (const cb of onExitCallbacks) {
    cb({ exitCode })
  }
}

// Helper: reset all mock state between tests
export function resetMockPty(): void {
  onDataCallbacks = []
  onExitCallbacks = []
  _spawnArgs = []
  vi.clearAllMocks()
  // Re-set kill to trigger all callbacks after clear
  mockPtyInstance.kill.mockImplementation((signal?: string) => {
    for (const cb of onExitCallbacks) {
      cb({ exitCode: 0, signal: signal === 'SIGKILL' ? 9 : 15 })
    }
  })
  // Re-set onData to multi-listener implementation after clear
  mockPtyInstance.onData.mockImplementation((callback: (data: string) => void) => {
    onDataCallbacks.push(callback)
    const dispose = vi.fn(() => {
      onDataCallbacks = onDataCallbacks.filter((cb) => cb !== callback)
    })
    return { dispose }
  })
  // Re-set onExit to multi-listener implementation after clear
  mockPtyInstance.onExit.mockImplementation((callback: (e: { exitCode: number; signal?: number }) => void) => {
    onExitCallbacks.push(callback)
    const dispose = vi.fn(() => {
      onExitCallbacks = onExitCallbacks.filter((cb) => cb !== callback)
    })
    return { dispose }
  })
  // Re-set spawn to capture args
  nodePtyMock.spawn.mockImplementation((_cmd: string, args: string[]) => {
    _spawnArgs = args
    return mockPtyInstance
  })
}

// The mock factory for vi.mock('node-pty')
export const nodePtyMock: { spawn: Mock<(cmd: string, args: string[], opts: unknown) => MockPtyInstance> } = {
  spawn: vi.fn((_cmd: string, args: string[]) => {
    _spawnArgs = args
    return mockPtyInstance
  }),
}
