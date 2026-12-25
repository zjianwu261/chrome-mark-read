import { useEffect, useRef, useState } from 'react'
import '../vendor/foliate/view.js'
import { BOOK_MIME } from './books'

/** Minimal shape of foliate-js's <foliate-view> that we use. */
interface FoliateView extends HTMLElement {
  open(book: Blob | File): Promise<void>
  close(): void
  goToFraction(f: number): Promise<void>
  goLeft(): Promise<void>
  goRight(): Promise<void>
  prev(): Promise<void>
  next(): Promise<void>
  book?: { metadata?: { title?: unknown } }
  renderer: HTMLElement & { next(): Promise<void>; setStyles?(css: string): void }
}

export interface BookColors { bg: string; fg: string; link: string }

/** Same colours as the article reader (reader.css), plus the 水墨屏 black on white. */
export const BOOK_COLORS: Record<'light' | 'sepia' | 'dark' | 'eink', BookColors & { line: string; muted: string }> = {
  light: { bg: '#ffffff', fg: '#1f2328', link: '#2563eb', line: '#e5e7eb', muted: '#6b7280' },
  sepia: { bg: '#f4ecd8', fg: '#433422', link: '#8a5a1c', line: '#e0d4b8', muted: '#7a6a55' },
  dark: { bg: '#1e1f22', fg: '#e3e3e6', link: '#7ab4ff', line: '#34353a', muted: '#9a9aa2' },
  eink: { bg: '#ffffff', fg: '#000000', link: '#000000', line: '#888888', muted: '#333333' },
}

interface Props {
  file: Blob
  format: string
  /** Where to open (0–1, e.g. the saved reading position). */
  start?: number
  colors: BookColors
  fontSize: number
  font: 'sans' | 'serif'
  /** 水墨屏: no page-turn animation. */
  eink?: boolean
  onProgress?: (fraction: number) => void
}

const msg = { position: 'absolute', left: 0, right: 0, top: '33%', padding: '0 24px', textAlign: 'center', fontSize: 14, opacity: 0.6, margin: 0 } as const

const FONTS = {
  sans: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
  serif: '"Songti SC", "STSong", "Noto Serif CJK SC", "Source Han Serif SC", SimSun, Georgia, serif',
}

const bookCss = ({ colors, fontSize, font }: Pick<Props, 'colors' | 'fontSize' | 'font'>) => `
  html { color-scheme: normal; background: ${colors.bg} !important; color: ${colors.fg} !important; }
  body { background: transparent !important; color: inherit !important; font-size: ${fontSize}px !important; font-family: ${FONTS[font]} !important; }
  p, li, blockquote, dd { line-height: 1.75; }
  a:link, a:visited { color: ${colors.link} !important; }
  pre { white-space: pre-wrap !important; }
  img, svg, video { max-width: 100%; height: auto; }
`

/**
 * An e-book, paginated (foliate-js). Tap the left third / ← / PageUp: previous page; tap elsewhere / → / PageDown / space: next.
 * Swiping turns pages too (foliate's own gesture).
 */
