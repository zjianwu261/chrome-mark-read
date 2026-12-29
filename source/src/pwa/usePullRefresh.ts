import { useEffect, useRef, useState } from 'react'

const THRESHOLD = 56
const MAX_PULL = 88

/**
 * Pull-to-refresh gesture at the top of the phone list.
 * Only activates when scrolled to the very top (`scrollY <= 0`) and dragging vertically downward,
 * so horizontal swipe-to-archive/delete and normal scrolling stay untouched.
 */
export function usePullRefresh(container: React.RefObject<HTMLElement | null>, syncing: boolean, onRefresh: () => void) {
  const [pull, setPull] = useState(0)
  const [triggered, setTriggered] = useState(false)
  const syncingRef = useRef(syncing)
  syncingRef.current = syncing
  const onRefreshRef = useRef(onRefresh)
  onRefreshRef.current = onRefresh

  useEffect(() => {
    if (!syncing && triggered) setTriggered(false)
  }, [syncing, triggered])

  useEffect(() => {
    const el = container.current
    if (!el) return
    let active = false
    let decided = false
    let startX = 0
    let startY = 0
    let current = 0
    let vibrated = false

    const reset = () => {
      active = false
      decided = false
      current = 0
      vibrated = false
      setPull(0)
    }

    const onStart = (e: TouchEvent) => {
      if (syncingRef.current || e.touches.length !== 1 || window.scrollY > 2) return
      const t = e.target as Element | null
      if (t?.closest('input, textarea, select, [data-pull-ignore]')) return
      active = true
      decided = false
      vibrated = false
      current = 0
      startX = e.touches[0].clientX
      startY = e.touches[0].clientY
    }

    const onMove = (e: TouchEvent) => {
      if (!active || e.touches.length !== 1) return
      if (window.scrollY > 2) { reset(); return }
      const dx = e.touches[0].clientX - startX
      const dy = e.touches[0].clientY - startY
      if (!decided) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return
        if (dy <= 0 || Math.abs(dx) >= dy) { reset(); return }
        decided = true
      }
      if (dy <= 0) { current = 0; setPull(0); return }
      e.preventDefault()
      current = Math.min(MAX_PULL, Math.round(dy * 0.45))
      if (current >= THRESHOLD && !vibrated) {
        vibrated = true
        navigator.vibrate?.(10)
      } else if (current < THRESHOLD) {
        vibrated = false
      }
      setPull(current)
    }

    const onEnd = () => {
      if (!active) return
      const fire = decided && current >= THRESHOLD && !syncingRef.current
      reset()
      if (fire) {
        setTriggered(true)
        onRefreshRef.current()
      }
    }

    el.addEventListener('touchstart', onStart, { passive: true })
    el.addEventListener('touchmove', onMove, { passive: false })
    el.addEventListener('touchend', onEnd, { passive: true })
    el.addEventListener('touchcancel', reset, { passive: true })
    return () => {
      el.removeEventListener('touchstart', onStart)
      el.removeEventListener('touchmove', onMove)
      el.removeEventListener('touchend', onEnd)
      el.removeEventListener('touchcancel', reset)
    }
  }, [container])

  return { pull, ready: pull >= THRESHOLD, refreshing: triggered && syncing }
}
