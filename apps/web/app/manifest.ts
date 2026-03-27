import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'CC Workspace',
    short_name: 'CC Workspace',
    description: 'Manage Claude Code CLI sessions from the browser',
    start_url: '/',
    display: 'standalone',
    background_color: '#09090b',
    theme_color: '#5ecfcf',
    icons: [
      {
        src: '/icon-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable' as any,
      },
      {
        src: '/icon-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable' as any,
      },
    ],
  }
}
