import { useEffect, useRef, useState } from 'react'
import type { SavedPageEntry } from '../shared/messages'
import { editPages, listPages, migratePages } from '../shared/pages'
import { putHistory, type HistoryRecord } from '../shared/history'
import { providerLabel, type DriveState } from '../background/drive'
import { articleIds, getArticle, putArticle } from '../shared/idb'
import { loadPrefs, onPrefsChanged, type Theme } from '../shared/readerPrefs'
import { READ_POS_PREFIX, isDone, type ReadPos } from '../shared/readPos'
import { Nav } from './Nav'
import { tagPages } from '../shared/autoTag'
import { onAltKey, onPlainKey } from '../shared/keys'
import { fileExcerpt } from '../shared/fileExcerpt'
import { TAG_QUEUE_KEY, clearTagQueue, tagNew, type TagQueue } from '../shared/tagQueue'
import { DOCS_TAG, allTagsOf, countTags, setTags, tagsOf } from '../shared/tags'
import { importFiles } from '../shared/importFiles'
import { PageCard, formatSize } from './PageCard'
import { DEFAULT_SORT, SORTS, type SortKey } from '../shared/SortMenu'
import { byPlace, countPlaces, type View } from '../shared/places'
import { SHELVES_KEY, addShelf, groupByShelf, hasShelves, matchShelf, removeShelf, renameShelf, setShelf, shelfNames, shelfOf, type EmptyShelves, type ShelfView } from '../shared/shelves'
import { ShelfList } from './ShelfList'
import { ResizeHandle } from '../shared/ResizeHandle'

const NEW_NOTE_KEY = '__new_note__'

/** Left column width / visibility of the 稍后阅读 page, remembered across visits. */
const LAYOUT_KEY = 'savedLayout'
const LEFT = { min: 260, max: 640, def: 360 }
interface Layout { left: number; leftHidden: boolean; sort?: SortKey; /** Open folders per list. */ shelves?: Partial<Record<ShelfView, string[]>> }
/** Inbox / 读完 / ★ / 归档 and the tag chosen in this tab (a reload keeps them; a newly opened page starts at Inbox). */
const VIEW_KEY = 'mr-view'
const TAG_KEY = 'mr-tag'

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })

/** One-time move of the old standalone 保存的解释 list into the lookup history. */
async function migrateExplanations() {
  const d = await chrome.storage.local.get(['savedExplanations', 'historyMigrated', 'deviceId'])
  if (d.historyMigrated) return
  const old = (d.savedExplanations ?? []) as { id: string; text: string; answer: string; action: string; url?: string; at: string }[]
  const device = d.deviceId ?? crypto.randomUUID()
  const usable = (Array.isArray(old) ? old : []).filter((x) => x && (x.text || x.answer))
  await putHistory(usable.map((x): HistoryRecord => {
    const at = typeof x.at === 'string' && x.at ? x.at : new Date().toISOString()
    return {
      id: typeof x.id === 'string' && x.id ? x.id : crypto.randomUUID(), kind: 'ai', action: String(x.action ?? '解释'),
      text: String(x.text ?? ''), answer: String(x.answer ?? ''), url: String(x.url ?? ''), title: '', at,
      device, updatedAt: Date.parse(at) || Date.now(),
    }
  }))
  await chrome.storage.local.set({ historyMigrated: true, deviceId: device })
}

const iconBtn = 'flex h-7 w-6 flex-none cursor-pointer items-center justify-center rounded-md text-[15px] leading-none hover:bg-gray-200/70 hover:text-gray-800'

