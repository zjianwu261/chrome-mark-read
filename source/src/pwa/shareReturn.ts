/** Coming back from the 「Anki」 share sheet to the exact same place. */
import { useEffect, useRef } from 'react'

const SHARE_POS = 'mr-share-pos'
/** Place (article scroll / book CFI) saved just before 「Anki」 opened the share sheet, if the tab was reloaded meanwhile. */
export function takeShared(id: string): { y?: number; cfi?: string } | undefined {
  try {
    const v = JSON.parse(sessionStorage.getItem(SHARE_POS) ?? 'null') as { id: string; y?: number; cfi?: string } | null
    sessionStorage.removeItem(SHARE_POS)
    return v?.id === id ? v : undefined
  } catch { return undefined }
}
export const takeSharePos = (id: string) => { const y = takeShared(id)?.y; return typeof y === 'number' ? y : undefined }

/**
 * Articles: Chrome leaves fullscreen when the share sheet opens (and may reset the scroll, or even reload the tab).
 * Remember the exact spot and put it back on return, until the reader touches the page again.
 * `id` = the article on screen (undefined while loading).
 */
export function useShareReturn(id: string | undefined) {
  useEffect(() => {
    if (!id) return
    let y: number | undefined, until = 0
    const back = () => { if (y != null && Date.now() < until && Math.abs(scrollY - y) > 2) scrollTo(0, y) }
    const start = () => { y = scrollY; until = Infinity; sessionStorage.setItem(SHARE_POS, JSON.stringify({ id, y })) }
    const settle = () => { if (y == null) return; until = Date.now() + 5000; back(); for (const ms of [100, 300, 700, 1500]) setTimeout(back, ms) }
    const end = () => { sessionStorage.removeItem(SHARE_POS); settle() }
    const vis = () => { if (document.visibilityState === 'visible') settle() }
    const input = () => { if (until !== Infinity) { y = undefined; until = 0 } }
    addEventListener('mr-share-start', start); addEventListener('mr-share-end', end)
    document.addEventListener('visibilitychange', vis); document.addEventListener('fullscreenchange', back); addEventListener('resize', back)
    addEventListener('touchstart', input, true); addEventListener('keydown', input, true); addEventListener('wheel', input, true)
    return () => {
      removeEventListener('mr-share-start', start); removeEventListener('mr-share-end', end)
      document.removeEventListener('visibilitychange', vis); document.removeEventListener('fullscreenchange', back); removeEventListener('resize', back)
      removeEventListener('touchstart', input, true); removeEventListener('keydown', input, true); removeEventListener('wheel', input, true)
    }
  }, [id])
}

/** E-books: only the page (CFI) has to survive a reload of the tab; see takeShared. */
export function useBookShareReturn(id: string, location: () => string | undefined) {
  const where = useRef(location)
  where.current = location
  useEffect(() => {
    const start = () => { const cfi = where.current(); if (cfi) sessionStorage.setItem(SHARE_POS, JSON.stringify({ id, cfi })) }
    const end = () => sessionStorage.removeItem(SHARE_POS)
    addEventListener('mr-share-start', start); addEventListener('mr-share-end', end)
    return () => { removeEventListener('mr-share-start', start); removeEventListener('mr-share-end', end) }
  }, [id])
}
