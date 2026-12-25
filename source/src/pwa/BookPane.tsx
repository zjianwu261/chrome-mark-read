import { useEffect, useMemo, useRef, useState } from 'react'
import { BOOK_COLORS, BookView, type BookSelection, type BookViewHandle } from '../shared/BookView'
import type { SavedPageEntry } from '../shared/messages'
import { WIDTHS, type Prefs } from '../shared/readerPrefs'
import { canShareToAnki, shareToAnki } from '../shared/selection'
import type { HighlightRecord } from '../shared/sync'
import { aiReady } from './ai'
import { Sheet, type Target } from './Annotate'
import { getKv, setKv } from './cache'
import { fetchBlob, NeedAuth } from './google'
import { editMarks, loadMarks, marksFor, onMarks } from './marks'
import { getPos, setPos } from './prefs'
import { takeShared, useBookShareReturn } from './shareReturn'

/** An e-book from Drive, paginated in the page (cached on the device after the first download). */
export function BookPane({ page, prefs, eink, margin, turnRef, onCached, onNeedSettings }: { page: SavedPageEntry; prefs: Prefs; eink: boolean; margin: number; turnRef: React.MutableRefObject<((dir: 1 | -1) => void) | undefined>; onCached: (id: string) => void; onNeedSettings: () => void }) {
  const [file, setFile] = useState<Blob>()
  const [err, setErr] = useState<string>()
  // Reopened after the tab was reloaded during 「Anki」's share sheet: the exact page, not just the rough fraction.
  const [sharedCfi] = useState(() => takeShared(page.id)?.cfi)
  useBookShareReturn(page.id, () => view.current?.location())
  const [box, setBox] = useState<{ top: number; bottom: number }>()
  useEffect(() => {
    let alive = true
    void (async () => {
      try {
        let blob = await getKv<Blob>('book:' + page.id).catch(() => undefined)
        if (!blob) {
          if (!page.driveFileId) throw new Error('这本书还没上传到 Google Drive：在电脑上打开稍后阅读同步一下。')
          blob = await fetchBlob(page.driveFileId)
          await setKv('book:' + page.id, blob).catch(() => {})
          onCached(page.id)
        }
        if (alive) setFile(blob)
      } catch (e) {
        if (alive) setErr(e instanceof NeedAuth ? '登录已过期：回到列表点「刷新」后再试。' : !navigator.onLine ? '没有网络，这本书还没有缓存到这台设备。' : e instanceof Error ? e.message : String(e))
      }
    })()
    return () => { alive = false }
  }, [page.id, page.driveFileId])
  // The book fills the screen between the top bar and the bottom buttons (it pages by itself, nothing scrolls).
  useEffect(() => {
    const measure = () => setBox({
      top: document.querySelector('.reader > header')?.getBoundingClientRect().bottom ?? 0,
      bottom: innerHeight - (document.querySelector('.reader .dock')?.getBoundingClientRect().top ?? innerHeight),
    })
    measure()
    addEventListener('resize', measure)
    return () => removeEventListener('resize', measure)
  }, [])
  const colors = BOOK_COLORS[eink ? 'eink' : prefs.theme]

  // 划词 in the book (Android / e-ink; iPhone later): same bottom bar and explanation sheet as articles,
  // marks stored under book:<page id> in highlights.json, positioned by CFI.
  const bookUrl = 'book:' + page.id
  const view = useRef<BookViewHandle>(null)
  turnRef.current = (d) => view.current?.turn(d)
  const [saved, setSaved] = useState<HighlightRecord>(() => marksFor(bookUrl))
  useEffect(() => { void loadMarks().then(() => setSaved(marksFor(bookUrl))); return onMarks(() => setSaved(marksFor(bookUrl))) }, [bookUrl])
  const [sel, setSel] = useState<BookSelection>()
  const [sheet, setSheet] = useState<{ target: Target; run?: boolean; note?: boolean }>()
  const touchSelect = useMemo(() => matchMedia('(pointer: coarse)').matches && !/iPhone|iPad|iPod/.test(navigator.userAgent), [])
  const marks = useMemo(() => Object.entries(saved).map(([id, m]) => ({ cfi: m.cfi ?? id, note: !!(m.note || m.explain?.length) })), [saved])
  const targetOf = (s: BookSelection): Target => {
    const mark = saved[s.cfi] ?? { start: { path: [-1], offset: 0 }, end: { path: [-1], offset: 0 }, text: s.text, cfi: s.cfi }
    return { id: s.cfi, mark, exists: !!saved[s.cfi], context: s.context, covering: saved[s.cfi] ? [s.cfi] : [] }
  }
  const done = () => { view.current?.clearSelection(); setSel(undefined) }
  const barBtn = (label: string, fn: () => void) => <button onPointerDown={(e) => e.preventDefault()} onClick={fn}>{label}</button>

  if (err) return <p className="py-16 text-center text-sm text-red-600">{err}</p>
  if (!file || !box) return <p className="muted py-16 text-center text-sm">正在从 Google Drive 下载…</p>
  return (
    <div className="fixed inset-x-0 z-0" style={{ top: box.top, bottom: box.bottom, paddingLeft: margin, paddingRight: margin, background: colors.bg }}>
      <BookView ref={view} file={file} format={page.format ?? 'epub'} start={getPos(page.id)} startCfi={sharedCfi} colors={colors} fontSize={prefs.size} font={prefs.font} eink={eink} maxWidth={WIDTHS[prefs.width]?.max ?? 800}
        onProgress={(f) => setPos(page.id, f)} touchSelect={touchSelect} onSelect={setSel} marks={marks}
        onMark={(cfi) => { const m = saved[cfi]; if (m) setSheet({ target: { id: cfi, mark: m, exists: true, context: '', covering: [cfi] } }) }} />
      {sel && !sheet && (() => {
        const t = targetOf(sel)
        return (
          <div className="sel-bar fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+12px)] z-30 mx-auto flex max-w-md overflow-hidden rounded-2xl shadow-lg">
            {barBtn('解释', () => { done(); if (!aiReady()) { onNeedSettings(); return } setSheet({ target: t, run: true }) })}
            {barBtn(t.exists ? '取消高亮' : '高亮', () => { done(); void editMarks(bookUrl, (s) => { if (t.exists) delete s[t.id]; else s[t.id] ??= t.mark }) })}
            {barBtn('整段', () => { view.current?.expandToParagraph() })}
            {t.exists && barBtn('笔记', () => { done(); setSheet({ target: t, note: true }) })}
            {canShareToAnki() && barBtn('Anki', () => { done(); void shareToAnki(sel.text, page.title) })}
            {barBtn('复制', () => { done(); void navigator.clipboard?.writeText(sel.text) })}
          </div>
        )
      })()}
      {sheet && <Sheet key={sheet.target.id + (sheet.run ? ':run' : '')} url={bookUrl} {...sheet} saved={saved}
        onClose={() => setSheet(undefined)} onNeedSettings={() => { setSheet(undefined); onNeedSettings() }}
        onRerun={() => setSheet({ target: sheet.target, run: true })} />}
    </div>
  )
}
