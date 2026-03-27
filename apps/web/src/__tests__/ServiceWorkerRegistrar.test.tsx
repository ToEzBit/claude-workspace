import { describe, it, expect, vi, beforeEach } from 'vitest'

describe('ServiceWorkerRegistrar', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('calls navigator.serviceWorker.register on mount', async () => {
    const registerMock = vi.fn(() => Promise.resolve({} as ServiceWorkerRegistration))
    Object.defineProperty(navigator, 'serviceWorker', {
      value: { register: registerMock },
      writable: true,
      configurable: true,
    })

    // Dynamic import to avoid SSR issues in test setup
    const { render } = await import('@testing-library/react')
    const { default: ServiceWorkerRegistrar } = await import('../components/ServiceWorkerRegistrar')
    render(<ServiceWorkerRegistrar />)

    // useEffect runs asynchronously
    await vi.waitFor(() => {
      expect(registerMock).toHaveBeenCalledWith('/sw.js', { scope: '/', updateViaCache: 'none' })
    })
  })

  it('renders nothing visible', async () => {
    const { render } = await import('@testing-library/react')
    const { default: ServiceWorkerRegistrar } = await import('../components/ServiceWorkerRegistrar')
    const { container } = render(<ServiceWorkerRegistrar />)
    expect(container.innerHTML).toBe('')
  })
})
