import { useEffect, useRef, useState, type RefObject } from 'react'

/**
 * A position bar for long articles, pinned under the text: shows how far you are, marks the chapters
 * (h1–h3 in the text), and jumps anywhere on click / drag — with the % and the chapter there.
 * The page itself scrolls (the reader is a document); `content` is the article's text.
 * Inline styles + the reader's CSS variables, so it fits every theme and any page's CSS build.
 */
export function ReadingProgress({ content, minScreens = 3, offsetTop = 0 }: { content: RefObject<HTMLElement | null>; minScreens?: number; offsetTop?: number }) {
  const [pct, setPct] = useState(0)
  const [long, setLong] = useState(false)
  const [ticks, setTicks] = useState<{ at: number; text: string; level: number }[]>([])
  const [hover, setHover] = useState<{ x: number; at: number } | null>(null)
  const track = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)

  // Position, length and chapters: follow scrolling, resizing and the text changing (pictures loading, font size).
  useEffect(() => {
    let raf = 0
    const measure = () => {
      raf = 0
      const root = document.documentElement
      const max = root.scrollHeight - innerHeight
      setLong(root.scrollHeight > innerHeight * minScreens)
      setPct(max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0)
    }
    const chapters = () => {
      const el = content.current
      const max = document.documentElement.scrollHeight - innerHeight
      if (!el || max <= 0) return setTicks([])
      const hs = [...el.querySelectorAll<HTMLElement>('h1, h2, h3')].filter((h) => !h.closest('#mrb-toc'))
      setTicks(hs.slice(0, 400).map((h) => ({
        at: Math.min(1, Math.max(0, (h.getBoundingClientRect().top + scrollY - offsetTop - 8) / max)),
        text: (h.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 60),
        level: Number(h.tagName[1]),
      })).filter((t) => t.text))
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(measure) }
    const onSize = () => { onScroll(); chapters() }
    measure(); chapters()
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('resize', onSize)
    const ro = new ResizeObserver(onSize)
    if (content.current) ro.observe(content.current)
    return () => { removeEventListener('scroll', onScroll); removeEventListener('resize', onSize); ro.disconnect(); cancelAnimationFrame(raf) }
  }, [content, minScreens, offsetTop])

  const ratioAt = (clientX: number) => {
    const r = track.current!.getBoundingClientRect()
    return Math.min(1, Math.max(0, (clientX - r.left) / r.width))
  }
  const jump = (at: number) => scrollTo(0, at * (document.documentElement.scrollHeight - innerHeight))
  const chapterAt = (at: number) => { let t: typeof ticks[number] | undefined; for (const k of ticks) { if (k.at <= at + 0.0005) t = k; else break } return t }

  if (!long) return null
  const shown = hover ?? (dragging.current ? { x: 0, at: pct } : null)
  const label = shown ? chapterAt(shown.at)?.text : undefined
  return (
    <div className="mr-progress" style={{ position: 'sticky', bottom: 0, zIndex: 15, padding: '6px 0 8px', background: 'var(--bg)', borderTop: '1px solid var(--line)', marginTop: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12 }}>
        <div ref={track} role="slider" aria-label="阅读位置" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct * 100)} tabIndex={0}
          style={{ position: 'relative', flex: 1, height: 18, cursor: 'pointer', touchAction: 'none' }}
          onPointerDown={(e) => {
            if (e.button !== 0) return
            e.preventDefault()
            dragging.current = true
            e.currentTarget.setPointerCapture(e.pointerId)
            const at = ratioAt(e.clientX)
            setHover({ x: e.clientX, at })
            jump(at)
          }}
          onPointerMove={(e) => {
            const at = ratioAt(e.clientX)
            setHover({ x: e.clientX, at })
            if (dragging.current) jump(at)
          }}
          onPointerUp={() => { dragging.current = false }}
          onPointerCancel={() => { dragging.current = false }}
          onPointerLeave={() => { if (!dragging.current) setHover(null) }}
          onKeyDown={(e) => {
            const step = e.key === 'ArrowRight' ? 0.01 : e.key === 'ArrowLeft' ? -0.01 : e.key === 'Home' ? -1 : e.key === 'End' ? 1 : 0
            if (!step) return
            e.preventDefault()
            jump(Math.min(1, Math.max(0, pct + step)))
          }}>
          {/* track, filled part, chapter ticks, thumb */}
          <div style={{ position: 'absolute', left: 0, right: 0, top: 7, height: 4, borderRadius: 2, background: 'var(--line)' }} />
          <div style={{ position: 'absolute', left: 0, top: 7, height: 4, borderRadius: 2, width: `${pct * 100}%`, background: 'var(--link)', opacity: 0.55 }} />
          {ticks.map((t, i) => (
            <div key={i} style={{ position: 'absolute', left: `${t.at * 100}%`, top: t.level <= 2 ? 3 : 5, width: 1.5, height: t.level <= 2 ? 12 : 8, background: 'var(--muted, #888)', opacity: 0.7 }} />
          ))}
          <div style={{ position: 'absolute', left: `calc(${pct * 100}% - 6px)`, top: 3, width: 12, height: 12, borderRadius: 6, background: 'var(--link)', boxShadow: '0 0 0 2px var(--bg)' }} />
          {hover && (
            <div style={{ position: 'absolute', bottom: 22, left: `${hover.at * 100}%`, transform: `translateX(${hover.at < 0.15 ? '0' : hover.at > 0.85 ? '-100%' : '-50%'})`, whiteSpace: 'nowrap', maxWidth: 360, overflow: 'hidden', textOverflow: 'ellipsis',
              padding: '3px 8px', borderRadius: 6, background: 'var(--fg, #222)', color: 'var(--bg, #fff)', fontSize: 12, pointerEvents: 'none' }}>
              {Math.round(hover.at * 100)}%{label ? ` · ${label}` : ''}
            </div>
          )}
        </div>
        <span style={{ minWidth: 36, textAlign: 'right', fontVariantNumeric: 'tabular-nums', color: 'var(--muted, #888)' }}>{Math.round(pct * 100)}%</span>
      </div>
    </div>
  )
}
