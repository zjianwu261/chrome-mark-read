import { useEffect, type RefObject } from 'react'

/** Closes an open menu on Escape, scrolling (unless `scroll: false`), or a click anywhere else (which then does nothing more: the article under it isn't opened). */
export function useDismiss(open: boolean, box: RefObject<HTMLElement | null>, onClose: () => void, { scroll: onScroll = true } = {}) {
  useEffect(() => {
    if (!open) return
    const inside = (e: Event) => e.target instanceof Node && !!box.current?.contains(e.target)
    const click = (e: MouseEvent) => { if (!inside(e)) { e.preventDefault(); e.stopPropagation(); onClose() } }
    const scroll = (e: Event) => { if (onScroll && !inside(e)) onClose() }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('click', click, true)
    window.addEventListener('scroll', scroll, { capture: true, passive: true })
    window.addEventListener('keydown', esc)
    window.addEventListener('blur', onClose) // a click into the reader's frame
    return () => {
      window.removeEventListener('click', click, true)
      window.removeEventListener('scroll', scroll, true)
      window.removeEventListener('keydown', esc)
      window.removeEventListener('blur', onClose)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
}
