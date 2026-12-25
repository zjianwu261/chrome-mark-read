import { useEffect, useRef, useState } from 'react'
import type { SavedPageEntry } from '../shared/messages'
import { editPages, listPages, migratePages, normalizeUrl } from '../shared/pages'
import { Markdown } from '../shared/Markdown'
import { HistoryTab } from './HistoryTab'
import { putHistory, type HistoryRecord } from '../shared/history'
import type { DriveState } from '../background/drive'
import { MARKDOWN_CSS } from '../shared/markdownCss'
import { articleIds, getArticle, putArticle } from '../shared/idb'
import { askAndDelete } from '../shared/deletePage'
import { ReaderControls } from './ReaderControls'
import { loadPrefs, onPrefsChanged, type Theme } from '../shared/readerPrefs'
import { ReadingListImport } from './ReadingListImport'
import { useImportJobs } from './useImportJobs'
import { READ_DONE, READ_POS_PREFIX, type ReadPos } from '../shared/readPos'
import { ALL, ARCHIVE, DOCS, FIVE, FolderBar, PAGE_DRAG_TYPE, UNFILED } from './FolderBar'
import { getFolders, moveToFolder, setArchived, setRating } from '../shared/folders'
import { Stars } from '../shared/Stars'
import { BOOK_ACCEPT, BOOK_MIME, bookFormat, fileBadge, isDocEntry, isFileEntry } from '../shared/books'
import { ResizeHandle } from '../shared/ResizeHandle'
import { LOCAL_HL_PREFIX, editHighlights, type ExplainEntry, type HighlightRecord } from '../shared/sync'

interface PageHighlights { url: string; marks: { id: string; text: string; note?: string; explain?: ExplainEntry[] }[] }

async function readHighlights(): Promise<PageHighlights[]> {
  const all = await chrome.storage.local.get(null)
  return Object.entries(all)
    .filter(([k]) => k.startsWith(LOCAL_HL_PREFIX))
    .map(([k, v]) => ({ url: k.slice(LOCAL_HL_PREFIX.length), marks: Object.entries((v && typeof v === 'object' ? v : {}) as HighlightRecord).filter(([, m]) => m && typeof m === 'object').map(([id, m]) => ({ id, text: String(m.text ?? ''), note: m.note, explain: Array.isArray(m.explain) ? m.explain.filter((e) => e && typeof e === 'object') : undefined })) }))
    .filter((p) => p.marks.length > 0)
}

/** Left column width / visibility of the 稍后阅读 page, remembered across visits. */
const LAYOUT_KEY = 'savedLayout'
const LEFT = { min: 260, max: 640, def: 360 }
interface Layout { left: number; leftHidden: boolean; sort?: SortKey }
/** The category chosen in this tab (a reload keeps it; a newly opened page starts at Inbox). */
const FOLDER_KEY = 'mr-folder'

/** Order of the 正文 list. 最近阅读 uses the reading position's timestamp (this computer only). */
type SortKey = 'added' | 'read' | 'rating' | 'title'
const SORTS: Record<SortKey, string> = { added: '最近添加', read: '最近阅读', rating: '评分', title: '标题' }

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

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

