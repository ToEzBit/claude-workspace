import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import StatusBadge from '@/components/StatusBadge'

describe('StatusBadge', () => {
  it('renders with badge class for idle status (DASH-02)', () => {
    const { container } = render(<StatusBadge status="idle" />)
    const badge = container.firstElementChild as HTMLElement
    expect(badge.className).toContain('badge')
    expect(badge.className).toContain('idle')
  })

  it('renders with badge class for working status (DASH-02)', () => {
    const { container } = render(<StatusBadge status="working" />)
    const badge = container.firstElementChild as HTMLElement
    expect(badge.className).toContain('badge')
    expect(badge.className).toContain('working')
  })

  it('renders with badge class for waiting status (DASH-02)', () => {
    const { container } = render(<StatusBadge status="waiting for input" />)
    const badge = container.firstElementChild as HTMLElement
    expect(badge.className).toContain('badge')
    expect(badge.className).toContain('waiting')
  })

  it('renders with badge class for closed status (DASH-02)', () => {
    const { container } = render(<StatusBadge status="closed" />)
    const badge = container.firstElementChild as HTMLElement
    expect(badge.className).toContain('badge')
    expect(badge.className).toContain('closed')
  })

  it('renders badge-dot element', () => {
    const { container } = render(<StatusBadge status="idle" />)
    const dot = container.querySelector('.badge-dot')
    expect(dot).toBeTruthy()
  })
})