export function BookView({ file, format, start, colors, fontSize, font, eink, onProgress }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const viewRef = useRef<FoliateView>()
  const [error, setError] = useState<string>()
  const [loading, setLoading] = useState(true)
  const progress = useRef(onProgress)
  progress.current = onProgress
  const style = useRef({ colors, fontSize, font })
  style.current = { colors, fontSize, font }

  useEffect(() => {
    const host = box.current
    if (!host) return
    let alive = true
    const view = document.createElement('foliate-view') as FoliateView
    view.style.cssText = 'display:block;width:100%;height:100%'
    host.append(view)
    viewRef.current = view

    const turn = (dir: -1 | 1, side = true) => void (side ? (dir < 0 ? view.goLeft() : view.goRight()) : (dir < 0 ? view.prev() : view.next()))
    const onKey = (e: KeyboardEvent) => {
      const t = e.target
      if (t instanceof Element && t.closest('input, textarea, select')) return
      if (e.key === 'ArrowLeft') turn(-1)
      else if (e.key === 'ArrowRight') turn(1)
      else if (e.key === 'PageUp' || e.key === 'ArrowUp' || e.key === 'AudioVolumeUp') turn(-1, false)
      else if (e.key === 'PageDown' || e.key === 'ArrowDown' || e.key === ' ' || e.key === 'AudioVolumeDown') turn(1, false)
      else return
      e.preventDefault()
    }
    // A tap (not a selection, not a link) inside the book: left third back, the rest forward.
    // After a touch, foliate snaps to the nearest page (next frame): turn only after that, or the snap undoes the turn.
    const tapAt = (x: number, e: MouseEvent) => {
      const r = host.getBoundingClientRect()
      const dir = x - r.left < r.width / 3 ? -1 : 1
      if ((e as PointerEvent).pointerType === 'mouse') turn(dir)
      else setTimeout(() => turn(dir), 150)
    }
    const onLoad = (e: Event) => {
      const doc = (e as CustomEvent<{ doc: Document }>).detail.doc
      doc.addEventListener('keydown', onKey)
      doc.addEventListener('click', (ev) => {
        if (ev.defaultPrevented || (ev.target as Element)?.closest?.('a') || doc.getSelection()?.toString()) return
        const frame = doc.defaultView?.frameElement?.getBoundingClientRect()
        tapAt((frame?.left ?? 0) + ev.clientX, ev)
      })
    }
    let t: ReturnType<typeof setTimeout> | undefined
    const onRelocate = (e: Event) => {
      const f = (e as CustomEvent<{ fraction?: number }>).detail.fraction
      if (typeof f !== 'number') return
      clearTimeout(t)
      t = setTimeout(() => progress.current?.(Math.min(1, Math.max(0, f))), 400)
    }
    // Taps on the page margins (outside the book's frame).
    const onHostClick = (e: MouseEvent) => { if (!getSelection()?.toString()) tapAt(e.clientX, e) }
    host.addEventListener('click', onHostClick)
    document.addEventListener('keydown', onKey)
    view.addEventListener('load', onLoad)
    view.addEventListener('relocate', onRelocate)

    void (async () => {
      try {
        await view.open(new File([file], `book.${format}`, { type: BOOK_MIME[format] ?? '' }))
        if (!alive) return
        const r = view.renderer
        r.setAttribute('flow', 'paginated')
        r.setAttribute('margin', '40px')
        r.setAttribute('gap', '6%')
        r.setAttribute('max-inline-size', '720px')
        if (!eink) r.setAttribute('animated', '')
        r.setStyles?.(bookCss(style.current))
        if (start && start > 0.001) await view.goToFraction(start)
        else await r.next()
        if (alive) setLoading(false)
      } catch (e) {
        if (alive) { setError(e instanceof Error ? e.message : String(e)); setLoading(false) }
      }
    })()

    return () => {
      alive = false
      clearTimeout(t)
      document.removeEventListener('keydown', onKey)
      host.removeEventListener('click', onHostClick)
      try { view.close() } catch { /* not opened */ }
      view.remove()
      viewRef.current = undefined
    }
    // Opening is per file; style changes are applied below without reopening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file, format])

  useEffect(() => { viewRef.current?.renderer?.setStyles?.(bookCss({ colors, fontSize, font })) }, [colors.bg, colors.fg, colors.link, fontSize, font]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const r = viewRef.current?.renderer; if (r) r.toggleAttribute('animated', !eink) }, [eink])

  return (
    // Inline styles: this component is also used by the phone app, whose Tailwind build doesn't scan shared/.
    <div style={{ position: 'relative', width: '100%', height: '100%', background: colors.bg, color: colors.fg }}>
      <div ref={box} style={{ width: '100%', height: '100%' }} />
      {loading && <p style={msg}>正在打开电子书…</p>}
      {error && <p style={{ ...msg, color: '#dc2626', opacity: 1 }}>打不开这本书：{error}</p>}
    </div>
  )
}
