import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type {
  ExtractArticleRequest, ExtractArticleResponse, HighlightTextRequest, HighlightTextResponse,
} from '../shared/messages'
import { TextIndex, squash } from '../shared/findText'
import { openSavedPages } from '../shared/openSaved'
import { jumpToBookAnchor, sanitize } from '../shared/sanitize'
import { LOCAL_HL_PREFIX, NOTE_MAX, dropExplain, editHighlights, pushExplain, type ExplainMatch, type ExplainEntry, type HighlightRecord } from '../shared/sync'
import { getArticle } from '../shared/idb'
import { mountToolbar } from '../content/ui/mountToolbar'
import type { HighlightAction } from '../content/ui/Root'
import { Markdown } from '../shared/Markdown'
import { MARKDOWN_CSS } from '../shared/markdownCss'
import { fetchRemoteArticle } from './remote'
import { rangeAtPoint } from '../shared/caret'
import { READ_DONE, posKey, type ReadPos } from '../shared/readPos'
import { listPages } from '../shared/pages'
import { setArchived, setRating } from '../shared/folders'
import { Stars } from '../shared/Stars'
import { SAVED_PAGES_KEY } from '../shared/messages'
import { askAndDelete } from '../shared/deletePage'
import { ResizeHandle } from '../shared/ResizeHandle'
import { ReadingProgress } from '../shared/ReadingProgress'
import { ArticleTocList, useArticleToc } from '../shared/ArticleToc'
import { DEFAULT_PREFS, NOTES_WIDTH, SIZE, THEMES, WIDTHS, loadPrefs, onPrefsChanged, savePrefs, type Prefs, type Theme, type Width } from '../shared/readerPrefs'

const OPEN_SAVED_KEY = 'readerOpenSaved'

/** Annotations column appears from this viewport width on (tab mode; narrower when embedded). */
const SIDEBAR_MIN_VIEWPORT = 1100
const SIDEBAR_MIN_EMBED = 900

type View =
  | { kind: 'loading'; message?: string }
  | { kind: 'error'; message: string; url?: string }
  | { kind: 'ready'; title: string; html: string; byline: string; siteName: string; url: string; savedAt?: string; remote?: boolean }

const isReadable = (url?: string) => !!url && /^(https?|file):/.test(url)

const formatDay = (iso: string) => new Date(iso).toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' })

/** Squashed-character offset of the range start inside `root` (see TextIndex). */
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
// Embedded in the 稍后阅读 page: that page owns the controls, so no top/bottom bars here.
const EMBED = params.get('embed') === '1'

