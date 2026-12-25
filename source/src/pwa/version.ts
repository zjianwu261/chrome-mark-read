/** The app's version (same as the extension's), shown in the list footer, the Aa panel and settings. */
export { version as APP_VERSION } from '../../package.json'

/**
 * Double-tap on the version: load the newest version now. Drops the offline copy of the app (articles and
 * marks live in IndexedDB and stay) and reloads past the browser cache (GitHub Pages lets it keep the page 10 min).
 */
export async function forceUpdate() {
  try {
    if ('caches' in window) for (const k of await caches.keys()) await caches.delete(k)
    const regs = await navigator.serviceWorker?.getRegistrations?.() ?? []
    for (const r of regs) await r.unregister()
  } catch { /* reload anyway */ }
  const u = new URL(location.href)
  u.searchParams.set('r', String(Date.now()))
  location.replace(u.toString())
}
