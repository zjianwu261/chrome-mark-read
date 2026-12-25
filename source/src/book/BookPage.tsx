import { useEffect, useState } from 'react'
import { BOOK_COLORS, BookView } from '../shared/BookView'
import { getArticle } from '../shared/idb'
import type { SavedPageEntry } from '../shared/messages'
import { listPages } from '../shared/pages'
import { posKey, type ReadPos } from '../shared/readPos'
import { DEFAULT_PREFS, SIZE, THEMES, WIDTHS, loadPrefs, onPrefsChanged, savePrefs, type Prefs, type Theme } from '../shared/readerPrefs'
import { setArchived, setRating } from '../shared/folders'
import { Stars } from '../shared/Stars'

/** An e-book saved in 稍后阅读 (book/index.html#saved=<id>), shown in the list page's right pane or its own tab. */
export function BookPage() {
  const id = new URLSearchParams(location.hash.slice(1)).get('saved') ?? ''
  const [rec, setRec] = useState<SavedPageEntry>()
  const [file, setFile] = useState<Blob>()
  const [start, setStart] = useState<number>()
  const [error, setError] = useState<string>()
  const [prefs, setPrefsState] = useState<Prefs>(DEFAULT_PREFS)
  const [pct, setPct] = useState<number>()

  useEffect(() => { void loadPrefs().then(setPrefsState); return onPrefsChanged(setPrefsState) }, [])
  const setPrefs = (p: Prefs) => { setPrefsState(p); void savePrefs(p) }

  useEffect(() => {
    const look = async () => setRec((await listPages()).find((p) => p.id === id))
    void look()
    const onChange = (c: Record<string, chrome.storage.StorageChange>) => { if (c.savedPages) void look() }
    chrome.storage.local.onChanged.addListener(onChange)
    return () => chrome.storage.local.onChanged.removeListener(onChange)
  }, [id])

  useEffect(() => {
    if (!id) { setError('没有指定电子书。'); return }
    void (async () => {
      const pos = (await chrome.storage.local.get(posKey(id)))[posKey(id)] as ReadPos | undefined
      setStart(Number(pos?.ratio) || 0)
      let art = await getArticle(id).catch(() => undefined)
      if (!art?.book) {
        // Imported on another computer: fetch the file from Drive first.
        const res = await chrome.runtime.sendMessage({ type: 'PAGE_DOWNLOAD', id }).catch(() => undefined) as { ok: boolean; error?: string } | undefined
        if (!res?.ok) { setError(res?.error ?? '这本书不在这台电脑上，也没能从 Google Drive 下载。'); return }
        art = await getArticle(id).catch(() => undefined)
      }
      if (art?.book) setFile(art.book)
      else setError('找不到这本书的文件。')
    })()
  }, [id])

  useEffect(() => { if (rec?.title) document.title = `${rec.title} - MarkRead` }, [rec?.title])

  const onProgress = (f: number) => {
    setPct(Math.round(f * 100))
    void chrome.storage.local.set({ [posKey(id)]: { ratio: f, at: Date.now() } satisfies ReadPos })
  }
  const archive = () => void setArchived([id], !rec?.archived)

  const c = BOOK_COLORS[prefs.theme]
  const btn = 'rounded px-2 py-0.5 hover:opacity-80 disabled:opacity-30'
  return (
    <div className="flex h-full flex-col" style={{ background: c.bg, color: c.fg }}>
      <header className="flex shrink-0 items-center gap-2 border-b px-3 py-1.5 text-[13px]" style={{ borderColor: c.line }}>
        <span className="rounded px-1 text-[11px] font-medium" style={{ border: `1px solid ${c.line}` }}>{(rec?.format ?? 'BOOK').toUpperCase()}</span>
        <span className="min-w-0 flex-1 truncate font-medium">{rec?.title ?? ''}</span>
        {pct != null && <span style={{ color: c.muted }} className="tabular-nums">{pct}%</span>}
        <button className={btn} disabled={prefs.size <= SIZE.min} onClick={() => setPrefs({ ...prefs, size: prefs.size - 1 })} title="字号减小">A−</button>
        <button className={btn} disabled={prefs.size >= SIZE.max} onClick={() => setPrefs({ ...prefs, size: prefs.size + 1 })} title="字号增大">A+</button>
        <button className={btn} onClick={() => setPrefs({ ...prefs, font: prefs.font === 'sans' ? 'serif' : 'sans' })} title="切换黑体 / 宋体">{prefs.font === 'sans' ? '黑体' : '宋体'}</button>
        {(Object.keys(THEMES) as Theme[]).map((t) => (
          <button key={t} onClick={() => setPrefs({ ...prefs, theme: t })} title={THEMES[t].label} aria-pressed={prefs.theme === t}
            className="h-4 w-4 rounded-full" style={{ background: THEMES[t].swatch, border: `1px solid ${prefs.theme === t ? c.link : c.line}`, outline: prefs.theme === t ? `1px solid ${c.link}` : undefined }} />
        ))}
        {rec && <Stars value={rec.rating} size={14} onChange={(v) => void setRating(id, v)} />}
        {rec && <button className={btn} onClick={archive}>{rec.archived ? '取消归档' : '🗄 归档'}</button>}
      </header>
      <div className="min-h-0 flex-1">
        {error ? <p className="py-16 text-center text-sm text-red-600">{error}</p>
          : file && start != null ? <BookView file={file} format={rec?.format ?? 'epub'} start={start} colors={c} fontSize={prefs.size} font={prefs.font} maxWidth={WIDTHS[prefs.width]?.max ?? 800} onProgress={onProgress} />
          : <p className="py-16 text-center text-sm" style={{ color: c.muted }}>正在打开…</p>}
      </div>
    </div>
  )
}
