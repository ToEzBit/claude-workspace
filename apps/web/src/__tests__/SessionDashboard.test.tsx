import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import SessionDashboard from '@/components/SessionDashboard'

// Mock API
vi.mock('@/lib/api', () => ({
  listSessions: vi.fn().mockResolvedValue([]),
}))

// Mock useNotificationLog hook
vi.mock('@/hooks/useNotificationLog', () => ({
  useNotificationLog: vi.fn((selector: (s: { addEntry: ReturnType<typeof vi.fn> }) => unknown) =>
    selector({ addEntry: vi.fn() })
  ),
}))

// Mock child components irrelevant to this test
vi.mock('@/components/SessionCard', () => ({
  default: () => <div data-testid="mock-session-card" />,
}))

vi.mock('@/components/FilterBar', () => ({
  default: () => <div data-testid="mock-filter-bar" />,
}))

vi.mock('@/components/CreateSessionModal', () => ({
  default: () => <div data-testid="mock-create-session-modal" />,
}))

vi.mock('@/components/HistoryTerminalLoader', () => ({
  default: () => <div data-testid="mock-history-terminal-loader" />,
}))

vi.mock('@/components/IOSInstallBanner', () => ({
  default: () => <div data-testid="mock-ios-install-banner" />,
}))

vi.mock('@/components/NotificationBell', () => ({
  default: () => <div data-testid="mock-notification-bell" />,
}))

vi.mock('@/components/PushToggle', () => ({
  default: () => <div data-testid="mock-push-toggle" />,
}))

describe('SessionDashboard', () => {
  it('renders the ASCII divider text', () => {
    render(<SessionDashboard />)
    expect(screen.getByText('══╡ SESSIONS ╞══')).toBeInTheDocument()
  })

  it('ASCII divider has aria-hidden="true"', () => {
    render(<SessionDashboard />)
    const divider = screen.getByText('══╡ SESSIONS ╞══')
    expect(divider).toHaveAttribute('aria-hidden', 'true')
  })

  it('ASCII divider has ascii-divider class', () => {
    render(<SessionDashboard />)
    const divider = screen.getByText('══╡ SESSIONS ╞══')
    expect(divider).toHaveClass('ascii-divider')
  })
})
