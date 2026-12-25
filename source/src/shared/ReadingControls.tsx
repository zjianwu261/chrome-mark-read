import { SIZE, THEMES, WIDTHS, type Prefs, type Theme, type Width } from './readerPrefs'

const edge = (part: number) => `color-mix(in srgb, currentColor ${part}%, transparent)`

/**
 * Font, size, width, notes column and colours in one row above the text — the same on the article and the
 * e-book page. Drawn from the surrounding text colour, so it fits every theme.
 */
export function ReadingControls({ prefs, onChange, width = true, sidebar = false }: {
  prefs: Prefs
  onChange: (patch: Partial<Prefs>) => void
  /** Offer the text width (pointless in a narrow panel). */
  width?: boolean
  /** Offer the notes column (article page, when the window is wide enough for it). */
  sidebar?: boolean
}) {
  const btn = (on: boolean, more: React.CSSProperties = {}): React.CSSProperties => ({
    border: `1px solid ${edge(18)}`, background: on ? edge(9) : 'transparent', fontWeight: on ? 600 : undefined, padding: '3px 7px', lineHeight: 1.3, whiteSpace: 'nowrap', ...more,
  })
  /** Buttons of one choice, joined together. */
  const joined = (i: number, n: number): React.CSSProperties => ({ marginLeft: i ? -1 : 0, borderRadius: i === 0 ? '6px 0 0 6px' : i === n - 1 ? '0 6px 6px 0' : 0 })
  const alone = { borderRadius: 6 }
  return (
    <div data-reading-controls className="flex flex-none items-center gap-2 text-[12px]">
      <span className="flex" role="group" aria-label="字体">
        <button style={btn(prefs.font === 'sans', joined(0, 2))} aria-pressed={prefs.font === 'sans'} onClick={() => onChange({ font: 'sans' })}>无衬线</button>
        <button style={btn(prefs.font === 'serif', { ...joined(1, 2), fontFamily: 'serif' })} aria-pressed={prefs.font === 'serif'} onClick={() => onChange({ font: 'serif' })}>衬线</button>
      </span>
      <span className="flex items-center gap-1" role="group" aria-label="字号">
        <button style={btn(false, alone)} className="disabled:opacity-40" disabled={prefs.size <= SIZE.min} onClick={() => onChange({ size: prefs.size - 1 })} title="缩小">A−</button>
        <span className="w-5 text-center text-[11px] tabular-nums opacity-60">{prefs.size}</span>
        <button style={btn(false, alone)} className="disabled:opacity-40" disabled={prefs.size >= SIZE.max} onClick={() => onChange({ size: prefs.size + 1 })} title="放大">A+</button>
      </span>
      {width && (
        <span className="flex" role="group" aria-label="正文宽度" title="正文宽度">
          {(Object.keys(WIDTHS) as Width[]).map((w, i, all) => (
            <button key={w} data-width={w} style={btn(prefs.width === w, joined(i, all.length))} aria-pressed={prefs.width === w} onClick={() => onChange({ width: w })}>{WIDTHS[w].label}</button>
          ))}
        </span>
      )}
      {sidebar && <button data-sidebar-toggle style={btn(prefs.sidebar, alone)} aria-pressed={prefs.sidebar} title="显示 / 隐藏右侧批注栏" onClick={() => onChange({ sidebar: !prefs.sidebar })}>批注栏</button>}
      <span className="flex items-center gap-1.5" role="group" aria-label="配色">
        {(Object.keys(THEMES) as Theme[]).map((t) => (
          <button key={t} onClick={() => onChange({ theme: t })} aria-pressed={prefs.theme === t} title={THEMES[t].label} aria-label={THEMES[t].label}
            className="h-5 w-5 rounded-full border-2" style={{ background: THEMES[t].swatch, borderColor: prefs.theme === t ? '#2563eb' : '#c7c7cc' }} />
        ))}
      </span>
    </div>
  )
}