export function SavedPages() {
  const [pages, setPages] = useState<SavedPageEntry[] | null>(null)
  // The left column takes the reader's colour theme (浅色 / 米色 / 深色).
  const [theme, setTheme] = useState<Theme>('light')
  useEffect(() => { void loadPrefs().then((p) => setTheme(p.theme)); return onPrefsChanged((p) => setTheme(p.theme)) }, [])
  const [localIds, setLocalIds] = useState<Set<string>>(new Set())
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState('')
  const [tab, setTab] = useState<'pages' | 'highlights' | 'history'>('pages')
  const [drive, setDrive] = useState<DriveState>({ connected: false, status: '未连接' })
  const [highlights, setHighlights] = useState<PageHighlights[]>([])
  const [syncUsed, setSyncUsed] = useState(0)
  const [folderList, setFolderList] = useState<string[]>([])
  /** Reading progress per saved page id (0–1). */
  const [progress, setProgress] = useState<Record<string, number>>({})
  const [readAt, setReadAt] = useState<Record<string, number>>({})
  /** What the right-hand reader shows; undefined = the newest page of the default list. */
  const [sel, setSel] = useState<{ key: string; src: string }>()
  // 高亮 tab <-> the reader on the right: the article being read (its URL as the reader reports it) and the mark in focus.
  const frame = useRef<HTMLIFrameElement>(null)
  const hlList = useRef<HTMLUListElement>(null)
  const [readingUrl, setReadingUrl] = useState('')
  // 高亮 tab scope: what is on screen in the reader now (default), the whole article, or every page.
  const [hlScope, setHlScope] = useState<'screen' | 'article' | 'all'>('screen')
  const hlAll = hlScope === 'all'
  const [visibleMarks, setVisibleMarks] = useState<string[]>()
  // Another article chosen: forget the old one until the reader reports the new one (fallback: the list's URL).
  useEffect(() => { setReadingUrl(''); setFocusMark(undefined); setVisibleMarks(undefined) }, [sel?.src])
  const [focusMark, setFocusMark] = useState<{ url: string; id: string; n: number }>()
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow) return
      const d = e.data as { source?: string; type?: string; url?: string; id?: string; ids?: string[] }
      if (d?.source !== 'markread-reader' || !d.url) return
      if (d.type === 'open') { setReadingUrl(d.url); setFocusMark(undefined) }
      if (d.type === 'visible' && Array.isArray(d.ids)) setVisibleMarks(d.ids)
      if (d.type === 'mark' && d.id) setFocusMark({ url: d.url, id: d.id, n: Date.now() })
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])
  const sameUrl = (a: string, b: string) => !!a && !!b && normalizeUrl(a) === normalizeUrl(b)
  // Keep the list on what is being read: the article's highlights, or the mark just clicked in the text.
  useEffect(() => {
    if (tab !== 'highlights' || !hlList.current) return
    const sel = focusMark ? `[data-mark-id="${CSS.escape(focusMark.id)}"]` : '[data-current-page]'
    hlList.current.querySelector(sel)?.scrollIntoView({ block: focusMark ? 'center' : 'start', behavior: 'smooth' })
  }, [tab, readingUrl, focusMark])
  /** A mark clicked in the 高亮 tab: scroll the open article to it, or open the article there. */
  const gotoMark = (url: string, id: string) => {
    setFocusMark({ url, id, n: Date.now() })
    if (sameUrl(url, readingUrl) && frame.current?.contentWindow) frame.current.contentWindow.postMessage({ source: 'markread-page', type: 'goto', id }, location.origin)
    else if (url.startsWith('book:')) openReader('', '', url.slice(5))
    else openReader(url, url, undefined, id)
  }
  const [importing, setImporting] = useState(false)
  const importJobs = useImportJobs()
  const [settingsOpen, setSettingsOpen] = useState(false)
  useEffect(() => {
    if (!settingsOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setSettingsOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [settingsOpen])
  const [connecting, setConnecting] = useState(false)
  const connectDrive = async () => {
    setConnecting(true)
    try {
      const st: DriveState = await chrome.runtime.sendMessage({ type: 'DRIVE_CONNECT' })
      if (st) setDrive(st)
    } finally {
      setConnecting(false)
    }
  }
  const [picked, setPicked] = useState(() => sessionStorage.getItem(FOLDER_KEY) ?? undefined)
  const pickFolder = (f: string) => { setPicked(f); sessionStorage.setItem(FOLDER_KEY, f) }
  const firstId = useRef<string>()
  const [layout, setLayout] = useState<Layout>({ left: LEFT.def, leftHidden: false })
  useEffect(() => {
    void chrome.storage.local.get(LAYOUT_KEY).then((d) => d[LAYOUT_KEY] && setLayout((l) => ({ ...l, ...d[LAYOUT_KEY] })))
  }, [])
  const saveLayout = (patch: Partial<Layout>) => setLayout((l) => {
    const next = { ...l, ...patch }
    void chrome.storage.local.set({ [LAYOUT_KEY]: next })
    return next
  })

  useEffect(() => {
    const load = async () => {
      await migratePages()
      const list = (await listPages()).filter((p) => !p.deleted).sort((a, b) => (b.savedAt ?? '').localeCompare(a.savedAt ?? ''))
      setPages(list)
      setFolderList(await getFolders())
      setHighlights(await readHighlights())
      setDrive(((await chrome.storage.local.get('driveState')).driveState as DriveState | undefined) ?? { connected: false, status: '未连接' })
      await migrateExplanations()
      setSyncUsed(await chrome.storage.sync.getBytesInUse(null))
      setLocalIds(await articleIds().catch(() => new Set<string>()))
      const all = await chrome.storage.local.get(null)
      const positions = Object.entries(all).filter(([k]) => k.startsWith(READ_POS_PREFIX + 'saved:'))
        .map(([k, v]) => [k.slice((READ_POS_PREFIX + 'saved:').length), v as ReadPos | undefined] as const)
      setProgress(Object.fromEntries(positions.map(([id, v]) => [id, Number(v?.ratio) || 0])))
      // Only articles actually read count (the page auto-opens the newest one, which stamps a 0% position).
      setReadAt(Object.fromEntries(positions.map(([id, v]) => [id, (Number(v?.ratio) || 0) > 0.01 ? Number(v?.at) || 0 : 0])))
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

  // 重新抓取 from the list: busy / error per article; the reader on the right reloads when it shows that one.
  const [refetch, setRefetch] = useState<Record<string, string>>({})
  const [reloadNonce, setReloadNonce] = useState(0)
  const refetchPage = async (p: SavedPageEntry) => {
    setRefetch((r) => ({ ...r, [p.id]: '正在重新抓取…' }))
    const res = await chrome.runtime.sendMessage({ type: 'PAGE_REFETCH', id: p.id }).catch((e) => ({ ok: false, error: String(e) })) as { ok: boolean; error?: string }
    setRefetch((r) => { const { [p.id]: _x, ...rest } = r; return res?.ok ? rest : { ...rest, [p.id]: `失败：${res?.error ?? '后台没有响应'}` } })
    if (res?.ok) setReloadNonce((n) => n + 1)
  }

  const remove = async (p: SavedPageEntry) => {
    await askAndDelete(p)
  }

  const clearHighlights = async (url: string) => {
    if (confirm('删除这个网页上的全部高亮？其他设备上也会一起删除。')) await editHighlights(url, (saved) => { for (const k of Object.keys(saved)) delete saved[k] })
  }

  // Entries open in the embedded reader on the right. The reader takes the article from the local
  // cache, else from Google Drive, and only as a last resort re-extracts the original page.
  const readerSrc = (url: string, title: string, id?: string, hl?: string) => {
    const pdf = id ? (pages ?? []).find((p) => p.id === id && p.kind === 'pdf') : undefined
    if (pdf) return chrome.runtime.getURL(`pdf/index.html#saved=${encodeURIComponent(pdf.id)}`)
    const book = id ? (pages ?? []).find((p) => p.id === id && p.kind === 'ebook') : undefined
    if (book) return chrome.runtime.getURL(`book/index.html#saved=${encodeURIComponent(book.id)}&embed=1`)
    const cand = id ?? (pages ?? []).find((p) => p.url === url)?.id
    const q = cand ? `saved=${encodeURIComponent(cand)}` : `url=${encodeURIComponent(url)}&title=${encodeURIComponent(title)}`
    return chrome.runtime.getURL(`reader/index.html?${q}&embed=1${hl ? `&hl=${encodeURIComponent(hl)}` : ''}`)
  }
  const openReader = (url: string, title: string, id?: string, hl?: string) =>
    setSel({ key: id ?? url, src: readerSrc(url, title, id, hl) })

  // Local PDFs and e-books: the file itself goes into IndexedDB (read by the PDF / e-book reader) and is uploaded to Drive as is.
  // 转成网页: an e-book as one saved article (chapters in order, pictures inlined, a 目录 on top); the book stays.
  const [converting, setConverting] = useState<Record<string, string>>({})
  const convertBook = async (p: SavedPageEntry) => {
    const say = (m: string) => setConverting((c) => ({ ...c, [p.id]: m }))
    say('正在读取…')
    try {
      let art = await getArticle(p.id).catch(() => undefined)
      const fileOf = (a: typeof art) => p.kind === 'pdf' ? a?.pdf : a?.book
      if (!fileOf(art)) {
        const res = await chrome.runtime.sendMessage({ type: 'PAGE_DOWNLOAD', id: p.id }).catch(() => undefined) as { ok: boolean; error?: string } | undefined
        if (!res?.ok) throw new Error(res?.error ?? '文件不在这台电脑上，也没能从 Google Drive 下载。')
        art = await getArticle(p.id).catch(() => undefined)
      }
      const file = fileOf(art)
      if (!file) throw new Error('找不到这个文件。')
      const progress = (done: number, total: number) => say(`正在转换 ${done}/${total}…`)
      let out: { title: string; byline: string; content: string; chapters: number }
      if (p.kind === 'pdf') {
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
      await putArticle({ id, title, url, siteName: p.kind === 'pdf' ? 'PDF · 网页版' : '电子书 · 网页版', byline: out.byline, content: out.content, savedAt })
      await editPages((l) => [{ id, title, url, siteName: p.kind === 'pdf' ? 'PDF · 网页版' : '电子书 · 网页版', byline: out.byline || undefined, savedAt, size: new Blob([out.content]).size, pending: true, folder: p.folder, updatedAt: Date.now() }, ...l])
      setConverting((c) => { const { [p.id]: _, ...rest } = c; return rest })
      setNotice(`已转成网页：「${title}」（${out.chapters} ${p.kind === 'pdf' ? '页' : '章'}）。原来的${p.kind === 'pdf' ? ' PDF' : '电子书'}保留，可以对比后删掉不要的那个。`)
      openReader(url, title, id)
      void chrome.runtime.sendMessage({ type: 'DRIVE_SYNC_NOW' }).catch(() => {})
    } catch (e) {
      say(`失败：${e instanceof Error ? e.message : String(e)}`)
    }
  }

  const pdfInput = useRef<HTMLInputElement>(null)
  const [pdfBusy, setPdfBusy] = useState('')
  const importPdfs = async (files: FileList | File[]) => {
    const isPdf = (f: File) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name)
    const list = [...files].filter((f) => isPdf(f) || bookFormat(f.name))
    if (!list.length) { setNotice('只能导入 PDF 和电子书（EPUB / MOBI / AZW3 / FB2 / CBZ）。'); return }
    const folderNow = picked && ![ALL, UNFILED, ARCHIVE, FIVE, DOCS].includes(picked) ? picked : undefined
    let lastId = ''
    // Same file (name + size) already imported: don't add it twice, open the existing one.
    const existing = (await listPages()).filter((p) => isFileEntry(p) && !p.deleted)
    const skipped: string[] = []
    let added = 0
    let failed = false
    for (const [i, f] of list.entries()) {
      setPdfBusy(`正在导入 ${i + 1}/${list.length}：${f.name}`)
      const format = isPdf(f) ? undefined : bookFormat(f.name)
      const title = f.name.replace(/\.[a-z0-9]+$/i, '') || (format ? '电子书' : 'PDF')
      const dup = existing.find((p) => p.title === title && p.size === f.size)
      if (dup) { skipped.push(f.name); lastId = dup.id; continue }
      try {
        const id = crypto.randomUUID()
        const savedAt = new Date().toISOString()
        if (format) {
          await putArticle({ id, title, url: '', siteName: '电子书', byline: '', content: '', savedAt, book: new Blob([f], { type: BOOK_MIME[format] }) })
          await editPages((l) => [{ id, title, url: '', siteName: '电子书', savedAt, size: f.size, pending: true, kind: 'ebook', format, folder: folderNow, updatedAt: Date.now() }, ...l])
        } else {
          await putArticle({ id, title, url: '', siteName: '本地 PDF', byline: '', content: '', savedAt, pdf: new Blob([f], { type: 'application/pdf' }) })
          await editPages((l) => [{ id, title, url: '', siteName: '本地 PDF', savedAt, size: f.size, pending: true, kind: 'pdf', folder: folderNow, updatedAt: Date.now() }, ...l])
        }
        lastId = id
        added++
        existing.push({ id, title, url: '', siteName: '', savedAt, size: f.size, kind: format ? 'ebook' : 'pdf', updatedAt: 0 })
      } catch (e) {
        failed = true
        setNotice(`导入「${f.name}」失败：${e instanceof Error ? e.message : String(e)}`)
      }
    }
    setPdfBusy('')
    if (failed) { /* keep the error on screen */ } else if (skipped.length) {
      setNotice(`${added ? `已导入 ${added} 个文件；` : ''}${skipped.length === 1 ? `「${skipped[0]}」` : `${skipped.length} 个文件`}之前已经导入过，没有重复添加${added ? '' : '，已为你打开'}。`)
    } else if (added) {
      setNotice(`已导入 ${added} 个文件。`)
    }
    if (lastId) {
      const isBook = (await listPages()).find((p) => p.id === lastId)?.kind === 'ebook'
      setSel({ key: lastId, src: chrome.runtime.getURL(`${isBook ? 'book' : 'pdf'}/index.html#saved=${encodeURIComponent(lastId)}${isBook ? '&embed=1' : ''}`) })
    }
    void chrome.runtime.sendMessage({ type: 'DRIVE_SYNC_NOW' }).catch(() => {})
  }

  const q = search.trim().toLowerCase()
  // Folders: the synced list first, then any that only appear on records (arrived from another device).
  const folders = [...new Set([...folderList, ...(pages ?? []).map((p) => p.folder).filter((f): f is string => !!f)])]
  const folderCounts: Record<string, number> = {}
  const live = (pages ?? []).filter((p) => !p.archived)
  const archivedCount = (pages?.length ?? 0) - live.length
  const fiveCount = (pages ?? []).filter((p) => p.rating === 5).length
  const docsCount = live.filter(isDocEntry).length
  for (const p of live) folderCounts[p.folder ?? UNFILED] = (folderCounts[p.folder ?? UNFILED] ?? 0) + 1
  // Nothing chosen yet: Inbox, what is still to be sorted. 全部 when there is nothing in it, and while searching.
  const folder = picked ?? (!q && folders.length && folderCounts[UNFILED] ? UNFILED : ALL)
  const activeFolder = folder === ALL || folder === UNFILED || folder === ARCHIVE || folder === FIVE || folder === DOCS || folders.includes(folder) ? folder : ALL
  const shown = (pages ?? []).filter((p) =>
    (activeFolder === FIVE ? p.rating === 5 : activeFolder === DOCS ? !p.archived && isDocEntry(p) : activeFolder === ARCHIVE ? !!p.archived : !p.archived && (activeFolder === ALL || (p.folder ?? UNFILED) === activeFolder))
    && (!q || [p.title, p.url, p.siteName].some((s) => (s ?? '').toLowerCase().includes(q))))
  const sort = layout.sort ?? 'added'
  if (sort === 'title') shown.sort((a, b) => (a.title || a.url).localeCompare(b.title || b.url, 'zh'))
  // Opened ones first (most recent first), never-opened ones after them by date added.
  // 评分: most stars first, unrated last, ties by date added.
  else if (sort === 'rating') shown.sort((a, b) => ((b.rating ?? 0) - (a.rating ?? 0)) || (b.savedAt ?? '').localeCompare(a.savedAt ?? ''))
  else if (sort === 'read') shown.sort((a, b) => ((readAt[b.id] ?? 0) - (readAt[a.id] ?? 0)) || (b.savedAt ?? '').localeCompare(a.savedAt ?? ''))
  // The page being read was deleted (here, in the reader, on another device): go on to the next one in the list.
  const seen = useRef({ all: new Set<string>(), shown: [] as string[] })
  useEffect(() => {
    if (!pages) return
    const { all, shown: before } = seen.current
    if (sel && all.has(sel.key) && !pages.some((p) => p.id === sel.key)) {
      const i = before.indexOf(sel.key)
      const next = i < 0 ? undefined : [...before.slice(i + 1), ...before.slice(0, i).reverse()].map((id) => pages.find((p) => p.id === id)).find((p) => p)
      if (next) openReader(next.url, next.title, next.id)
      else setSel(undefined)
    }
    seen.current = { all: new Set(pages.map((p) => p.id)), shown: shown.map((p) => p.id) }
  })
  const totalSize = (pages ?? []).reduce((s, p) => s + p.size, 0)
  // 高亮 tab: the article open on the right only (「全部」 lists every page's marks).
  // Opened on its own: the newest page of the default list. It stays that one when it is moved to a folder meanwhile.
  const first = live.find((p) => p.id === firstId.current) ?? live.find((p) => !p.folder) ?? live[0]
  firstId.current = first?.id
  const currentForHl = sel ?? (first ? { key: first.id } : undefined)
  const readingNow = readingUrl || (pages ?? []).find((p) => p.id === currentForHl?.key)?.url || currentForHl?.key || ''
  const pageHighlights = highlights.filter((h) => sameUrl(h.url, readingNow))
  const pageMarkCount = pageHighlights.reduce((n, h) => n + h.marks.length, 0)
  // E-book highlights are keyed book:<page id> (made in the phone app).
  const titleOf = (url: string) => (url.startsWith('book:') ? (pages ?? []).find((p) => p.id === url.slice(5)) : (pages ?? []).find((p) => sameUrl(p.url, url)))?.title || url
  // On screen: only the marks the reader reports as visible, in reading order (until it reports, the whole article).
  const screenHighlights = visibleMarks ? pageHighlights.map((h) => ({ ...h, marks: visibleMarks.map((id) => h.marks.find((m) => m.id === id)).filter((m): m is NonNullable<typeof m> => !!m) })).filter((h) => h.marks.length) : pageHighlights
  const shownHighlights = (hlScope === 'all' ? highlights : hlScope === 'screen' ? screenHighlights : pageHighlights).filter((h) =>
    !q || (h.url ?? '').toLowerCase().includes(q) || h.marks.some((m) => [m.text ?? '', m.note ?? ''].some((t) => t.toLowerCase().includes(q))))
  const syncPercent = Math.round((syncUsed / chrome.storage.sync.QUOTA_BYTES) * 100)
  const pendingCount = (pages ?? []).filter((p) => p.pending).length
  const current = sel ?? (first ? { key: first.id, src: readerSrc(first.url, first.title, first.id) } : undefined)
  const tabClass = (on: boolean) =>
    `flex-1 rounded-lg px-2 py-1 text-[13px] ${on ? 'bg-white font-medium shadow-sm' : 'text-gray-500 hover:text-gray-800'}`

  const btn = 'rounded-md border border-gray-200 px-2 py-0.5 text-[11px] text-gray-500 hover:bg-gray-50'
  const delBtn = 'rounded-md border border-gray-200 px-2 py-0.5 text-[11px] text-gray-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600'

  return (
    <div className="page-theme flex h-screen overflow-hidden bg-[#F6F7F9] text-[#111827]" data-theme={theme}>
      {/* Left: list, search, tabs, reading controls, settings */}
      {!layout.leftHidden && (
      <aside className="relative flex flex-none flex-col border-r border-gray-200 bg-[#F6F7F9]" style={{ width: layout.left }}>
        <ResizeHandle edge="right" width={layout.left} min={LEFT.min} max={LEFT.max} defaultWidth={LEFT.def}
          onChange={(w) => setLayout((l) => ({ ...l, left: w }))} onCommit={(w) => saveLayout({ left: w })} />
        <div className="flex-none px-4 pb-2 pt-4">
          <div className="mb-3 flex items-center gap-2.5">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-[#2563EB] text-base font-bold text-white">I</span>
            <div className="min-w-0 flex-1">
              <h1 className="text-[15px] font-semibold leading-tight">稍后阅读</h1>
              <p className="truncate text-[11px] text-gray-500" data-drive-status
                title={[`Google 账户同步空间已用 ${syncPercent}%（${formatSize(syncUsed)} / 100 KB）`, drive.lastError ?? ''].filter(Boolean).join('\n')}>
                共 {live.length} 篇{archivedCount ? `（归档 ${archivedCount}）` : ''} · {formatSize(totalSize)} · Drive：{drive.status}{drive.lastSync ? ` · ${formatDate(drive.lastSync)}` : ''} · v{chrome.runtime.getManifest().version}
              </p>
            </div>
            <button onClick={() => saveLayout({ leftHidden: true })} title="隐藏左栏" aria-label="隐藏左栏"
              className="flex-none rounded-md px-1.5 py-0.5 text-[15px] leading-none text-gray-400 hover:bg-gray-200/70 hover:text-gray-700">«</button>
          </div>

          <div className="mb-2 flex gap-1.5">
            <input type="search" placeholder="搜索标题、网址或站点…" value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="min-w-0 flex-1 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[13px] outline-none focus:border-[#2563EB]" />
            {tab === 'pages' && (
              <select value={sort} onChange={(e) => saveLayout({ sort: e.target.value as SortKey })} aria-label="排序" title="排序"
                className="flex-none rounded-lg border border-gray-200 bg-white px-1.5 py-1.5 text-[12px] text-gray-600 outline-none focus:border-[#2563EB]">
                {(Object.keys(SORTS) as SortKey[]).map((k) => <option key={k} value={k}>{SORTS[k]}</option>)}
              </select>
            )}
          </div>

          <div className="flex gap-1 rounded-xl bg-gray-200/70 p-1">
            <button className={tabClass(tab === 'pages')} onClick={() => setTab('pages')}>正文 {live.length}</button>
            <button className={tabClass(tab === 'highlights')} onClick={() => setTab('highlights')}>高亮 {pageMarkCount}</button>
            <button className={tabClass(tab === 'history')} onClick={() => setTab('history')}>查询记录</button>
          </div>

          {!drive.connected && (
            <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] leading-relaxed text-amber-800" data-drive-banner>
              <p>
                Google Drive {drive.status === '需要重新连接' ? '授权已失效' : '还没连接'}
                {pendingCount ? `，${pendingCount} 篇只存在这台电脑上（标着「待上传」）` : ''}。
                连接一次后，以后保存的正文都会自动上传。
              </p>
              {drive.lastError && <p className="mt-0.5 text-red-600">{drive.lastError}</p>}
              <button onClick={() => void connectDrive()} disabled={connecting}
                className="mt-1.5 rounded-md bg-[#2563EB] px-2.5 py-1 text-[12px] font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-60">
                {connecting ? '连接中…（请在弹出的窗口里授权）' : '连接 Google Drive'}
              </button>
            </div>
          )}

          {notice && (
            <div className="mt-2 flex items-center rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              <span className="flex-1">{notice}</span>
              <button onClick={() => setNotice('')} className="px-1">✕</button>
            </div>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3"
          onDragOver={(e) => { if (tab === 'pages' && e.dataTransfer.types.includes('Files')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy' } }}
          onDrop={(e) => { if (tab === 'pages' && e.dataTransfer.files.length) { e.preventDefault(); void importPdfs(e.dataTransfer.files) } }}>
          {tab === 'history' ? (
            <HistoryTab q={q} openReader={(u, t) => openReader(u, t || u)} />
          ) : tab === 'highlights' ? (
            <>
            <div className="mb-2 flex items-center gap-2 text-[12px] text-gray-500">
              <span className="min-w-0 flex-1 truncate">{hlScope === 'screen' ? '正文当前这一屏的划线与解释' : hlScope === 'article' ? `这篇文章的全部划线（${pageMarkCount}）` : '所有网页的划线'}</span>
              <div className="flex flex-none gap-0.5 rounded-lg bg-gray-200/70 p-0.5">
                {([['screen', '当前屏'], ['article', '整篇'], ['all', '全部']] as const).map(([k, label]) => (
                  <button key={k} onClick={() => setHlScope(k)}
                    className={`rounded-md px-1.5 py-0.5 text-[11px] ${hlScope === k ? 'bg-white font-medium shadow-sm' : 'hover:text-gray-800'}`}>{label}</button>
                ))}
              </div>
            </div>
            {shownHighlights.length === 0 ? (
              <div className="py-16 text-center text-[13px] text-gray-400">
                {q ? '没有匹配的结果' : hlAll ? '还没有高亮。在网页上选中文字，点工具栏里的「高亮」或「解释」。' : !pageMarkCount ? '这篇还没有高亮和解释。在右边正文里选中文字，点「高亮」或「解释」。' : `这一屏没有划线。这篇共 ${pageMarkCount} 条，读到有划线的地方会显示在这里。`}
              </div>
            ) : (
              <ul ref={hlList} className="space-y-2">
                <style>{MARKDOWN_CSS}</style>
                {shownHighlights.map((h) => (
                  <li key={h.url} data-current-page={sameUrl(h.url, readingUrl) || undefined}
                    className={`scroll-mt-2 rounded-xl border bg-white p-3 ${sameUrl(h.url, readingUrl) || current?.key === h.url ? 'border-[#2563EB]' : 'border-gray-200'}`}>
                    <div className="mb-2 flex items-center gap-1.5">
                      <button onClick={() => h.url.startsWith('book:') ? openReader('', '', h.url.slice(5)) : openReader(h.url, h.url)} title={h.url}
                        className="min-w-0 flex-1 truncate text-left text-[13px] font-medium text-[#2563EB] hover:underline">{titleOf(h.url)}</button>
                      <button onClick={() => clearHighlights(h.url)} className={delBtn}>删除</button>
                    </div>
                    <ul className="space-y-1.5">
                      {h.marks.map((m) => (
                        <li key={m.id} data-mark-id={m.id}
                          className={`border-l-[3px] bg-yellow-50 px-2 py-1 text-[12px] leading-relaxed transition-shadow ${focusMark?.id === m.id && sameUrl(focusMark.url, h.url) ? 'border-[#2563EB] ring-2 ring-[#2563EB]/40' : 'border-yellow-300'}`}>
                          <button className="block text-left hover:text-[#2563EB]" title="在右侧定位到这条高亮"
                            onClick={() => gotoMark(h.url, m.id)}>{m.text}</button>
                          {m.note && <div className="mt-1 whitespace-pre-wrap border-t border-yellow-200 pt-1 text-gray-600" data-note>{m.note}</div>}
                          {m.explain?.map((e, i) => (
                            <details key={`${hlScope}-${i}`} open={hlScope === 'screen'} className="group mt-1 text-gray-600">
                              <summary className="cursor-pointer">{e.action}<span className="group-open:hidden"> · {(e.text ?? '').replace(/\s+/g, ' ').slice(0, 30)}…</span> <span className="text-[#2563EB] group-open:hidden">展开</span><span className="hidden text-[#2563EB] group-open:inline">收起</span></summary>
                              <Markdown text={e.text} />
                            </details>
                          ))}
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
            </>
          ) : (<>
          <div className="mb-2 flex gap-1.5">
            <button onClick={() => setImporting(true)} title="导入在手机等其他设备上加入 Chrome 阅读清单的网页"
              className="flex-1 rounded-xl border border-dashed border-gray-300 px-2 py-2 text-[12px] text-gray-500 hover:border-[#2563EB] hover:text-[#2563EB]">
              ＋ 阅读清单
            </button>
            <button onClick={() => pdfInput.current?.click()} disabled={!!pdfBusy} title="从电脑选择 PDF 或电子书（EPUB / MOBI / AZW3 / FB2 / CBZ）导入，也可以直接把文件拖到列表里"
              className="flex-1 rounded-xl border border-dashed border-gray-300 px-2 py-2 text-[12px] text-gray-500 hover:border-[#2563EB] hover:text-[#2563EB] disabled:opacity-60">
              ＋ PDF / 电子书
            </button>
            <input ref={pdfInput} type="file" accept={`application/pdf,.pdf,${BOOK_ACCEPT}`} multiple hidden
              onChange={(e) => { if (e.target.files?.length) void importPdfs(e.target.files); e.target.value = '' }} />
          </div>
          {pdfBusy && <p className="mb-2 truncate text-[11px] text-[#2563EB]">{pdfBusy}</p>}
          {(() => {
            const left = importJobs.filter((j) => j.state === 'waiting' || j.state === 'working').length
            const done = importJobs.filter((j) => j.state === 'done').length
            const failed = importJobs.filter((j) => j.state === 'failed').length
            if (!left && !failed) return null
            return (
              <div className="mb-2 flex items-center gap-2 rounded-lg bg-blue-50 px-2.5 py-1.5 text-[11px] text-[#2563EB]" data-rl-progress>
                <span className="min-w-0 flex-1 truncate">
                  {left ? `阅读清单后台导入中：${done}/${done + left + failed}` : `阅读清单导入完成：${done} 篇成功`}
                  {failed ? <span className="text-red-600">，{failed} 篇失败</span> : null}
                </span>
                <button className="flex-none underline" onClick={() => setImporting(true)}>查看</button>
                {!left && (
                  <button className="flex-none text-gray-400 hover:text-gray-700" title="清除导入记录" aria-label="清除导入记录"
                    onClick={() => void chrome.runtime.sendMessage({ type: 'RL_IMPORT_CLEAR' })}>✕</button>
                )}
              </div>
            )
          })()}
          {pages !== null && pages.length > 0 && (
            <FolderBar folders={folders} counts={folderCounts} total={live.length} archivedCount={archivedCount} fiveCount={fiveCount} docsCount={docsCount} selected={activeFolder}
              onSelect={pickFolder} />
          )}
          {pages === null ? (
            <div className="py-16 text-center text-[13px] text-gray-400">加载中…</div>
          ) : shown.length === 0 ? (
            <div className="py-16 text-center text-[13px] leading-relaxed text-gray-400">
              {q ? '没有匹配的结果' : activeFolder === ARCHIVE ? '没有归档的文章。' : activeFolder === FIVE ? '还没有五星的文章。给文章打五星，或把文章拖到「★ 五星」上。' : activeFolder === DOCS ? '还没有 PDF 和电子书。点上面的「＋ PDF / 电子书」，或把文件拖到列表里。' : activeFolder !== ALL ? '这个文件夹里还没有文章。可以把左边列表里的文章拖到上面的文件夹上。' : '还没有保存任何网页。在网页上点扩展图标 →「保存正文」，或按 Alt+Shift+S。'}
            </div>
          ) : (
            <ul className="space-y-1.5">
              {shown.map((p) => {
                const onlyElsewhere = !localIds.has(p.id)
                const active = current?.key === p.id
                return (
                  <li key={p.id} data-page={p.id} onClick={() => openReader(p.url, p.title, p.id)}
                    draggable onDragStart={(e) => { e.dataTransfer.setData(PAGE_DRAG_TYPE, p.id); e.dataTransfer.effectAllowed = 'move' }}
                    className={`group relative cursor-pointer overflow-hidden rounded-xl border bg-white px-3 py-2.5 ${active ? 'border-[#2563EB] shadow-sm' : 'border-gray-200 hover:border-gray-300'}`}>
                    {(progress[p.id] ?? 0) > 0.01 && (
                      <div className={`absolute bottom-0 left-0 h-[3px] ${(progress[p.id] ?? 0) >= READ_DONE ? 'bg-emerald-400' : 'bg-[#2563EB]/60'}`}
                        style={{ width: `${Math.min(100, Math.round(progress[p.id] * 100))}%` }} aria-hidden />
                    )}
                    <div className={`line-clamp-2 text-[13px] font-semibold leading-snug ${active ? 'text-[#2563EB]' : ''}`} title={p.title}>{p.title}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-gray-500">
                      {isDocEntry(p) && <span className="rounded bg-red-50 px-1 font-medium text-red-600">{fileBadge(p)}</span>}
                      {activeFolder === ALL && p.folder && <span className="max-w-[120px] truncate rounded bg-blue-50 px-1 text-[#2563EB]" title="所在文件夹">{p.folder}</span>}
                      {/* Rated: stars always shown; unrated: on hover / when open, to rate it from the list. */}
                      <span className={p.rating || active ? 'inline-flex text-gray-400' : 'hidden text-gray-400 group-hover:inline-flex'}>
                        <Stars value={p.rating} size={12} onChange={(v) => void setRating(p.id, v)} />
                      </span>
                      {p.siteName && <span className="max-w-[140px] truncate">{p.siteName}</span>}
                      <span>{sort === 'read' && readAt[p.id] ? `读于 ${formatDate(new Date(readAt[p.id]).toISOString())}` : formatDate(p.savedAt)}</span>
                      {p.size > 0 && <span>{formatSize(p.size)}</span>}
                      {(progress[p.id] ?? 0) >= READ_DONE ? <span className="text-emerald-600">已读完</span>
                        : (progress[p.id] ?? 0) > 0.01 ? <span className="text-[#2563EB]">读到 {Math.round(progress[p.id] * 100)}%</span> : null}
                      {p.driveFileId && <span className="rounded bg-emerald-50 px-1 text-emerald-700">已上传</span>}
                      {p.pending && <span className="rounded bg-amber-50 px-1 text-amber-700" title={drive.connected ? (p.uploadError ? `上传失败，会自动重试：${p.uploadError}` : '等待下次同步上传') : '还没连接 Google Drive，正文只存在这台电脑上；连接后自动上传'}>待上传</span>}
                      {onlyElsewhere && p.driveFileId && <span className="rounded bg-gray-100 px-1">仅其他设备</span>}
                      {!p.driveFileId && !p.pending && !isFileEntry(p) && <span className="rounded bg-gray-100 px-1" title="Drive 上没有这篇的文件，打开时会重新读取原网页">仅原网页</span>}
                    </div>
                    <div className={`mt-1.5 gap-1.5 ${active ? 'flex' : 'hidden group-hover:flex'}`} onClick={(e) => e.stopPropagation()}>
                      <select value={p.folder ?? UNFILED} onChange={(e) => void moveToFolder([p.id], e.target.value || undefined)}
                        title="移到文件夹" className="max-w-[120px] rounded-md border border-gray-200 bg-white px-1 py-0.5 text-[11px] text-gray-500">
                        <option value={UNFILED}>{p.folder ? '移出文件夹' : '移到文件夹…'}</option>
                        {folders.map((f) => <option key={f} value={f}>{f}</option>)}
                      </select>
                      {p.driveFileId && (
                        <a href={`https://drive.google.com/file/d/${p.driveFileId}/view`} target="_blank" rel="noreferrer" className={btn}>在 Drive 中打开</a>
                      )}
                      <button onClick={() => void setArchived([p.id], !p.archived)} className={btn}
                        title={p.archived ? '放回「全部」（保留原文件夹）' : '归档后不在「全部」和文件夹里显示，在「归档」里能找到'}>{p.archived ? '取消归档' : '归档'}</button>
                      {!isFileEntry(p) && /^https?:/i.test(p.url) && (
                        <button onClick={() => void refetchPage(p)} disabled={!!refetch[p.id]?.startsWith('正在')} className={btn}
                          title="重新打开原网页提取正文，覆盖保存的内容（文件夹、阅读位置、高亮保留）">{refetch[p.id]?.startsWith('正在') ? '抓取中…' : '重新抓取'}</button>
                      )}
                      {(p.kind === 'pdf' || (p.kind === 'ebook' && p.format !== 'cbz')) && (
                        <button onClick={() => void convertBook(p)} disabled={!!converting[p.id] && !converting[p.id].startsWith('失败')} className={btn}
                          title={p.kind === 'pdf' ? '把 PDF 的文字转成一篇网页文章（重排段落、识别标题，去掉页眉页脚和页码，开头有目录；图片、表格、公式不保留），读起来和保存的网页一样；原 PDF 保留' : '把这本书转成一篇网页文章（按章节顺序，图片内嵌，开头有目录），读起来和保存的网页一样；原书保留'}>{converting[p.id] && !converting[p.id].startsWith('失败') ? converting[p.id] : '转成网页'}</button>
                      )}
                      <button onClick={() => void remove(p)} className={delBtn}>删除</button>
                    </div>
                    {converting[p.id]?.startsWith('失败') && <p className="mt-1 text-[11px] text-red-600">转成网页{converting[p.id]}</p>}
                    {refetch[p.id]?.startsWith('失败') && <p className="mt-1 text-[11px] text-red-600">重新抓取{refetch[p.id]}</p>}
                  </li>
                )
              })}
            </ul>
          )}
          </>)}
        </div>

        <ReaderControls onOpenSettings={() => setSettingsOpen(true)} />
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

      {importing && (
        <ReadingListImport savedUrls={new Set((pages ?? []).filter((p) => p.url).map((p) => normalizeUrl(p.url)))} onClose={(message) => { setImporting(false); if (message) setNotice(message) }} />
      )}

      {/* Right: the reader itself */}
      <main className="relative min-w-0 flex-1 bg-white">
        {layout.leftHidden && (
          <button onClick={() => saveLayout({ leftHidden: false })} title="显示列表"
            className="absolute left-0 top-1/2 z-20 rounded-r-md border border-l-0 border-gray-200 bg-white px-1 py-3 text-[12px] leading-tight text-gray-600 shadow-sm hover:bg-gray-50"
            style={{ writingMode: 'vertical-rl' }}>列表 »</button>
        )}
        {current ? (
          <iframe ref={frame} key={current.src + '#' + reloadNonce} src={current.src} title="阅读" className="h-full w-full border-0" />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-gray-400">
            {pages === null ? '加载中…' : '在左侧选择一篇文章开始阅读'}
          </div>
        )}
      </main>
    </div>
  )
}