export function Reader() {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS)
  const [view, setView] = useState<View>({ kind: 'loading' })
  const [savedId, setSavedId] = useState<string | undefined>(PARAM_SAVED || undefined)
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
  const [bars, setBars] = useState({ top: 45, bottom: 0 })
  const topBar = useRef<HTMLDivElement>(null)
  // 目录 tab in the right column: a converted book's chapters, or the article's headings.
  const toc = useArticleToc(content, view.kind === 'ready' ? view.html : '')
  const [tabPick, setTabPick] = useState<'toc' | 'marks'>()
  const [tocOpen, setTocOpen] = useState(false) // window too narrow for the column: 目录 as an overlay
  const notesTab = toc.entries.length ? tabPick ?? (toc.fromBook ? 'toc' : 'marks') : 'marks'
  // A converted e-book's 目录 / in-book links (#mrb-…): scroll there, below the sticky toolbar.
  useEffect(() => {
    const f = (e: MouseEvent) => { jumpToBookAnchor(e, topBar.current?.getBoundingClientRect().bottom ?? 0) }
    document.addEventListener('click', f)
    return () => document.removeEventListener('click', f)
  }, [])
  const marksRef = useRef(marks)
  marksRef.current = marks

  useEffect(() => {
    void loadPrefs().then(setPrefs)
    return onPrefsChanged(setPrefs)
  }, [])
  const updatePrefs = (patch: Partial<Prefs>) => {
    const next = { ...prefs, ...patch }
    setPrefs(next)
    void savePrefs(next)
  }

  const load = useCallback(async (tab: chrome.tabs.Tab | undefined) => {
    if (savedRef.current) return // a saved article stays put when tabs change
    const seq = ++loadSeq.current
    tabIdRef.current = tab?.id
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

  // ---- Archive the saved article being read (稍后阅读) ----
  const archiveId = savedId || PARAM_SAVED || ''
  const [archived, setArchivedState] = useState<boolean>()
  const [rating, setRatingState] = useState<number>()
  // 重新抓取: re-extract the original page into this saved article, then show the new copy.
  const [refetching, setRefetching] = useState<string>()
  const refetch = async () => {
    if (!archiveId || refetching === '正在重新抓取…') return
    setRefetching('正在重新抓取…')
    const res = await chrome.runtime.sendMessage({ type: 'PAGE_REFETCH', id: archiveId }).catch((e) => ({ ok: false, error: String(e) })) as { ok: boolean; error?: string }
    if (res?.ok) location.reload()
    else setRefetching(`重新抓取失败：${res?.error ?? '后台没有响应'}`)
  }
  useEffect(() => {
    if (!archiveId) return setArchivedState(undefined)
    const look = () => void listPages().then((l) => { const rec = l.find((p) => p.id === archiveId); setArchivedState(!!rec?.archived); setRatingState(rec?.rating) })
    look()
    const listener = (c: Record<string, chrome.storage.StorageChange>, area: string) => { if (area === 'local' && c[SAVED_PAGES_KEY]) look() }
    chrome.storage.onChanged.addListener(listener)
    return () => chrome.storage.onChanged.removeListener(listener)
  }, [archiveId])

  const remove = async (title: string) => {
    if (!await askAndDelete({ id: archiveId, title }) || EMBED) return // embedded: the list moves on to the next one
    if (TAB_MODE) setView({ kind: 'error', message: '已删除，可以关闭这个页面了。' })
    else backToLive()
  }

  // ---- Reading position: remember how far this article was read, come back to it next time ----
  const readKey = view.kind === 'ready' ? posKey(savedId || PARAM_SAVED || undefined, view.url) : ''
  const [resumed, setResumed] = useState<number>()
  useEffect(() => {
    setResumed(undefined)
    if (!readKey || !html) return
    let restoring = true
    let userMoved = false
    let timer: number | undefined
    const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight
    const save = () => {
      const max = maxScroll()
      if (max <= 0 || restoring) return // still jumping back to the old place: this isn't reading
      const ratio = Math.min(1, Math.max(0, window.scrollY / max))
      void chrome.storage.local.set({ [readKey]: { ratio, at: Date.now() } satisfies ReadPos })
    }
    const onScroll = () => {
      if (restoring) return
      clearTimeout(timer)
      timer = window.setTimeout(save, 400)
    }
    // Any real interaction ends the restore phase (programmatic scrolls must not be saved as reading).
    const onUser = () => { userMoved = true; restoring = false }
    const apply = (ratio: number) => window.scrollTo({ top: ratio * Math.max(0, maxScroll()) })
    const timers: number[] = []
    if (PARAM_HL) restoring = false // jumping to a highlight wins
    else {
      void chrome.storage.local.get(readKey).then((d) => {
        const p = d[readKey] as ReadPos | undefined
        if (p && p.ratio > 0.01 && p.ratio < READ_DONE) {
          apply(p.ratio)
          setResumed(p.ratio)
          // Images load late and push the text down: re-apply while the user has not moved yet.
          for (const ms of [400, 1200, 2500]) timers.push(window.setTimeout(() => { if (!userMoved) apply(p.ratio) }, ms))
          timers.push(window.setTimeout(() => { restoring = false }, 2600))
          timers.push(window.setTimeout(() => setResumed(undefined), 6000))
        } else restoring = false
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('pagehide', save)
    const userEvents = ['wheel', 'keydown', 'pointerdown', 'touchstart'] as const
    for (const ev of userEvents) window.addEventListener(ev, onUser, { passive: true })
    return () => {
      save()
      clearTimeout(timer)
      timers.forEach(clearTimeout)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('pagehide', save)
      for (const ev of userEvents) window.removeEventListener(ev, onUser)
    }
  }, [readKey, html])
  useEffect(() => {
    if (typeof Highlight !== 'function' || !CSS.highlights) return
    const ink = new Highlight()
    const root = content.current
    painted.current = new Map()
    if (root && marks.length) {
      const index = new TextIndex(root)
      for (const m of marks) {
        const range = index.find(m.text, m.prefix)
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
    // Selections in the notes column get the toolbar too, but marks only live in the article text.
    if (!root.contains(range.commonAncestorContainer)) return undefined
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
    // Explanations belong to exactly the selected text: a word picked inside a longer highlight gets its own
    // mark for them (else it would show / save the longer passage's explanation).
    const flat = (s?: string) => (s ?? '').replace(/\s+/g, ' ').trim()
    const known = marksRef.current.find((m) => m.id === existingId)
    const exactId = existingId && flat(known?.text) === flat(text) ? existingId : undefined
    const explainTarget = (saved: HighlightRecord) => {
      if (exactId && saved[exactId]) return saved[exactId]
      const m = newMark()
      return saved[m.id] ??= m.mark
    }
    const addExplain = (entry: ExplainEntry) => writeMarks((saved) => { const t = explainTarget(saved); t.explain = pushExplain(t.explain, entry) })
    const removeExplain = (match: ExplainMatch) => writeMarks((saved) => {
      const id = exactId ?? newMark().id
      const target = saved[id]
      if (!target) return
      const left = dropExplain(target.explain, match)
      if (left) target.explain = left
      else delete target.explain
      // A highlight that only existed to hold this answer goes away with it.
      if (!exactId && !target.note && !target.explain) delete saved[id]
    })
    const explains = exactId ? known?.explain : marksRef.current.find((m) => m.id === newMark().id)?.explain
    if (inside.length) {
      return {
        label: '取消高亮',
        apply: async () => { await writeMarks((saved) => { for (const [id] of inside) delete saved[id] }) },
        note: known?.note,
        setNote, addExplain, removeExplain, explains,
      }
    }
    return {
      label: '高亮',
      setNote, addExplain, removeExplain, explains,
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
    const act = hit && highlightRef.current(hit[1])
    return act ? { ...act, range: hit[1] } : undefined
  }, [])
  /** Article text, plus the 高亮与解释 column / list (解释 · 词典 · Anki work there; 高亮 / 笔记 only in the article). */
  const acceptRange = useCallback((range: Range) => {
    const node = range.commonAncestorContainer
    if (content.current?.contains(node)) return true
    const el = node.nodeType === Node.ELEMENT_NODE ? node as Element : node.parentElement
    return !!el?.closest('[data-notes]')
  }, [])
  useEffect(() => mountToolbar({ getHighlightAction, acceptRange, getMarkAtPoint, getSource: () => sourceRef.current }), [getHighlightAction, acceptRange, getMarkAtPoint])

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

  const showBack = !TAB_MODE && !!savedId


  useEffect(() => {
    const onResize = () => setVw(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  useLayoutEffect(() => {
    const top = topBar.current?.offsetHeight ?? 0
    setBars((b) => (b.top === top ? b : { ...b, top }))
  })

  const sidebarFits = TAB_MODE && vw >= (EMBED ? SIDEBAR_MIN_EMBED : SIDEBAR_MIN_VIEWPORT) && view.kind === 'ready'
  const sidebarVisible = sidebarFits && prefs.sidebar
  // Never let the notes column squeeze the article below ~420px.
  const notesMax = Math.max(NOTES_WIDTH.min, Math.min(NOTES_WIDTH.max, vw - 420))
  const notesWidth = Math.min(prefs.notesWidth, notesMax)
  /** Scroll the article to a mark and flash it. */
  const flashMark = (id: string) => {
    const r = painted.current.get(id)
    if (!r) return
    ;(r.startContainer.parentElement ?? content.current)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    CSS.highlights.set('reader-mark-flash', new Highlight(r))
    window.setTimeout(() => CSS.highlights.delete('reader-mark-flash'), 2500)
  }
  // Embedded in the 稍后阅读 page: its 高亮 tab follows the article. Clicking a mark here points the
  // list at it; clicking one in the list scrolls here (no reload).
  const flashRef = useRef(flashMark)
  flashRef.current = flashMark
  useEffect(() => {
    if (!EMBED || !pageUrl) return
    const post = (msg: Record<string, unknown>) => window.parent.postMessage({ source: 'markread-reader', url: pageUrl, ...msg }, location.origin)
    post({ type: 'open' })
    const onClick = (e: MouseEvent) => {
      const hit = rangeAtPoint(painted.current, e.clientX, e.clientY)
      if (hit) post({ type: 'mark', id: hit[0] })
    }
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== window.parent) return
      const d = e.data as { source?: string; type?: string; id?: string }
      if (d?.source === 'markread-page' && d.type === 'goto' && d.id) flashRef.current(d.id)
    }
    document.addEventListener('click', onClick)
    window.addEventListener('message', onMessage)
    return () => { document.removeEventListener('click', onClick); window.removeEventListener('message', onMessage) }
  }, [pageUrl])
  // ...and tells it which marks are on screen now, so the list follows the reading (updates while scrolling).
  useEffect(() => {
    if (!EMBED || !pageUrl) return
    let last: string | undefined
    let frame = 0
    const report = () => {
      frame = 0
      const seen: [string, number][] = []
      for (const [id, r] of painted.current) {
        const rects = Array.from(r.getClientRects())
        if (rects.some((q) => q.bottom > 0 && q.top < window.innerHeight && q.height > 0)) seen.push([id, rects[0]?.top ?? 0])
      }
      const ids = seen.sort((a, b) => a[1] - b[1]).map(([id]) => id)
      const key = ids.join()
      if (key === last) return
      last = key
      window.parent.postMessage({ source: 'markread-reader', url: pageUrl, type: 'visible', ids }, location.origin)
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(report) }
    report()
    const late = window.setTimeout(report, 800) // images load and move the text
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => { cancelAnimationFrame(frame); clearTimeout(late); window.removeEventListener('scroll', schedule); window.removeEventListener('resize', schedule) }
  }, [pageUrl, paintRev])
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
        {/* A div, not a button: its text must be selectable for the toolbar. A drag-select does not jump. */}
        <div role="button" tabIndex={0} className={`min-w-0 flex-1 cursor-pointer rounded px-1 text-left ${side ? 'line-clamp-3 hover:brightness-95' : ''}`}
          style={{ background: 'rgba(250, 204, 21, .28)' }} title="点击定位到这条高亮；也可以选中文字查词、解释"
          onClick={() => { if (window.getSelection()?.isCollapsed !== false) flashMark(m.id) }}
          onKeyDown={(e) => { if (e.key === 'Enter') flashMark(m.id) }}>{m.text}</div>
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

  const openOptions = () => void chrome.runtime.sendMessage({ type: 'OPEN_OPTIONS' })
  const openManager = () => openSavedPages()

  return (
    <div className="reader flex min-h-screen flex-col" data-theme={prefs.theme}>
      {/* Typography toolbar, like Chrome's own reading mode */}
      {!EMBED && <div ref={topBar} className="bar sticky top-0 z-20 flex flex-none items-center gap-1 border-b px-3 py-2 text-[13px]">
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
        <span className="mx-1" />
        {(['light', 'sepia', 'dark'] as Theme[]).map((t) => (
          <button key={t} onClick={() => updatePrefs({ theme: t })} aria-pressed={prefs.theme === t}
            title={THEMES[t].label} aria-label={THEMES[t].label}
            className="h-6 w-6 rounded-full border-2"
            style={{
              background: THEMES[t].swatch,
              borderColor: prefs.theme === t ? '#2563eb' : '#c7c7cc',
            }} />
        ))}
        <span className="mx-1" />
        <button onClick={openOptions} className="chip rounded-lg px-2 py-1 text-[15px] leading-none" title="设置" aria-label="设置">⚙</button>
        <button onClick={openManager} className="chip rounded-lg px-2.5 py-1 text-[13px]">管理</button>
      </div>}

      <div className="flex flex-1 items-start">
      <div className="min-w-0 flex-1 px-5 py-6">
        {view.kind === 'loading' && <p className="muted py-16 text-center text-sm">{view.message ?? '正在提取正文…'}</p>}
        {view.kind === 'error' && (
          <div className="py-16 text-center text-sm leading-relaxed">
            <p className="muted">{view.message}</p>
            {/^https?:/i.test(view.url ?? '') && <button className="chip mt-4 rounded-lg px-3 py-2" onClick={() => void chrome.tabs.create({ url: view.url })}>打开原网页</button>}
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
                {/^https?:/i.test(view.url) && <button className="chip rounded-md px-2 py-0.5" onClick={() => void chrome.tabs.create({ url: view.url })}>打开原网页</button>}
                {archiveId && archived !== undefined && (
                  <button className="chip rounded-md px-2 py-0.5" onClick={() => void setArchived([archiveId], !archived)}
                    title={archived ? '放回稍后阅读的「全部」' : '读完了？归档后不再出现在「全部」里，可在「归档」里找到'}>
                    {archived ? '取消归档' : '🗄 归档'}
                  </button>
                )}
                {archiveId && archived !== undefined && (
                  <Stars value={rating} size={15} onChange={(v) => { setRatingState(v); void setRating(archiveId, v) }} className="ml-1" />
                )}
                {archiveId && !view.remote && /^https?:/i.test(view.url) && (
                  <button className="chip rounded-md px-2 py-0.5" onClick={() => void refetch()} disabled={refetching === '正在重新抓取…'}
                    title="重新打开原网页提取正文，覆盖保存的内容（文件夹、阅读位置、高亮保留）">↻ 重新抓取</button>
                )}
                {archiveId && archived !== undefined && (
                  <button className="chip rounded-md px-2 py-0.5 hover:!text-red-600" title="从稍后阅读里删除（Google Drive 上的文件移到回收站）"
                    onClick={() => void remove(view.title)}>🗑 删除</button>
                )}
                {refetching && <span className={refetching.startsWith('重新抓取失败') ? 'text-red-600' : ''}>{refetching}</span>}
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
              <section className="mt-10 border-t pt-4" data-notes style={{ borderColor: 'var(--line)', fontSize: '.88em' }}>
                <h2 style={{ marginTop: 0 }}>本页高亮（{marks.length}）</h2>
                <ul>{orderedMarks.map((m) => markItem(m, false))}</ul>
              </section>
            )}
            {/* Long articles (converted books…): where you are, the chapters, and drag / click to jump. */}
            <ReadingProgress content={content} offsetTop={EMBED ? 0 : bars.top} />
          </article>
        )}
      </div>
      {sidebarVisible && (
        <aside className="reader-notes sticky flex-none border-l" data-notes
          style={{ top: bars.top, height: `calc(100vh - ${bars.top + bars.bottom}px)`, width: notesWidth, borderColor: 'var(--line)', fontSize: 14 }}>
          <ResizeHandle edge="left" width={notesWidth} min={NOTES_WIDTH.min} max={notesMax} defaultWidth={DEFAULT_PREFS.notesWidth}
            onChange={(w) => setPrefs((p) => ({ ...p, notesWidth: w }))}
            onCommit={(w) => setPrefs((p) => { const next = { ...p, notesWidth: w }; void savePrefs(next); return next })} />
          <div className="h-full overflow-y-auto px-4 py-4">
            <div className="mb-3 flex items-center gap-2">
              {toc.entries.length > 0 ? (
                <div className="flex min-w-0 flex-1 gap-1 text-[14px]" role="tablist">
                  {([['toc', '目录'], ['marks', `高亮与解释（${marks.length}）`]] as const).map(([k, label]) => (
                    <button key={k} role="tab" aria-selected={notesTab === k} onClick={() => setTabPick(k)}
                      className="rounded-md px-2 py-0.5" style={notesTab === k ? { fontWeight: 600, background: 'var(--panel)' } : { color: 'var(--muted)' }}>{label}</button>
                  ))}
                </div>
              ) : <h2 className="min-w-0 flex-1 text-[15px] font-semibold">本页高亮与解释（{marks.length}）</h2>}
              <button className="muted flex-none rounded px-1.5 text-[15px] leading-none hover:text-[var(--link)]" title="隐藏批注栏" aria-label="隐藏批注栏"
                onClick={() => updatePrefs({ sidebar: false })}>»</button>
            </div>
            {notesTab === 'toc' ? <ArticleTocList entries={toc.entries} offsetTop={EMBED ? 0 : bars.top} />
              : marks.length === 0
              ? <p className="muted text-[13px] leading-relaxed">在正文里选中文字，点「高亮」或「解释」，高亮、解释和笔记会列在这里。</p>
              : <ul>{orderedMarks.map((m) => markItem(m, true))}</ul>}
          </div>
        </aside>
      )}
      {sidebarFits && !prefs.sidebar && (
        <button className="chip fixed right-0 z-20 rounded-l-md border-r-0 px-1 py-3 text-[12px] leading-tight shadow-sm"
          style={{ top: '50%', writingMode: 'vertical-rl' }} title="显示批注栏"
          onClick={() => updatePrefs({ sidebar: true })}>« {toc.entries.length ? '目录 · ' : ''}批注{marks.length ? ` ${marks.length}` : ''}</button>
      )}
      {TAB_MODE && !sidebarFits && toc.entries.length > 0 && (tocOpen ? (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setTocOpen(false)} />
          <nav aria-label="目录" className="bar fixed right-0 z-30 w-72 max-w-[85vw] overflow-y-auto border-l px-3 py-3 shadow-xl"
            style={{ top: bars.top, bottom: 0 }} onClick={(e) => { if ((e.target as Element).closest('[data-toc-current]')) setTocOpen(false) }}>
            <div className="mb-2 flex items-center">
              <h2 className="flex-1 text-[14px] font-semibold">目录</h2>
              <button className="muted px-1.5 text-[15px] leading-none" aria-label="收起目录" title="收起目录" onClick={() => setTocOpen(false)}>»</button>
            </div>
            <ArticleTocList entries={toc.entries} offsetTop={EMBED ? 0 : bars.top} />
          </nav>
        </>
      ) : (
        <button className="chip fixed right-0 z-20 rounded-l-md border-r-0 px-1 py-3 text-[12px] leading-tight shadow-sm"
          style={{ top: '50%', writingMode: 'vertical-rl' }} title="显示目录" onClick={() => setTocOpen(true)}>« 目录</button>
      ))}
      </div>

      {resumed !== undefined && (
        <div className="bar fixed bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-full border px-4 py-1.5 text-[12.5px] shadow-md" role="status">
          <span>已回到上次读到的位置（{Math.round(resumed * 100)}%）</span>
          <button className="underline" style={{ color: 'var(--link)' }}
            onClick={() => { setResumed(undefined); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>从头读</button>
          <button className="muted" aria-label="关闭" onClick={() => setResumed(undefined)}>✕</button>
        </div>
      )}
    </div>
  )
}
