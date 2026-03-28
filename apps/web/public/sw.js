// Service worker -- minimal for installability + push notifications
// No fetch handler -- offline caching explicitly out of scope (v1.2)

self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(clients.claim())
})

// Push notification display (Phase 9)
self.addEventListener('push', (event) => {
  const data = event.data?.json() ?? {}
  event.waitUntil(
    self.registration.showNotification(data.title ?? 'Claude Code', {
      body: data.body ?? '',
      icon: '/icons/icon-192.png',
      tag: data.sessionId ?? 'default',
      requireInteraction: false,
    })
  )
})
