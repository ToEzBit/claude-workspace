import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import SessionCard from '@/components/SessionCard'
import type { SessionInfo } from '@workspace/types'

// Mock next/navigation
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}))

// Mock store
vi.mock('@/lib/store', () => ({
  default: (selector: any) => selector({
    updateSessionStatus: vi.fn(),
    removeSession: vi.fn(),
  }),
}))

// Mock API
vi.mock('@/lib/api', () => ({
  reopenSession: vi.fn(),
  deleteSession: vi.fn(),
}))

// Mock InlineNameEditor — renders a simple span
vi.mock('@/components/InlineNameEditor', () => ({
  default: ({ name }: { name: string }) => <span>{name}</span>,
}))

// Mock StatusBadge
vi.mock('@/components/StatusBadge', () => ({
  default: ({ status }: { status: string }) => <span data-testid="status-badge">{status}</span>,
}))

const makeSession = (overrides: Partial<SessionInfo> = {}): SessionInfo => ({
  id: 'test-1',
  name: 'Test Session',
  cwd: '/tmp/test',
  status: 'idle',
  createdAt: new Date().toISOString(),
  lastActiveAt: new Date().toISOString(),
  ...overrides,
})

describe('SessionCard', () => {
  it('renders with session-card class (DASH-01)', () => {
    const { container } = render(<SessionCard session={makeSession()} />)
    const card = container.firstElementChild as HTMLElement
    expect(card.className).toContain('session-card')
  })

  it('working session card has active class (DASH-01)', () => {
    const { container } = render(<SessionCard session={makeSession({ status: 'working' })} />)
    const card = container.firstElementChild as HTMLElement
    expect(card.className).toContain('active')
  })

  it('idle session card does NOT have active class', () => {
    const { container } = render(<SessionCard session={makeSession({ status: 'idle' })} />)
    const card = container.firstElementChild as HTMLElement
    expect(card.className).not.toContain('active')
  })

  it('working session name wrapper has glitch class (DASH-03)', () => {
    const { container } = render(<SessionCard session={makeSession({ status: 'working' })} />)
    const nameWrapper = container.querySelector('.card-name') as HTMLElement
    expect(nameWrapper).toBeTruthy()
    expect(nameWrapper.className).toContain('glitch')
  })

  it('idle session name wrapper does NOT have glitch class (DASH-03)', () => {
    const { container } = render(<SessionCard session={makeSession({ status: 'idle' })} />)
    const nameWrapper = container.querySelector('.card-name') as HTMLElement
    expect(nameWrapper).toBeTruthy()
    expect(nameWrapper.className).not.toContain('glitch')
  })
})