export function SavedPages() {
  const [pages, setPages] = useState<SavedPageEntry[] | null>(null)
  // The left column takes the reader's colour theme (浅色 / 米色 / 深色).
  const [theme, setTheme] = useState<Theme>('light')
  useEffect(() => { void loadPrefs().then((p) => setTheme(p.theme)); return onPrefsChanged((p) => setTheme(p.theme)) }, [])
  const [localIds, setLocalIds] = useState<Set<string>>(new Set())
  const [search, setSearch] = useState('')
  const [notice, setNoticeState] = useState<{ text: string; undo?: () => void }>()
  const setNotice = (text: string, undo?: () => void) => setNoticeState(text ? { text, undo } : undefined)
  /** Progress of 「AI 打标签」. */
  const [tagging, setTagging] = useState('')
  /** New articles whose AI tags are still to come (the service worker is at it, or tries again later). */
  const [tagQueue, setTagQueue] = useState<TagQueue>()
  const [retrying, setRetrying] = useState(false)
  const [view, setViewState] = useState<View>(() => { const v = sessionStorage.getItem(VIEW_KEY); return v === 'done' || v === 'star' || v === 'archive' ? v : 'inbox' })
  const [tagPick, setTagPick] = useState(() => sessionStorage.getItem(TAG_KEY) || undefined)
  const setView = (v: View) => { setViewState(v); sessionStorage.setItem(VIEW_KEY, v); setSearch(''); setTag(undefined); setNaming(false) }
  const setTag = (t: string | undefined) => { setTagPick(t); if (t) sessionStorage.setItem(TAG_KEY, t); else sessionStorage.removeItem(TAG_KEY) }
  /** Folders made here that may still be empty, and whether the name of a new one is being typed. */
  const [emptyShelves, setEmptyShelves] = useState<EmptyShelves>({})
  const [naming, setNaming] = useState(false)
  const [drive, setDrive] = useState<DriveState>({ connected: false, status: '未连接' })
  /** The search field is a button until it is needed (and stays open while it filters). */
  const [searching, setSearching] = useState(false)
  const [syncUsed, setSyncUsed] = useState(0)
  /** Reading progress per saved page id (0–1). */
  const [progress, setProgress] = useState<Record<string, number>>({})
  const [readAt, setReadAt] = useState<Record<string, number>>({})
  /** What the right-hand reader shows; undefined = the first one of Inbox. */
  const [sel, setSel] = useState<{ key: string; src: string }>()
  const prevSel = useRef<{ key: string; src: string }>()
  /** The article or note on the right is being edited and has changes: opening another one asks first. */
  const unsaved = useRef(false)
  const mayLeave = () => {
    if (unsaved.current && !confirm('有改动还没保存，离开会丢掉。要离开吗？')) return false
    unsaved.current = false
    return true
  }
  // 设置 → 导入 → 「去看看」: close the settings and show that file.
  const openImported = useRef<(id: string) => void>(() => {})
  /** R, here or in the text on the right: the same as 刷新 (but never starts signing in). */
  const refreshKey = useRef(() => {})
  /** Alt+V: where the article being read is in the list. */
  const locate = useRef(() => {})
  /** Alt+Q / Alt+Shift+Q: Inbox → 读完 → ★ 星标 → 归档 and round again. (Alt+Tab belongs to the system.) */
  const turnView = useRef<(by: 1 | -1) => void>(() => {})
  /** 「转成网页」 in the bar above a book or PDF (mode = 'ocr' uses Mistral OCR / MinerU API). */
  const convert = useRef<(id: string, mode?: 'local' | 'ocr') => void>(() => {})
  /** 「＋ 新建笔记」 in the bar above an article, book or PDF. */
  const startNewNote = useRef(() => {})
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const d = e.data as { source?: string; type?: string; id?: string; on?: boolean }
      if (e.origin === location.origin && d?.source === 'markread-reader' && d.type === 'unsaved') unsaved.current = !!d.on
      if (e.origin === location.origin && d?.source === 'markread-reader' && d.type === 'convert' && d.id) convert.current(d.id, 'local')
      if (e.origin === location.origin && d?.source === 'markread-reader' && d.type === 'convert-ocr' && d.id) convert.current(d.id, 'ocr')
      if (e.origin === location.origin && d?.source === 'markread-reader' && d.type === 'new-note') startNewNote.current()
      if (e.origin === location.origin && d?.source === 'markread-reader' && d.type === 'note-created' && d.id) {
        unsaved.current = false
        prevSel.current = undefined
        setSel({ key: d.id, src: chrome.runtime.getURL(`reader/index.html?saved=${encodeURIComponent(d.id)}&embed=1`) })
      }
      if (e.origin === location.origin && d?.source === 'markread-reader' && d.type === 'cancel-new-note') {
        unsaved.current = false
        setSel(prevSel.current)
        prevSel.current = undefined
      }
      if (e.origin === location.origin && d?.source === 'markread-reader' && d.type === 'refresh') refreshKey.current()
      if (e.origin === location.origin && d?.source === 'markread-reader' && d.type === 'locate') locate.current()
      if (e.origin === location.origin && d?.source === 'markread-reader' && (d.type === 'next-view' || d.type === 'prev-view')) turnView.current(d.type === 'next-view' ? 1 : -1)
      if (e.origin === location.origin && d?.source === 'markread-settings' && d.type === 'open-page' && d.id) openImported.current(d.id)
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])
  const [settingsOpen, setSettingsOpen] = useState(false)
  // E while the list has the focus: edit the article on the right (the reader decides whether it can be).
  const frame = useRef<HTMLIFrameElement>(null)
  useEffect(() => settingsOpen ? undefined : onPlainKey('E', () => frame.current?.contentWindow?.postMessage({ source: 'markread-list', type: 'edit' }, location.origin)), [settingsOpen])
  useEffect(() => settingsOpen ? undefined : onPlainKey('R', () => refreshKey.current(), true), [settingsOpen])
  useEffect(() => settingsOpen ? undefined : onAltKey('V', () => locate.current()), [settingsOpen])
  useEffect(() => {
    if (settingsOpen) return
    const offs = [onAltKey('Q', () => turnView.current(1)), onAltKey('Q', () => turnView.current(-1), true)]
    return () => offs.forEach((off) => off())
  }, [settingsOpen])
  useEffect(() => {
    if (!settingsOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setSettingsOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [settingsOpen])
  const [connecting, setConnecting] = useState(false)
  const syncDrive = () => chrome.runtime.sendMessage({ type: 'DRIVE_SYNC_NOW' }).catch(() => {})
  refreshKey.current = () => { if (drive.connected && !drive.syncing) void syncDrive() }
  const connectDrive = async () => {
    setConnecting(true)
    try {
      const st: DriveState = await chrome.runtime.sendMessage({ type: 'DRIVE_CONNECT' })
      if (st) setDrive(st)
    } finally {
      setConnecting(false)
    }
  }
  const firstId = useRef<string>()
  const [layout, setLayout] = useState<Layout>({ left: LEFT.def, leftHidden: false })
  const layoutLoaded = useRef(false)
  const saveLayout = (patch: Partial<Layout>) => setLayout((l) => {
    const next = { ...l, ...patch }
    void chrome.storage.local.set({ [LAYOUT_KEY]: next })
    return next
  })

  useEffect(() => {
    const load = async () => {
      await migratePages()
      const list = (await listPages()).filter((p) => !p.deleted).sort((a, b) => (b.savedAt ?? '').localeCompare(a.savedAt ?? ''))
      // Positions and the chosen order come with the list: they decide which article opens first.
      const all = await chrome.storage.local.get(null)
      const positions = Object.entries(all).filter(([k]) => k.startsWith(READ_POS_PREFIX + 'saved:'))
        .map(([k, v]) => [k.slice((READ_POS_PREFIX + 'saved:').length), v as ReadPos | undefined] as const)
      setProgress(Object.fromEntries(positions.map(([id, v]) => [id, Number(v?.ratio) || 0])))
      // Only articles actually read count (the page auto-opens one, which stamps a 0% position).
      setReadAt(Object.fromEntries(positions.map(([id, v]) => [id, (Number(v?.ratio) || 0) > 0.01 ? Number(v?.at) || 0 : 0])))
      if (!layoutLoaded.current) { layoutLoaded.current = true; setLayout((l) => { const next = { ...l, ...all[LAYOUT_KEY] }; return { ...next, left: Math.max(LEFT.min, next.left) } }) }
      setEmptyShelves((all[SHELVES_KEY] ?? {}) as EmptyShelves)
      setTagQueue(all[TAG_QUEUE_KEY] as TagQueue | undefined)
      setPages(list)
      setDrive(((await chrome.storage.local.get('driveState')).driveState as DriveState | undefined) ?? { connected: false, status: '未连接' })
      await migrateExplanations()
      setSyncUsed(await chrome.storage.sync.getBytesInUse(null))
      setLocalIds(await articleIds().catch(() => new Set<string>()))
    }
    // Changes come in bursts (a sync writes several keys): one reload for all of them, never two at a time.
    let timer: number | undefined
    let busy = false
    const reload = () => {
      clearTimeout(timer)
      timer = window.setTimeout(() => {
        if (busy) return reload()
        busy = true
        void load().catch((e) => console.warn('[MarkRead] 读取列表失败：', e)).finally(() => { busy = false })
      }, 80)
    }
    busy = true
    void load().finally(() => { busy = false })
    const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      const keys = Object.keys(changes)
      // Scrolling in the reader saves positions often: only update the progress, don't reload everything.
      if (area === 'local' && keys.length && keys.every((k) => k.startsWith(READ_POS_PREFIX) || k === 'readerPrefs')) {
        const upd: Record<string, number> = {}
        for (const k of keys) if (k.startsWith(READ_POS_PREFIX + 'saved:')) upd[k.slice((READ_POS_PREFIX + 'saved:').length)] = Number(changes[k].newValue?.ratio) || 0
        if (Object.keys(upd).length) setProgress((p) => ({ ...p, ...upd }))
        const at: Record<string, number> = {}
        for (const k of keys) if (k.startsWith(READ_POS_PREFIX + 'saved:')) { const v = changes[k].newValue as ReadPos | undefined; if ((Number(v?.ratio) || 0) > 0.01) at[k.slice((READ_POS_PREFIX + 'saved:').length)] = Number(v?.at) || 0 }
        if (Object.keys(at).length) setReadAt((r) => ({ ...r, ...at }))
        return
      }
      reload()
    }
    chrome.storage.onChanged.addListener(listener)
    return () => { clearTimeout(timer); chrome.storage.onChanged.removeListener(listener) }
  }, [])

  // Entries open in the embedded reader on the right. The reader takes the article from the local
  // cache, else from Google Drive, and only as a last resort re-extracts the original page.
  const readerSrc = (url: string, title: string, id?: string) => {
    const pdf = id ? (pages ?? []).find((p) => p.id === id && p.kind === 'pdf') : undefined
    if (pdf) return chrome.runtime.getURL(`pdf/index.html#saved=${encodeURIComponent(pdf.id)}`)
    const book = id ? (pages ?? []).find((p) => p.id === id && p.kind === 'ebook') : undefined
    if (book) return chrome.runtime.getURL(`book/index.html#saved=${encodeURIComponent(book.id)}&embed=1`)
    const cand = id ?? (pages ?? []).find((p) => p.url === url)?.id
    const q = cand ? `saved=${encodeURIComponent(cand)}` : `url=${encodeURIComponent(url)}&title=${encodeURIComponent(title)}`
    return chrome.runtime.getURL(`reader/index.html?${q}&embed=1`)
  }
  const openReader = (url: string, title: string, id?: string) => {
    const next = { key: id ?? url, src: readerSrc(url, title, id) }
    if (next.src === current?.src || mayLeave()) setSel(next)
  }

  // Local PDFs and e-books: the file itself goes into IndexedDB (read by the PDF / e-book reader) and is uploaded to Drive as is.
  // 转成网页: an e-book as one saved article (chapters in order, pictures inlined, a 目录 on top); the book stays.
  const [converting, setConverting] = useState<Record<string, string>>({})
  const convertBook = async (p: SavedPageEntry, mode: 'local' | 'ocr' = 'local') => {
    const say = (m: string) => setConverting((c) => ({ ...c, [p.id]: m }))
    say('正在读取…')
    try {
      let ocrCfg: Awaited<ReturnType<typeof import('../shared/ocr').loadOcrConfig>>
      if (mode === 'ocr') {
        const { loadOcrConfig } = await import('../shared/ocr')
        ocrCfg = await loadOcrConfig()
        if (!ocrCfg) {
          setConverting((c) => { const { [p.id]: _, ...rest } = c; return rest })
          setNotice('尚未配置 PDF OCR 服务：请点左栏顶部 ⚙ 设置，在「PDF 高还原转网页（OCR）」填入 Mistral OCR 或 MinerU API Key。')
          return
        }
      }
      let art = await getArticle(p.id).catch(() => undefined)
      const fileOf = (a: typeof art) => p.kind === 'pdf' ? a?.pdf : a?.book
      if (!fileOf(art)) {
        const res = await chrome.runtime.sendMessage({ type: 'PAGE_DOWNLOAD', id: p.id }).catch(() => undefined) as { ok: boolean; error?: string } | undefined
        if (!res?.ok) throw new Error(res?.error ?? '文件不在这台电脑上，也没能从云端下载。')
        art = await getArticle(p.id).catch(() => undefined)
      }
      const file = fileOf(art)
      if (!file) throw new Error('找不到这个文件。')
      const progress = (done: number, total: number) => say(`正在转换 ${done}/${total}…`)
      let out: { title: string; byline: string; content: string; chapters: number }
      if (p.kind === 'pdf' && mode === 'ocr' && ocrCfg) {
        const { pdfToArticleViaOcr } = await import('../shared/ocr')
        const r = await pdfToArticleViaOcr(file, p.title, ocrCfg, say)
        out = { title: r.title, byline: '', content: r.content, chapters: r.pages }
      } else if (p.kind === 'pdf') {
        const { pdfToArticle } = await import('../shared/pdfToHtml')
        const r = await pdfToArticle(file, p.title, progress)
        out = { ...r, chapters: r.pages }
      } else {
        const { bookToArticle } = await import('../shared/bookToHtml')
        out = await bookToArticle(file, p.format ?? 'epub', p.title, progress)
      }
      if (!out.chapters || !out.content.trim()) throw new Error('没有读出任何正文。')
      const id = crypto.randomUUID()
      const savedAt = new Date().toISOString()
      const url = `markread://book/${id}` // (PDFs too: "book" = converted from a file)
      const title = p.title || out.title
      const siteName = p.kind === 'pdf' ? (mode === 'ocr' ? 'PDF · OCR 网页版' : 'PDF · 网页版') : '电子书 · 网页版'
      await putArticle({ id, title, url, siteName, byline: out.byline, content: out.content, savedAt })
      await editPages((l) => [{ id, title, url, siteName, byline: out.byline || undefined, savedAt, size: new Blob([out.content]).size, pending: true, ...(tagsOf(p).length ? { tags: tagsOf(p) } : {}), updatedAt: Date.now() }, ...l])
      await tagNew([id]) // (has the original's tags when there are any)
      setConverting((c) => { const { [p.id]: _, ...rest } = c; return rest })
      setNotice(`已${mode === 'ocr' ? '通过 OCR ' : ''}转成网页：「${title}」（${out.chapters} ${p.kind === 'pdf' ? '页' : '章'}）。原来的${p.kind === 'pdf' ? ' PDF' : '电子书'}保留，可以对比后删掉不要的那个。`)
      openReader(url, title, id)
      void chrome.runtime.sendMessage({ type: 'DRIVE_SYNC_NOW' }).catch(() => {})
    } catch (e) {
      say(`转成网页失败：${e instanceof Error ? e.message : String(e)}`)
    }
  }

  convert.current = (id, mode = 'local') => {
    const p = (pages ?? []).find((x) => x.id === id)
    if (p && (!converting[id] || converting[id].includes('失败'))) void convertBook(p, mode)
  }

  /** A saved page's own record in the reader (also right after importing, before the list has reloaded). */
  const openById = async (id: string) => {
    const p = (await listPages()).find((x) => x.id === id)
    if (p && (p.id === current?.key || mayLeave())) setSel({ key: id, src: p.kind === 'pdf' ? chrome.runtime.getURL(`pdf/index.html#saved=${encodeURIComponent(id)}`)
      : p.kind === 'ebook' ? chrome.runtime.getURL(`book/index.html#saved=${encodeURIComponent(id)}&embed=1`) : readerSrc(p.url, p.title, id) })
  }
  openImported.current = (id) => { setSettingsOpen(false); void openById(id) }
  /** Files dropped onto the list get the tag being shown; the button for importing is in 设置. */
  const [importBusy, setImportBusy] = useState('')
  const importDropped = async (files: FileList) => {
    const r = await importFiles(files, tagPick && tagPick !== DOCS_TAG ? [tagPick] : undefined, setImportBusy)
    setImportBusy('')
    setNotice(r.message)
    if (r.lastId) void openById(r.lastId)
  }

  const q = search.trim().toLowerCase()
  const all = pages ?? []
  const live = all.filter((p) => !p.archived)
  const finished = (p: SavedPageEntry) => isDone(p, progress[p.id])
  const places = byPlace(all, finished)
  const inView = places[view]
  const tags = countTags(inView)
  // The chosen tag may be gone by now (renamed, removed, none left here).
  const tag = tagPick && countTags(all).some(([t]) => t === tagPick) ? tagPick : undefined
  // Searching goes through everything, archived pages included; a chosen tag still applies.
  const shown = (q ? all : inView).filter((p) => (!tag || allTagsOf(p).includes(tag))
    && (!q || [p.title, p.url, p.siteName, ...allTagsOf(p)].some((s) => (s ?? '').toLowerCase().includes(q))))
  const sort = layout.sort && layout.sort in SORTS ? layout.sort : DEFAULT_SORT
  const inOrder = (a: SavedPageEntry, b: SavedPageEntry) =>
    sort === 'title' ? (a.title || a.url).localeCompare(b.title || b.url, 'zh')
      // Opened ones first (most recent first), never-opened ones after them by date added.
      : (sort === 'read' ? (readAt[b.id] ?? 0) - (readAt[a.id] ?? 0) : 0) || (b.savedAt ?? '').localeCompare(a.savedAt ?? '')
  shown.sort(inOrder)
  // 「★ 星标」 and 「归档」 are shown folder by folder (a search is one list). With a tag chosen, only folders that have it.
  const shelfView = !q && hasShelves(view) ? view : undefined
  const groups = shelfView && groupByShelf(shown, tag ? [] : emptyShelves[shelfView])
  if (groups) shown.splice(0, shown.length, ...groups.shelves.flatMap(([, l]) => l), ...groups.loose)
  const allShelves = shelfNames(all, [...(emptyShelves.star ?? []), ...(emptyShelves.archive ?? [])])
  const openShelves = (shelfView && layout.shelves?.[shelfView]) ?? []
  const setOpenShelves = (open: string[]) => { if (shelfView) saveLayout({ shelves: { ...layout.shelves, [shelfView]: open } }) }
  const createShelf = async (typed: string) => {
    const name = matchShelf(typed, allShelves)
    if (!name || !shelfView) return
    await addShelf(shelfView, name)
    setOpenShelves([...new Set([...openShelves, name])])
  }
  const renameOpen = async (from: string, typed: string) => {
    // (Only the case changed: that is this folder itself.)
    const to = matchShelf(typed, allShelves.filter((n) => n !== from))
    if (!to) return
    setOpenShelves([...new Set(openShelves.map((n) => (n === from ? to : n)))])
    await renameShelf(from, to)
  }
  const dropShelf = (name: string) => {
    const n = all.filter((p) => shelfOf(p) === name).length
    if (n && !confirm(`删除文件夹「${name}」？里面的 ${n} 篇文章不会被删除，只是不再放在文件夹里（星标和归档里都是）。`)) return
    void removeShelf(name)
  }
  // The page being read was deleted (here, in the reader, on another device): go on to the next one in the list.
  const seen = useRef({ all: new Set<string>(), shown: [] as string[] })
  useEffect(() => {
    if (!pages) return
    const { all, shown: before } = seen.current
    if (sel && all.has(sel.key) && !pages.some((p) => p.id === sel.key)) {
      unsaved.current = false
      const i = before.indexOf(sel.key)
      const next = i < 0 ? undefined : [...before.slice(i + 1), ...before.slice(0, i).reverse()].map((id) => pages.find((p) => p.id === id)).find((p) => p)
      if (next) openReader(next.url, next.title, next.id)
      else setSel(undefined)
    }
    seen.current = { all: new Set(pages.map((p) => p.id)), shown: shown.map((p) => p.id) }
  })
  // ---- AI 打标签 ----
  const untagged = inView.filter((p) => !tagsOf(p).length)
  const autoTag = async () => {
    setTagging('✨ AI 正在打标签…')
    try {
      const got = Object.entries(await tagPages(untagged.map((p) => p.id), { readFile: (art, p) => fileExcerpt(art, p.format), onProgress: (done, total) => setTagging(`✨ AI 正在打标签 ${done}/${total}…`) }))
      const done = got.filter(([, t]) => t.length)
      setNotice(`已给 ${done.length} 篇打上标签${got.length > done.length ? `，${got.length - done.length} 篇看不出主题` : ''}。`,
        done.length ? () => void setTags(Object.fromEntries(done.map(([id]) => [id, []]))) : undefined)
    } catch (e) {
      setNotice(`AI 打标签没有完成：${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setTagging('')
    }
  }

  const totalSize = (pages ?? []).reduce((s, p) => s + p.size, 0)
  // Opened on its own: the top one of Inbox (in the usual order, the article read last).
  // It stays there when it is archived, starred or finished: only deleting it goes on to another one.
  const first = all.find((p) => p.id === firstId.current) ?? [...places.inbox].sort(inOrder)[0] ?? live[0]
  firstId.current = first?.id
  const syncPercent = Math.round((syncUsed / chrome.storage.sync.QUOTA_BYTES) * 100)
  const pendingCount = (pages ?? []).filter((p) => p.pending).length
  const current = sel ?? (first ? { key: first.id, src: readerSrc(first.url, first.title, first.id) } : undefined)
  startNewNote.current = () => {
    if (!mayLeave()) return
    if (sel?.key !== NEW_NOTE_KEY) prevSel.current = sel
    const q = new URLSearchParams({ new: '1', embed: '1', t: String(Date.now()) })
    if (tag && tag !== DOCS_TAG) q.set('tag', tag)
    setSel({ key: NEW_NOTE_KEY, src: chrome.runtime.getURL(`reader/index.html?${q}`) })
  }
  useEffect(() => { unsaved.current = false }, [current?.src]) // another text there: nothing of it is changed
  // Keep the article being read in sight in the list (opened, next one after a deletion, another view or tag chosen).
  const pageList = useRef<HTMLDivElement>(null)
  // Alt+V: go to the place (Inbox / 读完 / ★ / 归档) the article is in, open its folder, and point it out.
  const [found, setFound] = useState<{ id: string }>()
  locate.current = () => {
    const p = all.find((x) => x.id === current?.key)
    if (!p) return
    const has = (v: View) => places[v].includes(p)
    const shelf = has('star') || has('archive') ? shelfOf(p) : undefined
    const to: View = has(view) && (!shelf || hasShelves(view)) ? view : (['archive', 'star', 'done', 'inbox'] as const).find(has) ?? 'inbox'
    if (to !== view || q || (tag && !allTagsOf(p).includes(tag))) setView(to)
    setSearching(false)
    const open = hasShelves(to) ? layout.shelves?.[to] ?? [] : []
    saveLayout({ leftHidden: false, ...(shelf && hasShelves(to) && !open.includes(shelf) ? { shelves: { ...layout.shelves, [to]: [...open, shelf] } } : {}) })
    setFound({ id: p.id })
  }
  turnView.current = (by) => {
    const all: View[] = ['inbox', 'done', 'star', 'archive']
    setView(all[(all.indexOf(view) + by + all.length) % all.length])
    setSearching(false)
    if (layout.leftHidden) saveLayout({ leftHidden: false })
  }
  useEffect(() => {
    const el = found && [...pageList.current?.querySelectorAll<HTMLElement>('li[data-page]') ?? []].find((x) => x.dataset.page === found.id)
    if (!el) return
    el.scrollIntoView({ block: 'center' })
    el.animate([{ boxShadow: '0 0 0 3px #F59E0B' }, { boxShadow: '0 0 0 3px #F59E0B', offset: .7 }, { boxShadow: '0 0 0 3px transparent' }], 1600)
  }, [found])
  const listed = !!current && shown.some((p) => p.id === current.key)
  useEffect(() => { if (listed) pageList.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' }) }, [current?.key, view, tag, listed])

  const card = (p: SavedPageEntry) => (
    <PageCard key={p.id} page={p} active={current?.key === p.id} onTag={setTag}
      progress={progress[p.id] ?? 0} readAt={sort === 'read' ? readAt[p.id] : undefined} local={localIds.has(p.id)} connected={drive.connected}
      task={converting[p.id]}
      onOpen={() => openReader(p.url, p.title, p.id)} />
  )

  return (
    <div className="page-theme flex h-screen overflow-hidden bg-[#F6F7F9] text-[#111827]" data-theme={theme}>
      {/* Left: one line of controls, then the list */}
      {!layout.leftHidden && (
      <aside className="relative flex flex-none flex-col border-r border-gray-200 bg-[#F6F7F9]" style={{ width: layout.left }}>
        <ResizeHandle edge="right" width={layout.left} min={LEFT.min} max={LEFT.max} defaultWidth={LEFT.def}
          onChange={(w) => setLayout((l) => ({ ...l, left: w }))} onCommit={(w) => saveLayout({ left: w })} />
        <div className="flex-none px-3 pb-1.5 pt-2">
          {/* The only line above the list: where (Inbox / 读完 / ★ / 归档, tags), order, 刷新, and the rest as icons. The search field opens over the first part. */}
          <div className="flex h-7 items-center gap-0.5 text-gray-500">
            {searching || search ? (
              <input type="search" autoFocus placeholder="搜索全部文章（含归档）和标签…" value={search} aria-label="搜索"
                onChange={(e) => setSearch(e.target.value)}
                onFocus={() => setSearching(true)} onBlur={() => setSearching(false)}
                onKeyDown={(e) => { if (e.key === 'Escape') { setSearch(''); setSearching(false) } }}
                className="mr-1 h-7 min-w-0 flex-1 rounded-md border border-[#2563EB] bg-white px-2 text-[13px] text-gray-800 outline-none" />
            ) : <>
              <Nav roomy={layout.left >= 320} tagged={shown.length} syncing={!!drive.syncing || connecting} onRefresh={() => void (drive.connected ? syncDrive() : connectDrive())} view={view} counts={countPlaces(places)}
                tags={tags} tag={tag} onView={setView} onTag={setTag} untagged={untagged.length} onAutoTag={() => void autoTag()} tagging={tagging}
                sort={sort} onSort={(k) => saveLayout({ sort: k })} />
              <button onClick={() => setSearching(true)} title="搜索" aria-label="搜索" className={iconBtn}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
              </button>
            </>}
            {/* The dot is the Drive sync state. */}
            <button onClick={() => setSettingsOpen(true)} aria-label="设置" className={`${iconBtn} relative`} data-drive-status
              title={['设置（模型、同步、AI 标签、Anki、导入 PDF / 电子书 / HTML、查询记录）', '', `${drive.connected ? providerLabel(drive.provider) : '云同步'}：${drive.status}${drive.email ? `（${drive.email}）` : ''}${drive.lastSync ? `，上次同步 ${formatDate(drive.lastSync)}` : ''}`, drive.lastError ?? '', `共 ${all.length} 篇，${formatSize(totalSize)}`, `Google 账户同步空间已用 ${syncPercent}%（${formatSize(syncUsed)} / 100 KB）`, `MarkRead v${chrome.runtime.getManifest().version}`].filter((x, i) => x || i === 1).join('\n')}>
              ⚙<span className={`absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full ${drive.lastError || !drive.connected ? 'bg-red-500' : drive.syncing ? 'animate-pulse bg-[#2563EB]' : 'bg-emerald-400'}`} aria-hidden />
            </button>
            <button onClick={() => saveLayout({ leftHidden: true })} title="隐藏左栏" aria-label="隐藏左栏" className={iconBtn}>«</button>
          </div>

          {/* (Otherwise the button above says it.) */}
          {tag && (searching || search) && (
            <div className="mt-1 flex items-center gap-1 text-[11.5px] text-[#2563EB]" data-tag-filter>
              <span className="min-w-0 truncate">只看 <b className="font-semibold">#{tag}</b> · {shown.length} 篇</span>
              <button aria-label="取消标签筛选" title="取消标签筛选" className="flex-none rounded px-1 hover:bg-gray-200/70" onClick={() => setTag(undefined)}>✕</button>
            </div>
          )}
          {drive.connected && drive.lastError && <p className="mt-1 text-[11px] text-red-600">{drive.status}：{drive.lastError}</p>}
          {!drive.connected && (
            <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] leading-relaxed text-amber-800" data-drive-banner>
              <p>
                云同步{drive.status === '需要重新连接' ? '授权已失效' : '还没连接'}
                {pendingCount ? `，${pendingCount} 篇只存在这台电脑上（标着「待上传」）` : ''}。
                支持 Google Drive 或坚果云（WebDAV），连接后自动同步。
              </p>
              {drive.lastError && <p className="mt-0.5 text-red-600">{drive.lastError}</p>}
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <button onClick={() => void connectDrive()} disabled={connecting}
                  className="rounded-md bg-[#2563EB] px-2.5 py-1 text-[12px] font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-60">
                  {connecting ? '连接中…' : '连接 Google Drive'}
                </button>
                <button onClick={() => setSettingsOpen(true)}
                  className="rounded-md border border-amber-300 bg-white px-2.5 py-1 text-[12px] font-medium text-amber-900 hover:bg-amber-100/60">
                  连接坚果云
                </button>
              </div>
            </div>
          )}

          {notice && (
            <div className="mt-2 flex items-center rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              <span className="flex-1">{notice.text}</span>
              {notice.undo && <button className="px-1 font-medium underline" onClick={() => { notice.undo!(); setNotice('') }}>撤销</button>}
              <button onClick={() => setNotice('')} className="px-1">✕</button>
            </div>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto border-t border-gray-200 px-3 py-1.5"
          onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy' } }}
          onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); void importDropped(e.dataTransfer.files) } }}>
          {tagging && <p className="mb-1 truncate px-1 text-[11.5px] text-[#2563EB]" data-tagging>{tagging}</p>}
          {!tagging && !!tagQueue?.items.length && (tagQueue.error && !retrying ? (
            <div className="mb-1 flex items-start gap-2 rounded-md bg-amber-50 px-2 py-1 text-[11.5px] leading-relaxed text-amber-800" data-tag-queue="failed">
              <span className="min-w-0 flex-1">{tagQueue.items.length} 篇新文章还没打上 AI 标签：{tagQueue.error}（会自动再试）</span>
              <button className="flex-none font-medium underline" onClick={() => { setRetrying(true); void chrome.runtime.sendMessage({ type: 'TAG_RETRY' }).catch(() => {}).finally(() => setRetrying(false)) }}>重试</button>
              <button className="flex-none" aria-label="这些不用打了" title="这些不用打了" onClick={() => void clearTagQueue()}>✕</button>
            </div>
          ) : <p className="mb-1 truncate px-1 text-[11.5px] text-[#2563EB]" data-tag-queue="running">✨ AI 正在给 {tagQueue.items.length} 篇新文章打标签…</p>)}
          {importBusy && <p className="mb-2 truncate text-[11px] text-[#2563EB]">{importBusy}</p>}
          {pages === null ? (
            <div className="py-16 text-center text-[13px] text-gray-400">加载中…</div>
          ) : shown.length === 0 && !groups?.shelves.length ? (
            <div className="py-16 text-center text-[13px] leading-relaxed text-gray-400">
{q ? '没有匹配的结果' : tag ? `这里没有带「${tag}」标签的文章。` : view === 'archive' ? '没有归档的文章。' : view === 'done' ? '还没有读完的文章。读到末尾的会自动出现在这里。' : view === 'star' ? '还没有加星的文章。想反复读的，点文章上的 ☆，或把它拖到「★」上。' : all.length ? 'Inbox 清空了。' : '还没有保存任何网页。在网页上点扩展图标 →「保存正文」，或按 Alt+Shift+S。'}
            </div>
          ) : (
            <div ref={pageList}>
              {groups ? <ShelfList groups={groups} current={current?.key} open={openShelves} onOpen={setOpenShelves} naming={naming} onNaming={setNaming} onCreate={(n) => void createShelf(n)}
                onRename={(a, b) => void renameOpen(a, b)} onRemove={dropShelf} onDropPage={(id, s) => void setShelf(id, s)} card={card} />
                : <ul className="space-y-1">{shown.map(card)}</ul>}
            </div>
          )}
        </div>
      </aside>
      )}

      {settingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-6" onClick={() => setSettingsOpen(false)}>
          <div className="relative h-full max-h-[880px] w-[640px] overflow-hidden rounded-2xl bg-[#F6F7F9] shadow-xl" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setSettingsOpen(false)} aria-label="关闭设置" title="关闭（Esc）"
              className="absolute right-3 top-3 z-10 rounded-md bg-white/80 px-2 py-1 text-gray-500 shadow-sm hover:text-gray-800">✕</button>
            <iframe src={chrome.runtime.getURL('options/index.html')} title="设置" className="h-full w-full border-0" />
          </div>
        </div>
      )}

      {/* Right: the reader itself */}
      <main className="relative min-w-0 flex-1 bg-white">
        {current && converting[current.key] && (
          <p role="status" data-converting className={`absolute bottom-5 left-1/2 z-20 max-w-[80%] -translate-x-1/2 rounded-full border border-gray-200 bg-white px-4 py-1.5 text-[12.5px] shadow-md ${converting[current.key].includes('失败') ? 'text-red-600' : 'text-[#2563EB]'}`}>
            {converting[current.key]}
            {converting[current.key].includes('失败') && <button aria-label="关闭" className="pl-2 text-gray-400" onClick={() => setConverting((c) => { const { [current.key]: _, ...rest } = c; return rest })}>✕</button>}
          </p>
        )}
        {layout.leftHidden && (
          <button onClick={() => saveLayout({ leftHidden: false })} title="显示列表"
            className="absolute left-0 top-1/2 z-20 rounded-r-md border border-l-0 border-gray-200 bg-white px-1 py-3 text-[12px] leading-tight text-gray-600 shadow-sm hover:bg-gray-50"
            style={{ writingMode: 'vertical-rl' }}>列表 »</button>
        )}
        {current ? (
          <iframe ref={frame} key={current.src} src={current.src} title="阅读" className="h-full w-full border-0" />
        ) : (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-end border-b border-gray-200 px-4 py-1.5 text-[13px]">
              <button type="button" data-new-note onClick={() => startNewNote.current()}
                className="rounded-md border border-gray-200 bg-white px-2 py-0.5 text-gray-700 hover:bg-gray-50">＋ 新建笔记</button>
            </div>
            <div className="flex flex-1 flex-col items-center justify-center gap-3 text-sm text-gray-400">
              <span>{pages === null ? '加载中…' : '在左侧选择一篇文章开始阅读'}</span>
              {pages !== null && (
                <button type="button" onClick={() => startNewNote.current()}
                  className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[13px] text-gray-700 hover:bg-gray-50">＋ 新建笔记</button>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
