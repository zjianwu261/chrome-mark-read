import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type {
  ExtractArticleRequest, ExtractArticleResponse, HighlightTextRequest, HighlightTextResponse,
} from '../shared/messages'
import { TextIndex, squash } from '../shared/findText'
import { onPlainKey } from '../shared/keys'
import { openSavedPages } from '../shared/openSaved'
import { jumpToBookAnchor, sanitize } from '../shared/sanitize'
import { LOCAL_HL_PREFIX, NOTE_MAX, dropExplain, editHighlights, pushExplain, type ExplainMatch, type ExplainEntry, type HighlightRecord } from '../shared/sync'
import { getArticle, putArticle } from '../shared/idb'
import { mountToolbar } from '../content/ui/mountToolbar'
import type { HighlightAction } from '../content/ui/Root'
import { Markdown } from '../shared/Markdown'
import { MARKDOWN_CSS } from '../shared/markdownCss'
import { fetchRemoteArticle } from './remote'
import { rangeAtPoint } from '../shared/caret'
import { READ_DONE, posKey, type ReadPos } from '../shared/readPos'
import { editPages } from '../shared/pages'
import { NewNoteButton, PageActions, useSavedPage } from '../shared/PageActions'
import { REFETCH_EDITED } from '../shared/pageEdits'
import { NOTE_SITE_NAME, createNote, isNoteEntry } from '../shared/notes'
import { ResizeHandle } from '../shared/ResizeHandle'
import { ReadingControls } from '../shared/ReadingControls'
import { ReadingProgress } from '../shared/ReadingProgress'
import { ArticleTocList, useArticleToc } from '../shared/ArticleToc'
import { BookToc } from './BookToc'
import { savePieces } from './savePieces'
import { EditBar } from './EditBar'
import { editedHtml, isEmptyHtml, startEditing } from './editText'
import { DEFAULT_PREFS, NOTES_WIDTH, WIDTHS, loadPrefs, onPrefsChanged, savePrefs, type Prefs } from '../shared/readerPrefs'
import { countVocabMarks, isEnglishArticle } from '../shared/vocab'
import { VocabMenu } from './VocabMenu'

const OPEN_SAVED_KEY = 'readerOpenSaved'

/** Annotations column appears from this viewport width on (tab mode; narrower when embedded). */
const SIDEBAR_MIN_VIEWPORT = 1100
const SIDEBAR_MIN_EMBED = 900
/** Embedded: from this width on, the bar has room for full button labels; below the other one the title gets a line of its own. */
const BAR_FULL_LABELS = 940
const BAR_ONE_ROW = 700
const REFETCHING = '正在重新抓取…'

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

// Standalone tab mode: reader/index.html?saved=<entryId>, ?url=<url>&title=<title>, or ?new=1 (new note).
const params = new URLSearchParams(location.search)
const PARAM_SAVED = params.get('saved') ?? ''
const PARAM_URL = params.get('url') ?? ''
const PARAM_TITLE = params.get('title') ?? ''
const PARAM_NEW = params.get('new') === '1'
const PARAM_TAG = params.get('tag') ?? ''
const TAB_MODE = !!(PARAM_SAVED || PARAM_URL || PARAM_NEW)
// Embedded in the 稍后阅读 page: the bar shows the title; settings and the list are over there.
const EMBED = params.get('embed') === '1'

