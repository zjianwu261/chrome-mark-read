import { useEffect, useRef, useState } from 'react'
import { SIZE, THEMES, WIDTHS, type Prefs, type Theme, type Width } from './readerPrefs'
import { useDismiss } from './useDismiss'

const edge = (part: number) => `color-mix(in srgb, currentColor ${part}%, transparent)`

const PANEL = 290

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="flex items-center gap-3"><span className="w-8 flex-none opacity-60">{label}</span>{children}</div>
}

/**
 * 「页面设置」: one button; font, size, width, notes column and colours open below it — the same on the article and
 * the e-book page. Drawn from the surrounding text colour (and --bg, --line), so it fits every theme. The panel stays
 * open while things are tried out: the text may scroll and move under it.
 */
export function ReadingControls({ prefs, onChange, width = true, sidebar = false, className = '', children }: {
  prefs: Prefs
  onChange: (patch: Partial<Prefs>) => void
  /** Offer the text width (pointless in a narrow panel). */
  width?: boolean
  /** Offer the notes column (article page, when the window is wide enough for it). */
  sidebar?: boolean
  /** Look of the button. */
  className?: string
  /** More rows (e-books: the space above and below the text). */
  children?: React.ReactNode
}) {
  const [at, setAt] = useState<{ left: number; top: number }>()
  const box = useRef<HTMLDivElement>(null)
  const close = () => setAt(undefined)
  useDismiss(!!at, box, close, { scroll: false })
  useEffect(() => {
    if (!at) return
    window.addEventListener('resize', close)
    return () => window.removeEventListener('resize', close)
  }, [at])
  const toggle = (e: React.MouseEvent) => {
    if (at) return close()
    const r = e.currentTarget.getBoundingClientRect()
    setAt({ left: Math.max(8, Math.min(r.left, document.documentElement.clientWidth - PANEL - 8)), top: r.bottom + 4 })
  }
  const btn = (on: boolean, more: React.CSSProperties = {}): React.CSSProperties => ({
    border: `1px solid ${edge(18)}`, background: on ? edge(9) : 'transparent', fontWeight: on ? 600 : undefined, padding: '3px 7px', lineHeight: 1.3, whiteSpace: 'nowrap', ...more,
  })
  /** Buttons of one choice, joined together. */
  const joined = (i: number, n: number): React.CSSProperties => ({ marginLeft: i ? -1 : 0, borderRadius: i === 0 ? '6px 0 0 6px' : i === n - 1 ? '0 6px 6px 0' : 0 })
  const alone = { borderRadius: 6 }
  return (
    <div ref={box} className="flex-none">
      <button type="button" data-page-settings aria-expanded={!!at} className={className} title="页面设置：字体、字号、宽度、配色…" onClick={toggle}>页面设置</button>
      {at && (
        <div data-reading-controls className="fixed z-50 space-y-2.5 overflow-y-auto rounded-lg border p-3 text-[12px] shadow-lg"
          style={{ ...at, width: PANEL, maxWidth: 'calc(100vw - 16px)', maxHeight: `calc(100vh - ${at.top + 8}px)`, background: 'var(--bg)', color: 'var(--fg)', borderColor: 'var(--line)' }}>
          <Row label="字体">
            <span className="flex" role="group" aria-label="字体">
              <button style={btn(prefs.font === 'sans', joined(0, 2))} aria-pressed={prefs.font === 'sans'} onClick={() => onChange({ font: 'sans' })}>无衬线</button>
              <button style={btn(prefs.font === 'serif', { ...joined(1, 2), fontFamily: 'serif' })} aria-pressed={prefs.font === 'serif'} onClick={() => onChange({ font: 'serif' })}>衬线</button>
            </span>
          </Row>
          <Row label="字号">
            <span className="flex items-center gap-1" role="group" aria-label="字号">
              <button style={btn(false, alone)} className="disabled:opacity-40" disabled={prefs.size <= SIZE.min} onClick={() => onChange({ size: prefs.size - 1 })} title="缩小">A−</button>
              <span className="w-6 text-center tabular-nums">{prefs.size}</span>
              <button style={btn(false, alone)} className="disabled:opacity-40" disabled={prefs.size >= SIZE.max} onClick={() => onChange({ size: prefs.size + 1 })} title="放大">A+</button>
            </span>
          </Row>
          {width && (
            <Row label="宽度">
              <span className="flex" role="group" aria-label="正文宽度" title="正文宽度">
                {(Object.keys(WIDTHS) as Width[]).map((w, i, all) => (
                  <button key={w} data-width={w} style={btn(prefs.width === w, joined(i, all.length))} aria-pressed={prefs.width === w} onClick={() => onChange({ width: w })}>{WIDTHS[w].label}</button>
                ))}
              </span>
            </Row>
          )}
          <Row label="配色">
            <span className="flex items-center gap-2" role="group" aria-label="配色">
              {(Object.keys(THEMES) as Theme[]).map((t) => (
                <button key={t} onClick={() => onChange({ theme: t })} aria-pressed={prefs.theme === t} title={THEMES[t].label} aria-label={THEMES[t].label}
                  className="h-5 w-5 rounded-full border-2" style={{ background: THEMES[t].swatch, borderColor: prefs.theme === t ? '#2563eb' : '#c7c7cc' }} />
              ))}
            </span>
          </Row>
          {sidebar && (
            <Row label="批注">
              <button data-sidebar-toggle style={btn(prefs.sidebar, alone)} aria-pressed={prefs.sidebar} onClick={() => onChange({ sidebar: !prefs.sidebar })}>{prefs.sidebar ? '隐藏批注栏' : '显示批注栏'}</button>
            </Row>
          )}
          {children}
        </div>
      )}
    </div>
  )
}
