import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type {
  ExtractArticleRequest, ExtractArticleResponse, HighlightTextRequest, HighlightTextResponse, SavePageRequest, SavePageResponse,
} from '../shared/messages'
import { findTextRange, squash } from '../shared/findText'
import { LOCAL_HL_PREFIX, NOTE_MAX, editHighlights, type ExplainEntry, type HighlightRecord } from '../shared/sync'
import { getArticle } from '../shared/idb'
import { SHADOW_CSS } from '../content/styles'
import { Root, type HighlightAction } from '../content/ui/Root'
import { Markdown } from '../shared/Markdown'
import { MARKDOWN_CSS } from '../shared/markdownCss'
import { fetchRemoteArticle } from './remote'
import { rangeAtPoint } from '../shared/caret'

const OPEN_SAVED_KEY = 'readerOpenSaved'

type Theme = 'light' | 'sepia' | 'dark'
type Font = 'sans' | 'serif'
type Width = 'narrow' | 'medium' | 'wide' | 'full'
interface Prefs { theme: Theme; font: Font; size: number; width: Width; sidebar: boolean }

/** Article column width in the full-tab reader (the side panel is narrow anyway). */
const WIDTHS: Record<Width, { label: string; max: number | 'none' }> = {
  narrow: { label: '窄', max: 640 }, medium: { label: '中', max: 800 }, wide: { label: '宽', max: 1000 }, full: { label: '全宽', max: 'none' },
}
/** Annotations column appears from this viewport width on (tab mode). */
const SIDEBAR_MIN_VIEWPORT = 1100

const PREFS_KEY = 'readerPrefs'
const DEFAULT_PREFS: Prefs = { theme: 'light', font: 'sans', size: 17, width: 'medium', sidebar: true }
const SIZE = { min: 13, max: 26 }

type View =
  | { kind: 'loading'; message?: string }
  | { kind: 'error'; message: string; url?: string }
  | { kind: 'ready'; title: string; html: string; byline: string; siteName: string; url: string; savedAt?: string; remote?: boolean }

const DROP = 'script,style,link,meta,iframe,frame,object,embed,form,input,button,textarea,select,noscript,template,svg'

/** Page content comes from arbitrary sites: keep only inert markup. */
function sanitize(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  doc.querySelectorAll(DROP).forEach((el) => el.remove())
  for (const el of doc.body.querySelectorAll('*')) {
    for (const attr of [...el.attributes]) {
      const name = attr.name.toLowerCase()
      const value = attr.value.trim().toLowerCase()
      if (name.startsWith('on') || name === 'style' || name === 'class' || name === 'id'
        || ((name === 'href' || name === 'src' || name === 'xlink:href') && /^(javascript|vbscript|data:text)/.test(value))) {
        el.removeAttribute(attr.name)
      }
    }
    if (el.tagName === 'A') {
      el.setAttribute('target', '_blank')
      el.setAttribute('rel', 'noreferrer noopener')
    }
  }
  return doc.body.innerHTML
}

const isReadable = (url?: string) => !!url && /^(https?|file):/.test(url)

const formatDay = (iso: string) => new Date(iso).toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' })

/** Squashed-character offset of the range start inside `root` (see findTextRange). */
function squashedOffset(root: Node, range: Range): number {
  const before = document.createRange()
  before.setStart(root, 0)
  before.setEnd(range.startContainer, range.startOffset)
  return squash(before.toString()).length
}

// Standalone tab mode: reader/index.html?saved=<entryId> or ?url=<url>&title=<title>[&hl=<markId>].
const params = new URLSearchParams(location.search)
const PARAM_SAVED = params.get('saved') ?? ''
const PARAM_URL = params.get('url') ?? ''
const PARAM_TITLE = params.get('title') ?? ''
const PARAM_HL = params.get('hl') ?? ''
const TAB_MODE = !!(PARAM_SAVED || PARAM_URL)

