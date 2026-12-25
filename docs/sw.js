// MarkRead PWA service worker: keeps the app itself available offline.
// Installing a version stores all its files (ASSETS and VERSION are filled in by the build, see vite.pwa.config.ts),
// so parts loaded on demand (e-books, Markdown) work offline too. The version before is kept for tabs still running it.
// Pages: network first (new versions show up right away), the stored copy when offline or the network is too slow.
// Google APIs are never touched.
const VERSION = 'bc92f4d844'
const ASSETS = ["./assets/BookPane-DiD-PzKx.js","./assets/Markdown-BEEAaYUb.js","./assets/comic-book-BuTPumct.js","./assets/epub-VNfIwo9G.js","./assets/fb2-DfIWitms.js","./assets/fflate-B2dMBbpR.js","./assets/fixed-layout-CaqmISAT.js","./assets/index-B-JyD7ZT.js","./assets/index-CSXfy1vc.css","./assets/mobi-Bnq4cXxZ.js","./assets/paginator-Cq2OvcYs.js","./assets/search-CCEHVA4b.js","./assets/tts-BQ15gvGs.js","./assets/zip-C8lAiWvu.js","./manifest.webmanifest","./icons/icon180.png","./icons/icon192.png","./icons/icon512.png"]
const PREFIX = 'markread-shell-'
const CACHE = PREFIX + VERSION
const SLOW_MS = 4000

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    await cache.addAll([new Request('./', { cache: 'reload' }), ...ASSETS])
    await self.skipWaiting()
  })())
})
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter((k) => k.startsWith(PREFIX) && k !== CACHE)
    for (const key of old.slice(0, -1)) await caches.delete(key)
    await self.clients.claim()
  })())
})

async function page(req) {
  const stored = async () => (await (await caches.open(CACHE)).match('./')) || (await caches.match('./'))
  const fresh = fetch(req).then(async (res) => {
    if (res.ok) await (await caches.open(CACHE)).put('./', res.clone())
    return res
  })
  fresh.catch(() => {})
  const slow = new Promise((resolve) => setTimeout(resolve, SLOW_MS))
  try {
    return (await Promise.race([fresh, slow])) || (await stored()) || (await fresh)
  } catch {
    return (await stored()) || Response.error()
  }
}

async function asset(req) {
  const hit = await caches.match(req)
  if (hit) return hit
  const res = await fetch(req)
  if (res.ok) await (await caches.open(CACHE)).put(req, res.clone())
  return res
}

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return
  event.respondWith(req.mode === 'navigate' ? page(req) : asset(req))
})
