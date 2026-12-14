import { useEffect, useState } from 'react'
import { DEFAULT_PREFS, SIZE, THEMES, WIDTHS, loadPrefs, onPrefsChanged, savePrefs, type Prefs, type Theme, type Width } from '../shared/readerPrefs'

/** Reading controls for the embedded reader on the right; prefs go through storage, the reader follows. */
export function ReaderControls({ onOpenSettings }: { onOpenSettings: () => void }) {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS)

  useEffect(() => {
    void loadPrefs().then(setPrefs)
    return onPrefsChanged(setPrefs)
  }, [])

  const update = (patch: Partial<Prefs>) => {
    const next = { ...prefs, ...patch }
    setPrefs(next)
    void savePrefs(next)
  }

  const chip = (on: boolean) =>
    `border border-gray-200 px-2 py-1 text-[12px] disabled:opacity-40 ${on ? 'bg-gray-100 font-medium' : 'bg-white hover:bg-gray-50'}`

  return (
    <div className="flex-none space-y-2 border-t border-gray-200 bg-white px-4 py-3">
      <div className="flex items-center gap-1.5">
        <span className="flex">
          <button className={`${chip(prefs.font === 'sans')} rounded-l-md`} onClick={() => update({ font: 'sans' })}>无衬线</button>
          <button className={`${chip(prefs.font === 'serif')} -ml-px rounded-r-md`} style={{ fontFamily: 'serif' }} onClick={() => update({ font: 'serif' })}>衬线</button>
        </span>
        <span className="flex-1" />
        <button className={`${chip(false)} w-8 rounded-md`} disabled={prefs.size <= SIZE.min} onClick={() => update({ size: prefs.size - 1 })} title="缩小">A−</button>
        <span className="w-6 text-center text-[11px] text-gray-500">{prefs.size}</span>
        <button className={`${chip(false)} w-8 rounded-md`} disabled={prefs.size >= SIZE.max} onClick={() => update({ size: prefs.size + 1 })} title="放大">A+</button>
      </div>

      <div className="flex items-center gap-1.5">
        <span className="flex" role="group" aria-label="正文宽度" title="正文宽度">
          {(Object.keys(WIDTHS) as Width[]).map((w, i, all) => (
            <button key={w} className={`${chip(prefs.width === w)} ${i === 0 ? 'rounded-l-md' : i === all.length - 1 ? 'rounded-r-md' : ''} ${i ? '-ml-px' : ''}`}
              onClick={() => update({ width: w })}>{WIDTHS[w].label}</button>
          ))}
        </span>
        <span className="flex-1" />
        <button className={`${chip(prefs.sidebar)} rounded-md`} title="显示/隐藏右侧批注栏（窗口足够宽时）"
          onClick={() => update({ sidebar: !prefs.sidebar })}>批注栏</button>
      </div>

      <div className="flex items-center gap-1.5">
        <button onClick={onOpenSettings} title="设置" aria-label="设置"
          className="rounded-md border border-gray-200 bg-white px-2 py-1 text-[14px] leading-none text-gray-600 hover:bg-gray-50">⚙</button>
        <span className="flex-1" />
        {(Object.keys(THEMES) as Theme[]).map((t) => (
          <button key={t} onClick={() => update({ theme: t })} title={THEMES[t].label} aria-label={THEMES[t].label}
            className="h-6 w-6 rounded-full border-2"
            style={{ background: THEMES[t].swatch, borderColor: prefs.theme === t ? '#2563eb' : '#c7c7cc' }} />
        ))}
      </div>
    </div>
  )
}
