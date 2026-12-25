import { createElement, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BOOK_COLORS, BookView, type BookSelection, type BookViewHandle, type TocItem } from '../shared/BookView'
import { SHADOW_CSS } from '../content/styles'
import { Root, type ExternalSelection, type HighlightAction } from '../content/ui/Root'
import { LOCAL_HL_PREFIX, NOTE_MAX, dropExplain, editHighlights, pushExplain, type ExplainEntry, type ExplainMatch, type HighlightMark, type HighlightRecord } from '../shared/sync'
import { getArticle } from '../shared/idb'
import type { SavedPageEntry } from '../shared/messages'
import { listPages } from '../shared/pages'
import { posKey, type ReadPos } from '../shared/readPos'
import { DEFAULT_PREFS, SIZE, THEMES, WIDTHS, loadPrefs, onPrefsChanged, savePrefs, type Prefs, type Theme } from '../shared/readerPrefs'
import { setArchived, setRating } from '../shared/folders'
import { Stars } from '../shared/Stars'
import { ResizeHandle } from '../shared/ResizeHandle'

/** An e-book saved in 稍后阅读 (book/index.html#saved=<id>), shown in the list page's right pane or its own tab. */
export function BookPage() {
  const hash = new URLSearchParams(location.hash.slice(1))
  const id = hash.get('saved') ?? ''
  /** In the list page's right pane: its own 阅读设置 (font, size, width, theme) already drive the book, so not repeated here. */
  const embed = hash.get('embed') === '1'
  const [rec, setRec] = useState<SavedPageEntry>()
  const [file, setFile] = useState<Blob>()
  const [start, setStart] = useState<number>()
  const [error, setError] = useState<string>()
  const [prefs, setPrefsState] = useState<Prefs>(DEFAULT_PREFS)
  const [pct, setPct] = useState<number>()
  const view = useRef<BookViewHandle>(null)

  // ---- 目录 (right column): the book's table of contents, the current chapter marked; click to jump.
  const [toc, setToc] = useState<TocItem[]>()
  const [chapter, setChapter] = useState<string>()
  const [showToc, setShowTocState] = useState(() => (localStorage.getItem('mr-book-toc') ?? (innerWidth >= 900 ? '1' : '0')) === '1')
  const setShowToc = (on: boolean) => { setShowTocState(on); localStorage.setItem('mr-book-toc', on ? '1' : '0') }
  const TOC_W = { min: 160, max: 520, def: 240 }
  const [tocW, setTocW] = useState(() => Math.min(TOC_W.max, Math.max(TOC_W.min, Number(localStorage.getItem('mr-book-toc-w')) || TOC_W.def)))
  const tocBox = useRef<HTMLElement>(null)
  useEffect(() => { tocBox.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' }) }, [chapter, showToc, toc])

  // ---- Highlights: stored like the phone's (key book:<id>, one mark per CFI), synced through Drive with the rest.
  const hlUrl = 'book:' + id
  const hlKey = LOCAL_HL_PREFIX + hlUrl
  const [saved, setSaved] = useState<HighlightRecord>({})
  const savedRef = useRef(saved)
  savedRef.current = saved
  useEffect(() => {
    void chrome.storage.local.get(hlKey).then((r) => setSaved((r[hlKey] as HighlightRecord | undefined) ?? {}))
    const onChange = (c: Record<string, chrome.storage.StorageChange>) => { if (c[hlKey]) setSaved((c[hlKey].newValue as HighlightRecord | undefined) ?? {}) }
    chrome.storage.local.onChanged.addListener(onChange)
    return () => chrome.storage.local.onChanged.removeListener(onChange)
  }, [hlKey])
  const marks = useMemo(() => Object.entries(saved).map(([k, m]) => ({ cfi: m.cfi ?? k, note: !!(m.note || m.explain?.length) })), [saved])

  /** The toolbar's 高亮 / 取消高亮 / 笔记 / saved explanations for one passage — same behaviour as on web pages. */
  const actionFor = useCallback((cfi: string, text: string): HighlightAction => {
    const edit = (f: (s: HighlightRecord) => void) => editHighlights(hlUrl, f)
    const fresh = (): HighlightMark => ({ start: { path: [-1], offset: 0 }, end: { path: [-1], offset: 0 }, text, cfi })
    const m = savedRef.current[cfi]
    return {
      label: m ? '取消高亮' : '高亮',
      apply: async () => {
        await edit((s) => { if (s[cfi]) delete s[cfi]; else s[cfi] = fresh() })
        view.current?.clearSelection()
      },
      note: m?.note,
      setNote: (note: string) => edit((s) => {
        const t = s[cfi] ??= fresh()
        if (note) t.note = note.slice(0, NOTE_MAX)
        else delete t.note
      }),
      explains: m?.explain,
      addExplain: (entry: ExplainEntry) => edit((s) => { const t = s[cfi] ??= fresh(); t.explain = pushExplain(t.explain, entry) }),
      removeExplain: (match: ExplainMatch) => edit((s) => {
        const t = s[cfi]
        if (!t) return
        const left = dropExplain(t.explain, match)
        if (left) t.explain = left
        else delete t.explain
      }),
    }
  }, [hlUrl])

  // ---- The web pages' selection toolbar (解释 / 高亮 / 笔记 / 词典 / Anki / 复制 …), fed by the book's selections.
  const show = useRef<(s: ExternalSelection | null) => void>(() => {})
  const sourceRef = useRef({ url: '', title: '' })
  sourceRef.current = { url: rec?.url ?? '', title: rec?.title ?? '' }
  useEffect(() => {
    const host = document.createElement('div')
    host.id = 'instaexplain-host'
    document.documentElement.appendChild(host)
    const shadow = host.attachShadow({ mode: 'open' })
    const style = document.createElement('style')
    style.textContent = SHADOW_CSS
    const container = document.createElement('div')
    shadow.append(style, container)
    const root = createRoot(container)
    const subscribe = (f: (s: ExternalSelection | null) => void) => { show.current = f; return () => { show.current = () => {} } }
    root.render(createElement(Root, {
      host, isPdf: false, checkContext: () => true,
      getHighlightAction: () => undefined, // only the book's own selections get marks
      acceptRange: () => false, // header text: no toolbar
      getSource: () => sourceRef.current, subscribe,
    }))
    return () => { queueMicrotask(() => root.unmount()); host.remove() }
  }, [])
  const onSelect = (s: BookSelection | undefined) => {
    if (!s?.rects) { show.current(null); return }
    show.current({ text: s.text, context: s.context, rects: s.rects, highlightAction: actionFor(s.cfi, s.text) })
  }
  const onMark = (cfi: string, rects?: () => DOMRect[]) => {
    const m = savedRef.current[cfi]
    if (!m || !rects) return
    show.current({ text: m.text, context: '', rects, highlightAction: actionFor(cfi, m.text), opened: true })
  }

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

  // ---- 上下空白: space above / below the text (pages turn, so the last line shouldn't sit at the screen's edge).
  // Kept per computer, shared by the tab and the list page's right pane.
  const [pad, setPadState] = useState(loadPad)
  const setPad = (p: Pad) => { setPadState(p); localStorage.setItem(PAD_KEY, JSON.stringify(p)) }
  useEffect(() => {
    const f = (e: StorageEvent) => { if (e.key === PAD_KEY) setPadState(loadPad()) }
    addEventListener('storage', f)
    return () => removeEventListener('storage', f)
  }, [])
  const [padOpen, setPadOpen] = useState(false)
  const padPanel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!padOpen) return
    const close = (e: PointerEvent) => { if (!padPanel.current?.contains(e.target as Node)) setPadOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setPadOpen(false) }
    const away = () => setPadOpen(false) // a click into the book (its frames) takes the focus away
    setTimeout(() => addEventListener('pointerdown', close), 0)
    addEventListener('keydown', esc); addEventListener('blur', away)
    return () => { removeEventListener('pointerdown', close); removeEventListener('keydown', esc); removeEventListener('blur', away) }
  }, [padOpen])

  const c = BOOK_COLORS[prefs.theme]
  const btn = 'rounded px-2 py-0.5 hover:opacity-80 disabled:opacity-30'
  return (
    <div className="flex h-full flex-col" style={{ background: c.bg, color: c.fg }}>
      <header className="relative flex shrink-0 items-center gap-2 border-b px-3 py-1.5 text-[13px]" style={{ borderColor: c.line }}>
        <span className="rounded px-1 text-[11px] font-medium" style={{ border: `1px solid ${c.line}` }}>{(rec?.format ?? 'BOOK').toUpperCase()}</span>
        <span className="min-w-0 flex-1 truncate font-medium">{rec?.title ?? ''}</span>
        {pct != null && <span style={{ color: c.muted }} className="tabular-nums">{pct}%</span>}
        {!embed && (<>
        <button className={btn} disabled={prefs.size <= SIZE.min} onClick={() => setPrefs({ ...prefs, size: prefs.size - 1 })} title="字号减小">A−</button>
        <button className={btn} disabled={prefs.size >= SIZE.max} onClick={() => setPrefs({ ...prefs, size: prefs.size + 1 })} title="字号增大">A+</button>
        <button className={btn} onClick={() => setPrefs({ ...prefs, font: prefs.font === 'sans' ? 'serif' : 'sans' })} title="切换黑体 / 宋体">{prefs.font === 'sans' ? '黑体' : '宋体'}</button>
        {(Object.keys(THEMES) as Theme[]).map((t) => (
          <button key={t} onClick={() => setPrefs({ ...prefs, theme: t })} title={THEMES[t].label} aria-pressed={prefs.theme === t}
            className="h-4 w-4 rounded-full" style={{ background: THEMES[t].swatch, border: `1px solid ${prefs.theme === t ? c.link : c.line}`, outline: prefs.theme === t ? `1px solid ${c.link}` : undefined }} />
        ))}
        </>)}
        <button className={btn} onClick={() => setPadOpen(!padOpen)} aria-pressed={padOpen} title="调整正文上下的空白">↕ 上下</button>
        {padOpen && (
          <div ref={padPanel} className="absolute right-3 top-full z-20 mt-1 w-64 space-y-2 rounded-lg border p-3 shadow-lg" style={{ background: c.bg, borderColor: c.line }}>
            {(['top', 'bottom'] as const).map((k) => (
              <label key={k} className="flex items-center gap-2">
                <span className="w-8 shrink-0">{k === 'top' ? '上方' : '下方'}</span>
                <input type="range" min={0} max={PAD_MAX} step={10} value={pad[k]} className="min-w-0 flex-1"
                  onChange={(e) => setPad({ ...pad, [k]: Number(e.target.value) })} />
                <span className="w-12 shrink-0 text-right tabular-nums" style={{ color: c.muted }}>{pad[k]}px</span>
              </label>
            ))}
            <div className="flex justify-end">
              <button className={btn} style={{ color: c.muted }} disabled={pad.top === PAD_DEF.top && pad.bottom === PAD_DEF.bottom} onClick={() => setPad(PAD_DEF)}>恢复默认</button>
            </div>
          </div>
        )}
        {rec && <Stars value={rec.rating} size={14} onChange={(v) => void setRating(id, v)} />}
        {rec && <button className={btn} onClick={archive}>{rec.archived ? '取消归档' : '🗄 归档'}</button>}
        <button className={btn} onClick={() => setShowToc(!showToc)} aria-pressed={showToc} title={showToc ? '收起目录' : '显示目录'}>☰ 目录</button>
      </header>
      <div className="flex min-h-0 flex-1">
        {/* Pages turn rather than scroll: keep the last line well above the bottom edge, where it is comfortable to read. */}
        <div className="min-h-0 min-w-0 flex-1" style={{ paddingTop: pad.top, paddingBottom: pad.bottom }}>
        {error ? <p className="py-16 text-center text-sm text-red-600">{error}</p>
          : file && start != null ? <BookView file={file} format={rec?.format ?? 'epub'} start={start} colors={c} fontSize={prefs.size} font={prefs.font} maxWidth={WIDTHS[prefs.width]?.max ?? 800} onProgress={onProgress}
              ref={view} onSelect={onSelect} marks={marks} onMark={onMark} onToc={setToc} onChapter={setChapter} />
          : <p className="py-16 text-center text-sm" style={{ color: c.muted }}>正在打开…</p>}
        </div>
        {showToc && file && (
          <div className="relative shrink-0 border-l" style={{ width: tocW, borderColor: c.line }}>
          <nav ref={tocBox} className="h-full overflow-y-auto py-2 text-[13px] leading-snug" aria-label="目录">
            {toc == null ? null : toc.length ? <TocList items={toc} depth={0} current={chapter} colors={c} onPick={(href) => view.current?.goTo(href)} />
              : <p className="px-4 py-2" style={{ color: c.muted }}>这本书没有目录。</p>}
          </nav>
          {/* Drag the line between 目录 and the text to resize; double-click: back to the default width. */}
          <ResizeHandle edge="left" width={tocW} min={TOC_W.min} max={TOC_W.max} defaultWidth={TOC_W.def}
            onChange={setTocW} onCommit={(w) => localStorage.setItem('mr-book-toc-w', String(w))} />
          </div>
        )}
      </div>
    </div>
  )
}