export function Reader() {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS)
  const [isNewNote, setIsNewNote] = useState(PARAM_NEW)
  const [view, setView] = useState<View>(() => PARAM_NEW
    ? { kind: 'ready', title: '', html: '<p><br></p>', byline: '', siteName: NOTE_SITE_NAME, url: '' }
    : { kind: 'loading' })
  const [savedId, setSavedId] = useState<string | undefined>(PARAM_SAVED || undefined)
  const [marks, setMarks] = useState<{ id: string; text: string; prefix?: string; note?: string; explain?: ExplainEntry[]; autoVocab?: boolean }[]>([])
  const [editing, setEditing] = useState<{ id: string; draft: string }>()
  const content = useRef<HTMLDivElement>(null)
  const loadSeq = useRef(0)
  const tabIdRef = useRef<number>()
  const savedRef = useRef<string>()
  const refreshRef = useRef<() => void>(() => {})
  const painted = useRef(new Map<string, Range>())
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
    const f = (e: MouseEvent) => { if (!editingRef.current || !content.current?.contains(e.target as Node)) jumpToBookAnchor(e, topBar.current?.getBoundingClientRect().bottom ?? 0) }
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
    setEditText(undefined)
    if (!a) {
      setView({ kind: 'error', message: '这篇保存的正文在本机缓存里找不到了。' })
      return
    }
    setView({ kind: 'ready', title: a.title, html: sanitize(a.content), byline: a.byline, siteName: a.siteName, url: a.url, savedAt: a.savedAt })
    window.scrollTo({ top: 0 })
  }, [])

  useEffect(() => {
    if (!TAB_MODE) return
    if (PARAM_NEW) { document.title = '新建笔记 - MarkRead'; return }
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
      setMarks(Object.entries(record ?? {}).map(([id, m]) => ({ id, text: m.text, prefix: m.prefix, note: m.note, explain: m.explain, autoVocab: m.autoVocab })))
    void chrome.storage.local.get(key).then((d) => show(d[key]))
    const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && changes[key]) show(changes[key].newValue)
    }
    chrome.storage.onChanged.addListener(listener)
    return () => chrome.storage.onChanged.removeListener(listener)
  }, [pageUrl])

  // Paint the page's highlights onto the panel's copy of the text.
  const html = view.kind === 'ready' ? view.html : ''

  // ---- The saved article being read (稍后阅读) ----
  const archiveId = savedId || PARAM_SAVED || ''
  const { page, pages } = useSavedPage(archiveId)
  // 重新抓取: re-extract the original page into this saved article, then show the new copy.
  const [refetching, setRefetching] = useState<string>()
  const refetch = async () => {
    if (!archiveId || refetching === REFETCHING) return
    if (page?.edited && !confirm(REFETCH_EDITED)) return
    setRefetching(REFETCHING)
    const res = await chrome.runtime.sendMessage({ type: 'PAGE_REFETCH', id: archiveId }).catch((e) => ({ ok: false, error: String(e) })) as { ok: boolean; error?: string }
    if (res?.ok) location.reload()
    else setRefetching(`重新抓取失败：${res?.error ?? '后台没有响应'}`)
  }
  // ---- 编辑 / 新建笔记: change the saved text itself (or write a new note with text & pasted images). ----
  const [editText, setEditText] = useState<{ dirty: boolean; busy?: boolean; error?: string } | undefined>(() => PARAM_NEW ? { dirty: false } : undefined)
  const isEditing = !!editText
  const editingRef = useRef(false)
  editingRef.current = isEditing
  const titleEl = useRef<HTMLHeadingElement>(null)
  const saveText = useRef<() => void>(() => {})
  /** Show the text anew (the edited one, or the old one again), at the same place. */
  const showText = async (change: { title?: string; html?: string; url?: string; savedAt?: string }) => {
    if (view.kind !== 'ready') return
    const y = window.scrollY
    setEditText(undefined)
    setView({ kind: 'loading' }) // what was typed goes away with the old elements
    await new Promise((r) => setTimeout(r))
    setView({ ...view, ...change })
    setTimeout(() => window.scrollTo({ top: y }))
  }
  saveText.current = () => void (async () => {
    const root = content.current
    if (!root || view.kind !== 'ready' || !editText || editText.busy) return
    if (isNewNote) {
      const html = editedHtml(root)
      const typedTitle = titleEl.current?.textContent?.replace(/\s+/g, ' ').trim() ?? ''
      if (isEmptyHtml(html) && !typedTitle) {
        setEditText({ dirty: editText.dirty, error: '笔记内容是空的，没有保存' })
        return
      }
      setEditText({ dirty: true, busy: true })
      try {
        const clean = isEmptyHtml(html) ? '' : html
        const entry = await createNote({ title: typedTitle, content: clean, tags: PARAM_TAG ? [PARAM_TAG] : undefined })
        if (EMBED) {
          setEditText(undefined)
          setIsNewNote(false)
          window.parent.postMessage({ source: 'markread-reader', type: 'note-created', id: entry.id }, location.origin)
        } else {
          history.replaceState(null, '', `?saved=${encodeURIComponent(entry.id)}`)
          setSavedId(entry.id)
          setIsNewNote(false)
          document.title = entry.title
          await showText({ title: entry.title, html: clean, url: entry.url, savedAt: entry.savedAt })
        }
      } catch (e) {
        setEditText({ dirty: true, error: `没有保存：${e instanceof Error ? e.message : String(e)}` })
      }
      return
    }
    if (!archiveId) return
    if (!editText.dirty) return setEditText(undefined) // nothing changed: just done
    setEditText({ dirty: true, busy: true })
    try {
      const html = editedHtml(root)
      const title = titleEl.current?.textContent?.replace(/\s+/g, ' ').trim() || view.title
      if (isEmptyHtml(html) && !(isNoteEntry(view) && title)) throw new Error('正文是空的，没有保存')
      const clean = isEmptyHtml(html) ? '' : html
      const art = await getArticle(archiveId)
      if (!art) throw new Error('这台电脑上找不到这篇的正文')
      await putArticle({ ...art, title, content: clean })
      await editPages((l) => l.map((p) => p.id === archiveId ? { ...p, title, edited: true, size: new Blob([clean]).size, pending: true, uploadError: undefined, updatedAt: Date.now() } : p))
      if (TAB_MODE) document.title = title
      await showText({ title, html: clean })
      void chrome.runtime.sendMessage({ type: 'DRIVE_SYNC_NOW' }).catch(() => {})
    } catch (e) {
      setEditText({ dirty: true, error: `没有保存：${e instanceof Error ? e.message : String(e)}` })
    }
  })()
  const cancelEdit = () => {
    if (isNewNote) {
      if (editText?.dirty && !confirm('放弃这篇还没保存的笔记？')) return
      setEditText(undefined)
      if (EMBED) window.parent.postMessage({ source: 'markread-reader', type: 'cancel-new-note' }, location.origin)
      else { setIsNewNote(false); setView({ kind: 'error', message: '已取消新建笔记。' }); window.close() }
      return
    }
    if (!editText?.dirty) setEditText(undefined)
    else if (confirm('放弃这次的改动？')) void showText({})
  }
  useEffect(() => {
    if (!isEditing || !content.current || !titleEl.current) return
    return startEditing(
      content.current,
      titleEl.current,
      () => setEditText((e) => e && (e.dirty && !e.error ? e : { dirty: true })),
      () => saveText.current(),
      true,
      (msg) => setEditText((e) => e ? { ...e, error: msg } : e),
    )
  }, [isEditing])
  // E: the same as the button; pressed over the list on the left, that page passes it on.
  const canEdit = !!page && view.kind === 'ready' && !view.remote && !isEditing
  useEffect(() => {
    if (!canEdit) return
    const start = () => setEditText({ dirty: false })
    const onMessage = (e: MessageEvent) => { if (e.origin === location.origin && e.data?.source === 'markread-list' && e.data.type === 'edit') { window.focus(); start() } }
    const off = onPlainKey('E', start)
    window.addEventListener('message', onMessage)
    return () => { off(); window.removeEventListener('message', onMessage) }
  }, [canEdit])
  // Unsaved changes: closing asks; so does the list page before it opens another article here.
  const unsaved = !!editText?.dirty
  useEffect(() => {
    if (!unsaved) return
    const tell = (on: boolean) => { if (EMBED) window.parent.postMessage({ source: 'markread-reader', type: 'unsaved', on }, location.origin) }
    const ask = (e: BeforeUnloadEvent) => e.preventDefault()
    tell(true)
    window.addEventListener('beforeunload', ask)
    return () => { tell(false); window.removeEventListener('beforeunload', ask) }
  }, [unsaved])

  const onDeleted = () => {
    if (EMBED) return // the list moves on to the next one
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
    setPaintRev((n) => n + 1)
    return () => { CSS.highlights.delete('reader-mark'); CSS.highlights.delete('reader-mark-note') }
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
    const flat = (s?: string) => (s ?? '').replace(/\s+/g, ' ').trim()
    const exactHit = inside.find(([id]) => flat(marksRef.current.find((m) => m.id === id)?.text) === flat(text))
    const existingId = exactHit?.[0] ?? inside[0]?.[0]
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
    const known = marksRef.current.find((m) => m.id === existingId)
    const exactId = exactHit?.[0]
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
      const toRemove = exactHit ? [exactHit] : inside
      return {
        label: '取消高亮',
        apply: async () => { await writeMarks((saved) => { for (const [id] of toRemove) delete saved[id] }) },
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
    if (editingRef.current) return
    const hit = rangeAtPoint(painted.current, x, y)
    const act = hit && highlightRef.current(hit[1])
    return act ? { ...act, range: hit[1] } : undefined
  }, [])
  /** Article text, plus the 高亮与解释 column / list (解释 · 词典 · Anki work there; 高亮 / 笔记 only in the article). */
  const acceptRange = useCallback((range: Range) => {
    const node = range.commonAncestorContainer
    if (content.current?.contains(node)) return !editingRef.current // (while editing, a selection is for the edit bar)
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

  // One-click key vocabulary annotations for English articles.
  const isEnglish = useMemo(() => (html && !isNewNote ? isEnglishArticle(html.replace(/<[^>]+>/g, ' ')) : false), [html, isNewNote])
  const vocabCount = useMemo(() => countVocabMarks(marks), [marks])
  const [vocabNotice, setVocabNotice] = useState<{ kind: 'info' | 'error'; text: string; openSettings?: boolean }>()
  useEffect(() => { setVocabNotice(undefined) }, [pageUrl])
  useEffect(() => {
    if (vocabNotice?.kind !== 'info') return
    const t = window.setTimeout(() => setVocabNotice(undefined), 5000)
    return () => clearTimeout(t)
  }, [vocabNotice])


  useEffect(() => {
    const onResize = () => setVw(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  useLayoutEffect(() => {
    const top = topBar.current?.offsetHeight ?? 0
    setBars((b) => (b.top === top ? b : { ...b, top }))
  })

  const sidebarFits = TAB_MODE && !isNewNote && vw >= (EMBED ? SIDEBAR_MIN_EMBED : SIDEBAR_MIN_VIEWPORT) && view.kind === 'ready'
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
  /** 目录; a converted book's chapters can also be saved as articles of their own. */
  const tocList = toc.fromBook && page && view.kind === 'ready' ? (
    <BookToc entries={toc.entries} offsetTop={bars.top} content={content} onSave={async (articles) => {
      const within = (r: Range, m: Range) => r.compareBoundaryPoints(Range.START_TO_START, m) <= 0 && r.compareBoundaryPoints(Range.END_TO_END, m) >= 0
      const { ids, updated, kept } = await savePieces(archiveId, { title: view.title, byline: view.byline, url: view.url }, articles.map(({ range, ...a }) => ({
        ...a, marks: [...painted.current].filter(([, m]) => within(range, m)).map(([id]) => id),
      })))
      return {
        text: `已存成 ${ids.length} 篇，在 Inbox 里${updated ? `（其中 ${updated} 篇以前存过，已更新）` : ''}${kept ? `（其中 ${kept} 篇你编辑过正文，保留没动）` : ''}。`,
        open: () => {
          if (EMBED) window.parent.postMessage({ source: 'markread-settings', type: 'open-page', id: ids[0] }, location.origin)
          else window.open(chrome.runtime.getURL(`reader/index.html?saved=${encodeURIComponent(ids[0])}`))
        },
      }
    }} />
  ) : <ArticleTocList entries={toc.entries} offsetTop={bars.top} />
  // ---- What can be done with this article: in the bar next to its name (稍后阅读 page), else above the title. ----
  // Full labels when the bar has the room, short ones otherwise; narrower still, they go below the title.
  const brief = EMBED && vw < BAR_FULL_LABELS
  const twoRows = EMBED && vw < BAR_ONE_ROW
  const chip = 'chip flex-none whitespace-nowrap rounded-md px-2 py-0.5'
  const when = view.kind === 'ready' && view.savedAt ? formatDay(view.savedAt) : ''
  const shown = view.kind === 'ready' ? view : undefined
  const original = shown?.url || page?.url || ''
  const isWeb = /^https?:/i.test(original)
  // (Also while the text is loading or can't be read: such a page can still be deleted, tagged, fetched again.)
  const editButton = <button data-edit className={chip} disabled={!canEdit} title="编辑（按 E）：改正文和标题，删掉多余的段落、图片" onClick={() => setEditText({ dirty: false })}>{brief ? '编辑' : '✎ 编辑'}</button>
  const articleActions = (page || (shown && (savedId || TAB_MODE))) && (
    <>
      {page ? <PageActions key={page.id} page={page} pages={pages} brief={brief} className={chip} onDeleted={onDeleted} lead={editButton}
        original={isWeb ? original : undefined} refetch={isWeb ? { run: () => void refetch(), busy: refetching === REFETCHING } : undefined} />
        : isWeb && <button data-original className={chip} title="打开原网页" onClick={() => void chrome.tabs.create({ url: original })}>打开原网页</button>}
      {shown && !(EMBED && vw < 560) && <span data-saved-at className="muted flex-none whitespace-nowrap" title={shown.remote ? '已从原网页提取 · 已缓存' : `已保存${when && ` · ${when}`}`}>
        {shown.remote ? (brief ? '已缓存' : '已从原网页提取 · 已缓存') : brief ? when.slice(5) || '已保存' : `已保存${when && ` · ${when}`}`}
      </span>}
    </>
  )

  return (
    <div className="reader flex min-h-screen flex-col" data-theme={prefs.theme}>
      {/* One row above the text: which article this is (the list on the left marks the same one), what can be done with it, 新建笔记 and 页面设置. */}
      <div ref={topBar} className={`bar sticky top-0 z-20 flex flex-none items-center border-b py-1.5 text-[13px] ${EMBED ? `gap-2 px-4 ${twoRows ? 'flex-wrap' : ''}` : 'flex-wrap gap-2 px-3'}`}>
        {editText && view.kind === 'ready' ? (
          <EditBar root={() => content.current} dirty={editText.dirty} busy={!!editText.busy} error={editText.error}
            heading={isNewNote ? '✎ 新建笔记' : undefined}
            hint={isNewNote ? '输入文字，可直接 Ctrl+V 粘贴截图或拖入图片' : undefined}
            onImageError={(msg) => setEditText((e) => e ? { ...e, error: msg } : e)}
            onSave={() => saveText.current()} onCancel={cancelEdit} />
        ) : <>
        {EMBED && (shown || page) && <>
          <span className={`flex min-w-0 items-center gap-2 ${twoRows ? 'basis-full' : ''}`} data-reading-title title={shown?.title ?? page?.title}>
            <span className="h-3.5 w-1 flex-none rounded-full" style={{ background: 'var(--link)' }} aria-hidden />
            <span className="min-w-0 truncate font-medium" style={{ color: 'var(--link)' }}>{shown?.title ?? page?.title}</span>
          </span>
          {/* Up here they stay in reach while the text scrolls. */}
          {articleActions}
        </>}
        {EMBED && <span className="flex-1" />}
        {shown && !isNewNote && !!pageUrl && (isEnglish || vocabCount > 0) && (
          <VocabMenu content={content} pageUrl={pageUrl} title={shown.title} vocabCount={vocabCount}
            brief={brief} className={chip} onStatus={setVocabNotice} />
        )}
        <NewNoteButton brief={brief} className={chip} />
        <ReadingControls prefs={prefs} onChange={updatePrefs} width={TAB_MODE && vw >= 560} sidebar={sidebarFits} className={chip} />
        {!EMBED && <>
          <button onClick={openOptions} className="chip rounded-lg px-2 py-1 text-[15px] leading-none" title="设置" aria-label="设置">⚙</button>
          <button onClick={openManager} className="chip flex-none rounded-lg px-2.5 py-1 text-[13px]">管理</button>
        </>}
        </>}
      </div>

      <div className="flex flex-1 items-start">
      <div className="min-w-0 flex-1 px-5 py-6">
        {refetching && refetching !== REFETCHING && <p role="status" className="mb-3 text-center text-[13px] text-red-600">{refetching}</p>}
        {vocabNotice && (
          <div role="status" className={`mx-auto mb-3 flex max-w-2xl items-center justify-center gap-2 rounded-lg border px-3 py-1.5 text-[13px] ${vocabNotice.kind === 'error' ? 'text-red-600' : ''}`}
            style={{ borderColor: 'var(--line)', background: 'var(--panel)' }}>
            <span>{vocabNotice.text}</span>
            {vocabNotice.openSettings && (
              <button type="button" className="underline" style={{ color: 'var(--link)' }} onClick={openOptions}>去设置</button>
            )}
            <button type="button" className="muted px-1" aria-label="关闭提示" onClick={() => setVocabNotice(undefined)}>✕</button>
          </div>
        )}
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
            {!EMBED && !isEditing && articleActions && (
              <div className="muted mb-3 flex flex-wrap items-center gap-2 text-[.78em]">
                {articleActions}
                {showBack && <button className="chip rounded-md px-2 py-0.5" onClick={backToLive}>返回当前网页</button>}
              </div>
            )}
            <h1 ref={titleEl} contentEditable={isEditing || undefined} suppressContentEditableWarning
              data-placeholder={isEditing ? (isNewNote ? '笔记标题（可选，留空自动取首行）' : '文章标题') : undefined}>{view.title}</h1>
            <p className="muted" style={{ fontSize: '.8em', margin: '0 0 1.6em' }}>
              {[view.byline, view.siteName].filter(Boolean).join(' · ')}
            </p>
            <div ref={content} data-article-text data-new-note={isNewNote ? 'true' : undefined}
              data-placeholder={isEditing ? '写点什么… 支持 Ctrl+V 粘贴截图或拖入图片' : undefined}
              contentEditable={isEditing || undefined} suppressContentEditableWarning spellCheck={false} dangerouslySetInnerHTML={{ __html: view.html }} />
            <style>{MARKDOWN_CSS}</style>
            {marks.length > 0 && !sidebarVisible && (
              <section className="mt-10 border-t pt-4" data-notes style={{ borderColor: 'var(--line)', fontSize: '.88em' }}>
                <h2 style={{ marginTop: 0 }}>本页高亮（{marks.length}）</h2>
                <ul>{orderedMarks.map((m) => markItem(m, false))}</ul>
              </section>
            )}
            {/* Long articles (converted books…): where you are, the chapters, and drag / click to jump. */}
            {!isEditing && <ReadingProgress content={content} offsetTop={bars.top} />}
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
            {notesTab === 'toc' ? tocList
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
            {tocList}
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
