/* Caches the app shell so Tripzy opens without a connection. API responses are not cached here:
   the app keeps its own copies in IndexedDB and clears them on sign-out (src/utils/offlineCache.js). */

const CACHE = 'tripzy-shell-v2'

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add('/')).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  )
})

const store = (key, response) => {
  if (response.ok) {
    const copy = response.clone()
    caches.open(CACHE).then((cache) => cache.put(key, copy))
  }
  return response
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api')) return

  if (request.mode === 'navigate') {
    // Every route is the same document, so one cached copy serves them all.
    event.respondWith(fetch(request).then((r) => store('/', r)).catch(() => caches.match('/')))
  } else if (url.pathname.startsWith('/assets/')) {
    // Built files have a content hash in their name and never change.
    event.respondWith(caches.match(request).then((hit) => hit || fetch(request).then((r) => store(request, r))))
  }
})
