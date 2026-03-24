import { vi } from 'vitest'

// State shared across mock instances — reset via resetMockPty()
// Supports multiple onData and onExit listeners (separate sessions and listeners per session)
let onDataCallbacks: Array<(data: string) => void> = []
let onExitCallbacks: Array<(e: { exitCode: number; signal?: number }) => void> = []

export const mockPtyInstance = {
  pid: 12345,
  process: 'claude',
  cols: 80,
  rows: 24,
  handleFlowControl: false,
  write: vi.fn<[string], void>(),
  resize: vi.fn<[number, number], void>(),
  kill: vi.fn<[string?], void>((signal?: string) => {
    // Trigger all onExit callbacks when kill is called
    for (const cb of onExitCallbacks) {
      cb({ exitCode: 0, signal: signal === 'SIGKILL' ? 9 : 15 })
    }
  }),
  pause: vi.fn(),
  resume: vi.fn(),
  onData: vi.fn<[(data: string) => void], { dispose: () => void }>((callback) => {
    onDataCallbacks.push(callback)
    const dispose = vi.fn(() => {
      onDataCallbacks = onDataCallbacks.filter((cb) => cb !== callback)
    })
    return { dispose }
  }),
  onExit: vi.fn<[(e: { exitCode: number; signal?: number }) => void], { dispose: () => void }>((callback) => {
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
}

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
}

// The mock factory for vi.mock('node-pty')
export const nodePtyMock = {
  spawn: vi.fn(() => mockPtyInstance),
}
