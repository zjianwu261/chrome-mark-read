// MarkRead PWA service worker: keeps the app itself available offline.
// Pages: network first (new versions show up right away), cache as fallback.
// Built assets (hashed names): cache first. Google APIs are never touched.
const CACHE = 'markread-shell-v1'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key)
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin) return
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE)
      try {
        const res = await fetch(req)
        if (res.ok) await cache.put('./', res.clone())
        return res
      } catch {
        return (await cache.match('./')) || Response.error()
      }
    })())
    return
  }
  event.respondWith((async () => {
    const cache = await caches.open(CACHE)
    const hit = await cache.match(req)
    if (hit) return hit
    const res = await fetch(req)
    if (res.ok) await cache.put(req, res.clone())
    return res
  })())
})
