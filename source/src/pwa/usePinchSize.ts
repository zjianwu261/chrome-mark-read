import { useEffect, useRef, useState } from 'react'
import { SIZE, type Prefs } from '../shared/readerPrefs'

/**
 * Pinch to change the text size (like A− / A+). The page itself never zooms: the gesture is ours.
 * Returns the size to show while pinching.
 */
export function usePinchSize(prefs: Prefs, setPrefs: (p: Prefs) => void): number | undefined {
  const prefsRef = useRef(prefs)
  prefsRef.current = prefs
  const [pinchSize, setPinchSize] = useState<number>()
  useEffect(() => {
    let base = 0
    let last = 0
    let ratio = 0 // where in the text the gesture started: kept while the text reflows
    const apply = (scale: number) => {
      // Damped so a normal pinch moves a few sizes, not straight to the end of the range.
      const size = Math.min(SIZE.max, Math.max(SIZE.min, Math.round(base * Math.pow(scale, 0.6))))
      if (size === last) return
      last = size
      setPrefs({ ...prefsRef.current, size })
      setPinchSize(size)
      requestAnimationFrame(() => { const m = document.documentElement.scrollHeight - innerHeight; if (m > 0) scrollTo(0, ratio * m) })
    }
    const start = () => {
      base = prefsRef.current.size
      last = base
      const max = document.documentElement.scrollHeight - innerHeight
      ratio = max > 0 ? Math.min(1, scrollY / max) : 0
      setPinchSize(base)
    }
    const end = () => { setTimeout(() => setPinchSize(undefined), 600) }
    // Safari (iPhone / iPad): gesture events carry the pinch scale; cancelling them stops page zoom.
    if ('ongesturestart' in window) {
      const gs = (e: Event) => { e.preventDefault(); start() }
      const gc = (e: Event) => { e.preventDefault(); apply((e as unknown as { scale: number }).scale) }
      const ge = (e: Event) => { e.preventDefault(); end() }
      document.addEventListener('gesturestart', gs)
      document.addEventListener('gesturechange', gc)
      document.addEventListener('gestureend', ge)
      return () => { document.removeEventListener('gesturestart', gs); document.removeEventListener('gesturechange', gc); document.removeEventListener('gestureend', ge) }
    }
    // Other browsers: two-finger touch distance.
    let d0 = 0
    const dist = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)
    const ts = (e: TouchEvent) => { if (e.touches.length === 2) { d0 = dist(e.touches); start() } }
    const tm = (e: TouchEvent) => { if (e.touches.length === 2 && d0) { e.preventDefault(); apply(dist(e.touches) / d0) } }
    const te = (e: TouchEvent) => { if (d0 && e.touches.length < 2) { d0 = 0; end() } }
    document.addEventListener('touchstart', ts, { passive: true })
    document.addEventListener('touchmove', tm, { passive: false })
    document.addEventListener('touchend', te)
    document.addEventListener('touchcancel', te)
    return () => {
      document.removeEventListener('touchstart', ts); document.removeEventListener('touchmove', tm)
      document.removeEventListener('touchend', te); document.removeEventListener('touchcancel', te)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return pinchSize
}
