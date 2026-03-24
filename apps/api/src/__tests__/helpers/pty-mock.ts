import { vi } from 'vitest'

// State shared across mock instances — reset via resetMockPty()
let onDataCallback: ((data: string) => void) | null = null
let onExitCallback: ((e: { exitCode: number; signal?: number }) => void) | null = null

export const mockPtyInstance = {
  pid: 12345,
  process: 'claude',
  cols: 80,
  rows: 24,
  handleFlowControl: false,
  write: vi.fn<[string], void>(),
  resize: vi.fn<[number, number], void>(),
  kill: vi.fn<[string?], void>((signal?: string) => {
    // Trigger onExit callback when kill is called
    if (onExitCallback) {
      onExitCallback({ exitCode: 0, signal: signal === 'SIGKILL' ? 9 : 15 })
    }
  }),
  pause: vi.fn(),
  resume: vi.fn(),
  onData: vi.fn<[(data: string) => void], { dispose: () => void }>((callback) => {
    onDataCallback = callback
    return { dispose: vi.fn(() => { onDataCallback = null }) }
  }),
  onExit: vi.fn<[(e: { exitCode: number; signal?: number }) => void], { dispose: () => void }>((callback) => {
    onExitCallback = callback
    return { dispose: vi.fn(() => { onExitCallback = null }) }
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

// Helper: simulate PTY producing output
export function simulateOutput(data: string): void {
  if (onDataCallback) {
    onDataCallback(data)
  }
}

// Helper: simulate PTY process exit
export function simulateExit(exitCode: number): void {
  if (onExitCallback) {
    onExitCallback({ exitCode })
  }
}

// Helper: reset all mock state between tests
export function resetMockPty(): void {
  onDataCallback = null
  onExitCallback = null
  vi.clearAllMocks()
  // Re-set kill to trigger callback after clear
  mockPtyInstance.kill.mockImplementation((signal?: string) => {
    if (onExitCallback) {
      onExitCallback({ exitCode: 0, signal: signal === 'SIGKILL' ? 9 : 15 })
    }
  })
}

// The mock factory for vi.mock('node-pty')
export const nodePtyMock = {
  spawn: vi.fn(() => mockPtyInstance),
}
