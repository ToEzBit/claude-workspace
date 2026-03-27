// Service worker — minimal for installability + push-ready for Phase 9
// No fetch handler — offline caching explicitly out of scope (v1.2)

self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(clients.claim())
})

// Push event stub — Phase 9 will implement notification display here
self.addEventListener('push', (_event) => {
  // TODO Phase 9: event.data.json() -> self.registration.showNotification()
})
