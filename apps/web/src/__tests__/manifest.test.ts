import { describe, it, expect } from 'vitest'

describe('manifest.ts', () => {
  it('exports a function returning valid manifest', async () => {
    const { default: manifest } = await import('../../app/manifest')
    const result = manifest()
    expect(result.name).toBe('CC Workspace')
    expect(result.display).toBe('standalone')
    expect(result.icons).toHaveLength(2)
    expect(result.icons![0].sizes).toBe('192x192')
    expect(result.icons![1].sizes).toBe('512x512')
  })

  it('uses maskable purpose for icons', async () => {
    const { default: manifest } = await import('../../app/manifest')
    const result = manifest()
    for (const icon of result.icons!) {
      expect(icon.purpose).toBe('maskable')
    }
  })

  it('has correct theme and background colors', async () => {
    const { default: manifest } = await import('../../app/manifest')
    const result = manifest()
    expect(result.theme_color).toBe('#5ecfcf')
    expect(result.background_color).toBe('#09090b')
  })
})