interface Pad { top: number; bottom: number }
const PAD_KEY = 'mr-book-pad'
const PAD_MAX = 300
const PAD_DEF: Pad = { top: 0, bottom: 100 }
function loadPad(): Pad {
  try {
    const v = JSON.parse(localStorage.getItem(PAD_KEY) ?? 'null') as Partial<Pad> | null
    const n = (x: unknown, d: number) => typeof x === 'number' && x >= 0 ? Math.min(PAD_MAX, x) : d
    return { top: n(v?.top, PAD_DEF.top), bottom: n(v?.bottom, PAD_DEF.bottom) }
  } catch { return PAD_DEF }
}

/** One level of the table of contents; the chapter on screen is marked (and its parents slightly). */
function TocList({ items, depth, current, colors, onPick }: { items: TocItem[]; depth: number; current?: string; colors: { fg: string; muted: string; link: string; line: string }; onPick: (href: string) => void }) {
  const holds = (it: TocItem): boolean => it.href === current || !!it.subitems?.some(holds)
  return (
    <ul>
      {items.map((it, i) => {
        const here = !!current && it.href === current
        const inside = !here && holds(it)
        return (
          <li key={i}>
            <button disabled={!it.href} onClick={() => it.href && onPick(it.href)} aria-current={here}
              className="block w-full truncate py-1 pr-3 text-left hover:opacity-80" title={it.label?.trim()}
              style={{ paddingLeft: 16 + depth * 14, color: here ? colors.link : depth ? colors.muted : colors.fg, fontWeight: here || inside ? 600 : undefined,
                background: here ? `color-mix(in srgb, ${colors.link} 12%, transparent)` : undefined, borderLeft: `3px solid ${here ? colors.link : 'transparent'}` }}>
              {it.label?.trim() || '（无标题）'}
            </button>
            {!!it.subitems?.length && <TocList items={it.subitems} depth={depth + 1} current={current} colors={colors} onPick={onPick} />}
          </li>
        )
      })}
    </ul>
  )
}