export function Reader() {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS)
  const [view, setView] = useState<View>({ kind: 'loading' })
  const [tabId, setTabId] = useState<number>()
  const [savedId, setSavedId] = useState<string | undefined>(PARAM_SAVED || undefined)
  const [saving, setSaving] = useState(false)
  const [saveMsg, setSaveMsg] = useState<{ ok: boolean; text: string }>()
  const [needsConnect, setNeedsConnect] = useState(false)
  const [marks, setMarks] = useState<{ id: string; text: string; prefix?: string; note?: string; explain?: ExplainEntry[] }[]>([])
  const [editing, setEditing] = useState<{ id: string; draft: string }>()
  const content = useRef<HTMLDivElement>(null)
  const loadSeq = useRef(0)
  const tabIdRef = useRef<number>()
  const savedRef = useRef<string>()
  const refreshRef = useRef<() => void>(() => {})
  const painted = useRef(new Map<string, Range>())
  const flashed = useRef(false)
  const [paintRev, setPaintRev] = useState(0)
  const [vw, setVw] = useState(window.innerWidth)
  const [bars, setBars] = useState({ top: 45, bottom: 62 })
  const topBar = useRef<HTMLDivElement>(null)
  const bottomBar = useRef<HTMLDivElement>(null)
  const marksRef = useRef(marks)
  marksRef.current = marks

  useEffect(() => {
    void chrome.storage.local.get(PREFS_KEY).then((d) => d[PREFS_KEY] && setPrefs({ ...DEFAULT_PREFS, ...d[PREFS_KEY] }))
  }, [])
  const updatePrefs = (patch: Partial<Prefs>) => {
    const next = { ...prefs, ...patch }
    setPrefs(next)
    void chrome.storage.local.set({ [PREFS_KEY]: next })
  }

  const load = useCallback(async (tab: chrome.tabs.Tab | undefined) => {
    if (savedRef.current) return // a saved article stays put when tabs change
    const seq = ++loadSeq.current
    tabIdRef.current = tab?.id
    setTabId(tab?.id)
    setSaveMsg(undefined)
    if (tab?.id == null || !isReadable(tab.url)) {
      setView({ kind: 'error', message: '这个页面不支持阅读模式（浏览器内置页、扩展商店等）。' })
      return
    }
    setView({ kind: 'loading' })
    let res: ExtractArticleResponse | undefined
    try {
      res = await chrome.tabs.sendMessage(tab.id, { type: 'EXTRACT_ARTICLE' } satisfies ExtractArticleRequest, { frameId: 0 })
    } catch {
      res = { ok: false, error: '无法读取此页面。如果扩展是刚安装或刚更新的，请先刷新这个网页。' }
    }
    if (seq !== loadSeq.current || savedRef.current) return
    if (!res?.ok || !res.content) {
      setView({ kind: 'error', message: res?.error || '未能识别出正文。' })
      return
    }
    setView({
      kind: 'ready',
      title: res.title || tab.title || '',
      html: sanitize(res.content),
      byline: res.byline || '',
      siteName: res.siteName || '',
      url: res.url || tab.url || '',
    })
    window.scrollTo({ top: 0 })
  }, [])

  // Saved mode: show an article stored in IndexedDB instead of the active tab.
  const openSaved = useCallback(async (id: string | undefined) => {
    savedRef.current = id
    setSavedId(id)
    ++loadSeq.current
    setSaveMsg(undefined)
    if (!id) return refreshRef.current()
    setView({ kind: 'loading' })
    const a = await getArticle(id).catch(() => undefined)
    if (savedRef.current !== id) return
    if (!a) {
      setView({ kind: 'error', message: '这篇保存的正文在本机缓存里找不到了。' })
      return
    }
    setView({ kind: 'ready', title: a.title, html: sanitize(a.content), byline: a.byline, siteName: a.siteName, url: a.url, savedAt: a.savedAt })
    window.scrollTo({ top: 0 })
  }, [])

  useEffect(() => {
    if (!TAB_MODE) return
    let alive = true
    void (async () => {
      try {
        if (PARAM_SAVED) {
          setView({ kind: 'loading' })
          let a = await getArticle(PARAM_SAVED)
          // Saved on another device: fetch the HTML from Google Drive and cache it.
          if (!a) {
            setView({ kind: 'loading', message: '正在从 Google Drive 读取正文…' })
            const got = await chrome.runtime.sendMessage({ type: 'PAGE_DOWNLOAD', id: PARAM_SAVED }).catch(() => undefined)
            if (got?.ok) a = await getArticle(PARAM_SAVED)
          }
          if (!alive) return
          if (a) {
            document.title = a.title
            return setView({ kind: 'ready', title: a.title, html: sanitize(a.content), byline: a.byline, siteName: a.siteName, url: a.url, savedAt: a.savedAt })
          }
          // Last resort: Drive has no file (pending elsewhere, old entry) -> read the original page.
          const rec = (await chrome.storage.local.get('savedPages')).savedPages?.find((x: { id: string }) => x.id === PARAM_SAVED) as { url: string; title: string } | undefined
          if (!rec?.url) return setView({ kind: 'error', message: '找不到这篇保存的正文。' })
          setView({ kind: 'loading', message: '正在从原网页提取正文…' })
          try {
            const r = await fetchRemoteArticle(rec.url, rec.title)
            if (!alive) return
            document.title = r.title
            setView({ kind: 'ready', title: r.title, html: sanitize(r.content), byline: r.byline, siteName: r.siteName, url: r.url, remote: true })
          } catch (e) {
            if (alive) setView({ kind: 'error', message: `未能读取正文：${e instanceof Error ? e.message : String(e)}`, url: rec.url })
          }
        } else {
          setView({ kind: 'loading', message: '正在从原网页提取正文…' })
          const a = await fetchRemoteArticle(PARAM_URL, PARAM_TITLE)
          if (!alive) return
          document.title = a.title
          setView({ kind: 'ready', title: a.title, html: sanitize(a.content), byline: a.byline, siteName: a.siteName, url: a.url, remote: true })
        }
      } catch (e) {
        if (alive) setView({ kind: 'error', message: `未能读取正文：${e instanceof Error ? e.message : String(e)}`, url: PARAM_URL || undefined })
      }
    })()
    return () => { alive = false }
  }, [])

  useEffect(() => {
    if (TAB_MODE) return
    void chrome.storage.session.get(OPEN_SAVED_KEY).then((d) => d[OPEN_SAVED_KEY] && void openSaved(d[OPEN_SAVED_KEY]))
    const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'session' && changes[OPEN_SAVED_KEY]) void openSaved(changes[OPEN_SAVED_KEY].newValue)
    }
    chrome.storage.onChanged.addListener(listener)
    return () => chrome.storage.onChanged.removeListener(listener)
  }, [openSaved])

  const backToLive = () => {
    void chrome.storage.session.remove(OPEN_SAVED_KEY)
    void openSaved(undefined)
  }

  // Follow whichever tab is active in this panel's window.
  useEffect(() => {
    if (TAB_MODE) return
    let windowId: number | undefined
    const refresh = async () => {
      const [tab] = await chrome.tabs.query({ active: true, windowId })
      void load(tab)
    }
    refreshRef.current = () => void refresh()
    const onActivated = (info: chrome.tabs.TabActiveInfo) => {
      if (info.windowId === windowId) void refresh()
    }
    const onUpdated = (id: number, change: chrome.tabs.TabChangeInfo, tab: chrome.tabs.Tab) => {
      if (savedRef.current) return
      if (tab.active && tab.windowId === windowId && change.status === 'complete') void load(tab)
      else if (id === tabIdRef.current && change.url) setView({ kind: 'loading' })
    }
    void chrome.windows.getCurrent().then((w) => { windowId = w.id; void refresh() })
    chrome.tabs.onActivated.addListener(onActivated)
    chrome.tabs.onUpdated.addListener(onUpdated)
    return () => {
      chrome.tabs.onActivated.removeListener(onActivated)
      chrome.tabs.onUpdated.removeListener(onUpdated)
    }
  }, [load])

  // Highlights made on the page itself (also those synced from other devices).
  const pageUrl = view.kind === 'ready' ? view.url.split('#')[0] : ''
  useEffect(() => {
    if (!pageUrl) return setMarks([])
    const key = LOCAL_HL_PREFIX + pageUrl
    const show = (record?: HighlightRecord) =>
      setMarks(Object.entries(record ?? {}).map(([id, m]) => ({ id, text: m.text, prefix: m.prefix, note: m.note, explain: m.explain })))
    void chrome.storage.local.get(key).then((d) => show(d[key]))
    const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && changes[key]) show(changes[key].newValue)
    }
    chrome.storage.onChanged.addListener(listener)
    return () => chrome.storage.onChanged.removeListener(listener)
  }, [pageUrl])

  // Paint the page's highlights onto the panel's copy of the text.
  const html = view.kind === 'ready' ? view.html : ''
  useEffect(() => {
    if (typeof Highlight !== 'function' || !CSS.highlights) return
    const ink = new Highlight()
    const root = content.current
    painted.current = new Map()
    if (root) {
      for (const m of marks) {
        const range = findTextRange(root, m.text, m.prefix)
        if (range) { ink.add(range); painted.current.set(m.id, range) }
      }
    }
    const noteInk = new Highlight()
    for (const m of marks) { const r = painted.current.get(m.id); if (r && (m.note || m.explain?.length)) noteInk.add(r) }
    CSS.highlights.set('reader-mark', ink)
    CSS.highlights.set('reader-mark-note', noteInk)
    // Opened from the manager's 高亮 tab: scroll to the mark and flash it.
    let timer: number | undefined
    const target = PARAM_HL ? painted.current.get(PARAM_HL) : undefined
    if (target && !flashed.current) {
      flashed.current = true
      ;(target.startContainer.parentElement ?? content.current)?.scrollIntoView({ block: 'center' })
      const flash = new Highlight(target)
      CSS.highlights.set('reader-mark-flash', flash)
      timer = window.setTimeout(() => CSS.highlights.delete('reader-mark-flash'), 2500)
    }
    setPaintRev((n) => n + 1)
    return () => { CSS.highlights.delete('reader-mark'); CSS.highlights.delete('reader-mark-note'); if (timer) clearTimeout(timer) }
  }, [marks, html])

  /** Write a mark into storage under the page's URL (same record the page itself uses). */
  const writeMarks = (edit: (saved: HighlightRecord) => void) => editHighlights(pageUrl, edit)

  // The real selection toolbar (解释 / 高亮 / 词典 / custom) lives in a shadow root,
  // exactly as on web pages. The reader page scrolls as a document so Root's page
  // coordinates keep working and the toolbar stays attached to the selection.
  const highlightRef = useRef<(range: Range) => HighlightAction | undefined>(() => undefined)
  highlightRef.current = (range) => {
    const root = content.current
    if (!root || !pageUrl) return undefined
    const text = range.toString()
    if (!text.trim()) return undefined
    const inside = [...painted.current].filter(([, r]) =>
      r.compareBoundaryPoints(Range.START_TO_START, range) <= 0 && r.compareBoundaryPoints(Range.END_TO_END, range) >= 0)
    const before = document.createRange()
    before.setStart(root, 0)
    before.setEnd(range.startContainer, range.startOffset)
    const prefix = before.toString().slice(-80)
    const live = !savedRef.current ? tabIdRef.current : undefined
    const newMark = () => {
      const start = { path: [-1], offset: squashedOffset(root, range) }
      const end = { path: [-1], offset: start.offset + squash(text).length }
      return { id: JSON.stringify([start, end]), mark: { start, end, text, prefix } }
    }
    const existingId = inside[0]?.[0]
    const targetOf = (saved: HighlightRecord) => {
      let target = existingId ? saved[existingId] : undefined
      if (!target) { const m = newMark(); target = saved[m.id] ??= m.mark }
      return target
    }
    const setNote = (note: string) => writeMarks((saved) => {
      const target = targetOf(saved)
      if (note) target.note = note.slice(0, NOTE_MAX)
      else delete target.note
    })
    const addExplain = (entry: ExplainEntry) => writeMarks((saved) => { (targetOf(saved).explain ??= []).push(entry) })
    const removeExplain = (index: number) => writeMarks((saved) => {
      const target = existingId ? saved[existingId] : undefined
      target?.explain?.splice(index, 1)
      if (target && !target.explain?.length) delete target.explain
    })
    const known = marksRef.current.find((m) => m.id === existingId)
    if (inside.length) {
      return {
        label: '取消高亮',
        apply: async () => { await writeMarks((saved) => { for (const [id] of inside) delete saved[id] }) },
        note: known?.note,
        setNote, addExplain, removeExplain, explains: known?.explain,
      }
    }
    return {
      label: '高亮',
      setNote, addExplain, removeExplain,
      apply: async () => {
        if (live != null) {
          let res: HighlightTextResponse | undefined
          try {
            res = await chrome.tabs.sendMessage(live, { type: 'HIGHLIGHT_TEXT', text, prefix } satisfies HighlightTextRequest, { frameId: 0 })
          } catch { /* page unreachable: store the mark ourselves */ }
          if (res?.ok) return
        }
        const m = newMark()
        await writeMarks((saved) => { saved[m.id] = m.mark })
      },
    }
  }
  const getHighlightAction = useCallback((range: Range) => highlightRef.current(range), [])
  const sourceRef = useRef({ url: '', title: '' })
  sourceRef.current = view.kind === 'ready' ? { url: view.url, title: view.title } : { url: '', title: '' }
  const getMarkAtPoint = useCallback((x: number, y: number) => {
    const hit = rangeAtPoint(painted.current, x, y)
    return hit ? highlightRef.current(hit[1]) : undefined
  }, [])
  const acceptRange = useCallback((range: Range) => !!content.current?.contains(range.commonAncestorContainer), [])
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
    root.render(createElement(Root, { host, isPdf: false, checkContext: () => true, getHighlightAction, acceptRange, getMarkAtPoint, getSource: () => sourceRef.current }))
    return () => { queueMicrotask(() => root.unmount()); host.remove() }
  }, [getHighlightAction, acceptRange, getMarkAtPoint])

  const unmark = async (id: string) => {
    if (pageUrl) await editHighlights(pageUrl, (saved) => { delete saved[id] })
  }

  const saveNote = async (id: string, draft: string) => {
    await writeMarks((saved) => {
      if (!saved[id]) return
      if (draft.trim()) saved[id].note = draft.trim().slice(0, NOTE_MAX)
      else delete saved[id].note
    })
    setEditing(undefined)
  }

  const canSave = TAB_MODE ? view.kind === 'ready' && !!view.remote : !savedId
  const showBack = !TAB_MODE && !!savedId

  const save = async () => {
    setSaving(true)
    setSaveMsg(undefined)
    try {
      setNeedsConnect(false)
      const article = TAB_MODE && view.kind === 'ready'
        ? { title: view.title, content: view.html, byline: view.byline, siteName: view.siteName, url: view.url } : undefined
      const res: SavePageResponse = await chrome.runtime.sendMessage({ type: 'SAVE_PAGE', tabId, article } satisfies SavePageRequest)
      setSaveMsg(res.ok
        ? { ok: res.status === 'uploaded', text: res.message ?? '已保存' }
        : { ok: false, text: res.error || '保存失败' })
      setNeedsConnect(res.status === 'offline')
    } catch (e) {
      setSaveMsg({ ok: false, text: e instanceof Error ? e.message : '保存失败' })
    } finally {
      setSaving(false)
    }
  }

  useEffect(() => {
    const onResize = () => setVw(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  useLayoutEffect(() => {
    const top = topBar.current?.offsetHeight ?? 45
    const bottom = bottomBar.current?.offsetHeight ?? 62
    setBars((b) => (b.top === top && b.bottom === bottom ? b : { top, bottom }))
  })

  const sidebarVisible = TAB_MODE && vw >= SIDEBAR_MIN_VIEWPORT && prefs.sidebar && view.kind === 'ready'
  /** Scroll the article to a mark and flash it. */
  const flashMark = (id: string) => {
    const r = painted.current.get(id)
    if (!r) return
    ;(r.startContainer.parentElement ?? content.current)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    CSS.highlights.set('reader-mark-flash', new Highlight(r))
    window.setTimeout(() => CSS.highlights.delete('reader-mark-flash'), 2500)
  }
  // Document order (marks the text search could not place go last).
  const orderedMarks = [...marks].sort((a, b) => {
    const ra = painted.current.get(a.id)
    const rb = painted.current.get(b.id)
    if (ra && rb) { try { return ra.compareBoundaryPoints(Range.START_TO_START, rb) } catch { return 0 } }
    return ra ? -1 : rb ? 1 : 0
  })
  void paintRev

  const markItem = (m: (typeof marks)[number], side: boolean) => (
    <li key={m.id} data-mark={m.id} className="mb-3">
      <div className="flex items-start gap-1">
        <button className={`min-w-0 flex-1 rounded px-1 text-left ${side ? 'line-clamp-3 hover:brightness-95' : ''}`}
          style={{ background: 'rgba(250, 204, 21, .28)' }} title="定位到这条高亮" onClick={() => flashMark(m.id)}>{m.text}</button>
        <button className="muted px-1 hover:text-[var(--link)]" title="编辑笔记" aria-label="编辑笔记"
          onClick={() => setEditing({ id: m.id, draft: m.note ?? '' })}>✎</button>
        <button className="muted px-1 hover:text-red-600" title="删除这条高亮" aria-label="删除这条高亮"
          onClick={() => void unmark(m.id)}>✕</button>
      </div>
      {editing?.id === m.id ? (
        <div className="mt-1">
          <textarea className="w-full rounded border p-1.5 text-[.95em]" rows={3} maxLength={NOTE_MAX} autoFocus
            style={{ background: 'var(--panel)', borderColor: 'var(--line)' }}
            value={editing.draft} onChange={(e) => setEditing({ id: m.id, draft: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void saveNote(m.id, editing.draft)
              else if (e.key === 'Escape') setEditing(undefined)
            }} />
          <div className="mt-1 flex gap-2">
            <button className="chip rounded px-2 py-0.5" onClick={() => void saveNote(m.id, editing.draft)}>保存</button>
            <button className="chip rounded px-2 py-0.5" onClick={() => setEditing(undefined)}>取消</button>
          </div>
        </div>
      ) : m.note && <div className="note-text muted mt-0.5 whitespace-pre-wrap border-l-2 pl-2" style={{ borderColor: 'var(--line)' }}>{m.note}</div>}
      {m.explain?.map((e, i) => (
        <details key={i} open className="explain-item group mt-1">
          <summary className="muted cursor-pointer">
            {e.action}<span className="group-open:hidden"> · {(e.text ?? '').replace(/\s+/g, ' ').slice(0, 40)}…</span>{' '}
            <span className="group-open:hidden" style={{ color: 'var(--link)' }}>展开</span>
            <span className="hidden group-open:inline" style={{ color: 'var(--link)' }}>收起</span>
          </summary>
          <Markdown text={e.text} />
          <button className="muted text-[.9em] hover:text-red-600" onClick={() => void writeMarks((saved) => {
            saved[m.id]?.explain?.splice(i, 1)
            if (saved[m.id] && !saved[m.id].explain?.length) delete saved[m.id].explain
          })}>删除这条解释</button>
        </details>
      ))}
    </li>
  )

  const openOptions = () => chrome.runtime.openOptionsPage()
  const openManager = () => chrome.tabs.create({ url: chrome.runtime.getURL('saved/index.html') })

  return (
    <div className="reader flex min-h-screen flex-col" data-theme={prefs.theme}>
      {/* Typography toolbar, like Chrome's own reading mode */}
      <div ref={topBar} className="bar sticky top-0 z-20 flex flex-none items-center gap-1 border-b px-3 py-2 text-[13px]">
        <button className="chip rounded-md px-2 py-1" aria-pressed={prefs.font === 'sans'} onClick={() => updatePrefs({ font: 'sans' })}>无衬线</button>
        <button className="chip rounded-md px-2 py-1" aria-pressed={prefs.font === 'serif'} onClick={() => updatePrefs({ font: 'serif' })} style={{ fontFamily: 'serif' }}>衬线</button>
        <span className="mx-1" />
        <button className="chip h-7 w-7 rounded-md" disabled={prefs.size <= SIZE.min} onClick={() => updatePrefs({ size: prefs.size - 1 })} title="缩小">A−</button>
        <button className="chip h-7 w-7 rounded-md" disabled={prefs.size >= SIZE.max} onClick={() => updatePrefs({ size: prefs.size + 1 })} title="放大">A+</button>
        {TAB_MODE && (
          <>
            <span className="mx-1" />
            <span className="flex" role="group" aria-label="正文宽度" title="正文宽度">
              {(Object.keys(WIDTHS) as Width[]).map((w, i, all) => (
                <button key={w} className={`chip px-2 py-1 ${i === 0 ? 'rounded-l-md' : i === all.length - 1 ? 'rounded-r-md' : ''}`}
                  style={i ? { marginLeft: -1 } : undefined} aria-pressed={prefs.width === w} data-width={w}
                  onClick={() => updatePrefs({ width: w })}>{WIDTHS[w].label}</button>
              ))}
            </span>
            {vw >= SIDEBAR_MIN_VIEWPORT && (
              <button className="chip ml-1 rounded-md px-2 py-1" aria-pressed={prefs.sidebar} data-sidebar-toggle
                title="显示/隐藏右侧批注栏" onClick={() => updatePrefs({ sidebar: !prefs.sidebar })}>批注栏 ⟷</button>
            )}
          </>
        )}
        <span className="flex-1" />
        {(['light', 'sepia', 'dark'] as Theme[]).map((t) => (
          <button key={t} onClick={() => updatePrefs({ theme: t })} aria-pressed={prefs.theme === t}
            title={{ light: '浅色', sepia: '米色', dark: '深色' }[t]}
            aria-label={{ light: '浅色', sepia: '米色', dark: '深色' }[t]}
            className="h-6 w-6 rounded-full border-2"
            style={{
              background: { light: '#ffffff', sepia: '#f4ecd8', dark: '#1e1f22' }[t],
              borderColor: prefs.theme === t ? '#2563eb' : '#c7c7cc',
            }} />
        ))}
      </div>

      <div className="flex flex-1 items-start">
      <div className="min-w-0 flex-1 px-5 py-6">
        {view.kind === 'loading' && <p className="muted py-16 text-center text-sm">{view.message ?? '正在提取正文…'}</p>}
        {view.kind === 'error' && (
          <div className="py-16 text-center text-sm leading-relaxed">
            <p className="muted">{view.message}</p>
            {view.url && <button className="chip mt-4 rounded-lg px-3 py-2" onClick={() => void chrome.tabs.create({ url: view.url })}>打开原网页</button>}
          </div>
        )}
        {view.kind === 'ready' && (
          <article className="reader-article mx-auto" data-font={prefs.font}
            style={{ fontSize: prefs.size, maxWidth: TAB_MODE ? WIDTHS[prefs.width].max : 680 }}>
            {(savedId || TAB_MODE) && (
              <div className="muted mb-3 flex flex-wrap items-center gap-2 text-[.78em]">
                <span className="rounded px-1.5 py-0.5" style={{ background: 'var(--panel)' }}>
                  {view.remote ? '已从原网页提取 · 已缓存' : `已保存${view.savedAt ? ` · ${formatDay(view.savedAt)}` : ''}`}
                </span>
                <button className="chip rounded-md px-2 py-0.5" onClick={() => void chrome.tabs.create({ url: view.url })}>打开原网页</button>
                {showBack && <button className="chip rounded-md px-2 py-0.5" onClick={backToLive}>返回当前网页</button>}
              </div>
            )}
            <h1>{view.title}</h1>
            <p className="muted" style={{ fontSize: '.8em', margin: '0 0 1.6em' }}>
              {[view.byline, view.siteName].filter(Boolean).join(' · ')}
            </p>
            <div ref={content} dangerouslySetInnerHTML={{ __html: view.html }} />
            <style>{MARKDOWN_CSS}</style>
            {marks.length > 0 && !sidebarVisible && (
              <section className="mt-10 border-t pt-4" style={{ borderColor: 'var(--line)', fontSize: '.88em' }}>
                <h2 style={{ marginTop: 0 }}>本页高亮（{marks.length}）</h2>
                <ul>{orderedMarks.map((m) => markItem(m, false))}</ul>
              </section>
            )}
          </article>
        )}
      </div>
      {sidebarVisible && (
        <aside className="reader-notes sticky flex-none overflow-y-auto border-l px-4 py-4" data-notes
          style={{ top: bars.top, height: `calc(100vh - ${bars.top + bars.bottom}px)`, width: 360, borderColor: 'var(--line)', fontSize: 14 }}>
          <h2 className="mb-3 text-[15px] font-semibold">本页高亮与解释（{marks.length}）</h2>
          {marks.length === 0
            ? <p className="muted text-[13px] leading-relaxed">在正文里选中文字，用工具栏的「高亮」「笔记」或「解释」，会列在这里。</p>
            : <ul>{orderedMarks.map((m) => markItem(m, true))}</ul>}
        </aside>
      )}
      </div>

      {/* Save bar at the bottom of the panel */}
      <div ref={bottomBar} className="bar sticky bottom-0 z-20 flex-none border-t px-3 py-2.5">
        {saveMsg && (
          <p className={`mb-2 break-all text-xs ${saveMsg.ok ? 'text-emerald-600' : 'text-red-600'}`} title={saveMsg.text}>{saveMsg.text}</p>
        )}
        {needsConnect && (
          <p className="mb-2 text-xs">
            <button className="underline" style={{ color: 'var(--link)' }} onClick={openOptions}>去设置连接 Google Drive</button>
          </p>
        )}
        <div className="flex gap-2">
          <button onClick={openOptions} className="chip rounded-lg px-2.5 py-2 text-[15px] leading-none" title="设置" aria-label="设置">⚙</button>
          {canSave && (
            <button onClick={save} disabled={saving || view.kind !== 'ready'}
              className="flex-1 rounded-lg bg-[#2563EB] px-3 py-2 text-[13px] font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-50">
              {saving ? '保存中…' : TAB_MODE ? '保存正文' : '保存正文'}
            </button>
          )}
          {showBack && (
            <button onClick={backToLive} className="chip flex-1 rounded-lg px-3 py-2 text-[13px]">返回当前网页</button>
          )}
          <button onClick={openManager} className="chip rounded-lg px-3 py-2 text-[13px]">管理</button>
        </div>
      </div>
    </div>
  )
}
