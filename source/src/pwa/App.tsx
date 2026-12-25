import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { fileBadge, isDocEntry, isFileEntry } from '../shared/books'
import { BOOK_COLORS, BookView, type BookSelection, type BookViewHandle } from '../shared/BookView'
import type { SavedPageEntry } from '../shared/messages'
import { parsePageHtml } from '../background/pageHtml'
import { jumpToBookAnchor, sanitize } from '../shared/sanitize'
import { SIZE, THEMES, WIDTHS, type Prefs, type Theme, type Width } from '../shared/readerPrefs'
import { clearFolder, editInbox, syncReading, updatePage, configured, everSignedIn, fetchBlob, fetchInbox, fetchPages, fetchText, hasToken, NeedAuth, signIn, signOut, takeRedirect } from './google'
import { cachedArticleIds, getCachedArticle, getCachedPages, pruneArticles, putCachedArticle, setCachedPages, type CachedArticle } from './cache'
import { loadArrows, saveArrows, loadEink, saveEink, loadMargin, MARGIN, saveMargin, getPos, getReadAt, localReading, applyReading, loadPrefs, loadSort, READ_DONE, savePrefs, saveSort, setPos, SORTS, touchRead, type SortKey } from './prefs'
import { SwipeRow, Toast } from './Swipe'
import { AddLink, InboxSection, pendingAdd, takeAddParam } from './Inbox'
import type { InboxItem } from '../shared/inbox'
import { normalizeUrl } from '../shared/pages'
import { getKv, setKv } from './cache'
import { Annotator, MarksList, Sheet, type Target } from './Annotate'
import { editMarks, loadMarks, markUrl, marksFor, onMarks, syncMarks } from './marks'
import type { HighlightRecord } from '../shared/sync'
import { aiReady, DEFAULT_AI, loadAi, saveAi, type AiPrefs } from './ai'
import { MARKDOWN_CSS } from '../shared/markdownCss'
import { Stars } from '../shared/Stars'
import { canShareToAnki, shareToAnki } from '../shared/selection'
import { APP_VERSION, forceUpdate } from './version'
import { setTouchLog as setTouchLogOn, touchLogOn } from '../shared/touchLog'
import { DEEPSEEK_MODELS } from '../ai/deepseek'
import { OPENAI_MODELS } from '../ai/openai'

const ALL = '*'
const UNFILED = ''
const ARCHIVE = '\u0000archive'
const FIVE = '\u0000five' // 5-star pages, archived ones included
const DOCS = '\u0000docs' // local PDFs and e-books

/** Exchange reading progress with the other devices (reading.json). Best effort: never fails a sync. */
const pushReading = async () => { try { applyReading(await syncReading(localReading())) } catch { /* next time */ } }

const day = (iso: string) => new Date(iso).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })
const SHARE_POS = 'mr-share-pos'
/** Place (article scroll / book CFI) saved just before 「Anki」 opened the share sheet, if the tab was reloaded meanwhile. */
function takeShared(id: string): { y?: number; cfi?: string } | undefined {
  try {
    const v = JSON.parse(sessionStorage.getItem(SHARE_POS) ?? 'null') as { id: string; y?: number; cfi?: string } | null
    sessionStorage.removeItem(SHARE_POS)
    return v?.id === id ? v : undefined
  } catch { return undefined }
}
const takeSharePos = (id: string) => { const y = takeShared(id)?.y; return typeof y === 'number' ? y : undefined }
const articleId = () => new URLSearchParams(location.hash.slice(1)).get('a') ?? undefined

export function App() {
  const [signError] = useState(() => { takeAddParam(); return takeRedirect() })
  const [inbox, setInboxState] = useState<InboxItem[]>([])
  const setInbox = useCallback((items: InboxItem[]) => { setInboxState(items); void setKv('inbox', items) }, [])
  const [adding, setAdding] = useState<{ url: string; title: string } | undefined | null>(() => pendingAdd() ?? null)
  const [pages, setPages] = useState<SavedPageEntry[]>()
  const [syncedAt, setSyncedAt] = useState<string>()
  const [status, setStatus] = useState<string>()
  const [syncing, setSyncing] = useState(false)
  const [needLogin, setNeedLogin] = useState(false)
  const [offline, setOffline] = useState<Set<string>>(new Set())
  const [open, setOpen] = useState<string | undefined>(articleId)
  const [prefs, setPrefsState] = useState<Prefs>(loadPrefs)
  const [showSettings, setShowSettings] = useState(false)
  const setPrefs = (p: Prefs) => { setPrefsState(p); savePrefs(p) }
  // 水墨屏模式 is per device (an e-ink reader and a phone can share one account).
  const [eink, setEinkState] = useState(loadEink)
  const setEink = (on: boolean) => { setEinkState(on); saveEink(on) }
  useEffect(() => { document.documentElement.toggleAttribute('data-eink', eink) }, [eink])

  // Back button / swipe: the open article lives in the URL hash (#a=<id>).
  useEffect(() => {
    const onPop = () => setOpen(articleId())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  const openArticle = (id: string) => { history.pushState({ mr: 'article' }, '', `#a=${encodeURIComponent(id)}`); setOpen(id) }
  // Opened from the list: go back (keeps the history tidy). Opened directly from a link: just show the list.
  const closeArticle = () => {
    if (history.state?.mr === 'article') history.back()
    else { history.replaceState(null, '', location.pathname); setOpen(undefined) }
  }
  // Archive / delete (list swipes, reader dock): shown at once, written to Drive's pages.json, undoable.
  const [toast, setToast] = useState<{ text: string; undo?: () => void }>()
  const toastTimer = useRef<ReturnType<typeof setTimeout>>()
  const showToast = (text: string, undo?: () => void) => {
    clearTimeout(toastTimer.current)
    setToast({ text, undo })
    toastTimer.current = setTimeout(() => setToast(undefined), undo ? 5000 : 3000)
  }
  const writePage = async (id: string, patch: { archived?: boolean; deleted?: boolean; rating?: number }, optimistic: (ps: SavedPageEntry[]) => SavedPageEntry[]) => {
    let before: SavedPageEntry[] | undefined
    setPages((ps) => { before = ps; return ps && optimistic(ps) })
    try {
      const list = await updatePage(id, patch)
      setPages(list)
      await setCachedPages(list)
      return true
    } catch (e) {
      setPages(before)
      showToast(e instanceof NeedAuth ? '登录已过期：点「刷新」重新登录后再试。' : !navigator.onLine ? '没有网络，没能改动。' : `没能改动：${e instanceof Error ? e.message : String(e)}`)
      return false
    }
  }
  const changePage = async (p: SavedPageEntry, action: 'archive' | 'unarchive' | 'delete') => {
    const del = action === 'delete'
    const archived = action === 'archive'
    const done = writePage(p.id, del ? { deleted: true } : { archived },
      (ps) => del ? ps.filter((x) => x.id !== p.id) : ps.map((x) => x.id === p.id ? { ...x, archived } : x))
    showToast(del ? '已删除' : archived ? '已归档' : '已放回列表', async () => {
      setToast(undefined)
      if (!(await done)) return
      await writePage(p.id, del ? { deleted: false } : { archived: !archived },
        (ps) => del ? [...ps, p].sort((a, b) => (b.savedAt ?? '').localeCompare(a.savedAt ?? '')) : ps.map((x) => x.id === p.id ? { ...x, archived: !archived } : x))
    })
  }
  /** Stars (synced through pages.json like archiving). */
  const ratePage = (p: SavedPageEntry, rating: number | undefined) =>
    void writePage(p.id, { rating }, (ps) => ps.map((x) => x.id === p.id ? { ...x, rating } : x))
  /** 重新抓取 from the phone: the computer does it (via inbox.json), then the new copy comes down on the next open. */
  const requestRefetch = async (p: SavedPageEntry) => {
    if (!confirm('请电脑重新打开原网页抓取正文，覆盖现在保存的内容？（高亮、阅读位置、文件夹保留）')) return
    try {
      const now = Date.now()
      setInbox(await editInbox((cur) => {
        const same = cur.find((it) => it.refetch === p.id && !it.removed && it.state !== 'done')
        if (same) return [{ ...same, state: 'waiting', error: undefined, updatedAt: now }]
        return [{ id: crypto.randomUUID(), url: p.url, title: p.title, refetch: p.id, addedAt: new Date().toISOString(), state: 'waiting', updatedAt: now }]
      }))
      showToast('已请电脑重新抓取，完成后回到列表刷新')
    } catch (e) {
      showToast(e instanceof NeedAuth ? '登录已过期：回到列表点「刷新」后再试。' : !navigator.onLine ? '没有网络。' : `没能提交：${e instanceof Error ? e.message : String(e)}`)
    }
  }
  const toastView = toast && <Toast text={toast.text} undo={!!toast.undo} onUndo={toast.undo} />

  const onCached = useCallback((id: string) => setOffline((s) => new Set(s).add(id)), [])

  const sync = useCallback(async () => {
    if (!configured()) return
    if (!hasToken()) {
      if (everSignedIn()) signIn(true) // renew quietly (a quick trip to Google and back)
      else setNeedLogin(true)
      return
    }
    setSyncing(true)
    setStatus(undefined)
    try {
      const list = await fetchPages()
      await setCachedPages(list)
      await pruneArticles(new Set(list.map((p) => p.id)))
      await pushReading() // before showing the list: 「最近阅读」 includes what was read on the computer
      setPages(list)
      await syncMarks()
      setInbox(await fetchInbox())
      setSyncedAt(new Date().toISOString())
      setOffline(await cachedArticleIds())
    } catch (e) {
      if (e instanceof NeedAuth) { if (everSignedIn()) signIn(true); else setNeedLogin(true) }
      else setStatus(navigator.onLine ? (e instanceof Error ? e.message : String(e)) : '没有网络，显示的是上次同步的列表。')
    } finally {
      setSyncing(false)
    }
  }, [])

  useEffect(() => {
    void (async () => {
      void getKv<InboxItem[]>('inbox').then((v) => v && setInboxState(v), () => {})
      const cached = await getCachedPages().catch(() => undefined)
      if (cached) { setPages(cached.pages); setSyncedAt(cached.at); setOffline(await cachedArticleIds()) }
      if (!configured()) return
      if (hasToken()) void sync()
      else if (!everSignedIn()) setNeedLogin(true)
      else if (!cached) signIn(true)
    })()
  }, [sync])

  if (!configured()) return <Setup />

  const settings = showSettings && <AiSettings onClose={() => setShowSettings(false)} />
  if (open) {
    const page = pages?.find((p) => p.id === open)
    return <>
      <Reader key={open} id={open} page={page} prefs={prefs} setPrefs={setPrefs} eink={eink} setEink={setEink} onBack={closeArticle}
        onCached={onCached} onSettings={() => setShowSettings(true)} listReady={!!pages && !syncing}
        onArchive={page && (() => { const unarchive = !!page.archived; void changePage(page, unarchive ? 'unarchive' : 'archive'); if (!unarchive) closeArticle() })}
        onDelete={page && (() => { void changePage(page, 'delete'); closeArticle() })}
        onRate={page && ((v) => ratePage(page, v))}
        onRefetch={page && page.kind !== 'pdf' && /^https?:/i.test(page.url) ? () => void requestRefetch(page) : undefined} />
      {settings}
      {toastView}
    </>
  }

  if (needLogin && !pages) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 p-8 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#2563EB] text-3xl font-bold text-white">I</div>
        <h1 className="text-xl font-semibold">MarkRead 手机版</h1>
        <p className="text-sm text-gray-500">登录电脑插件连接的同一个 Google 账户，就能在这里阅读稍后阅读里的文章。</p>
        {signError && <p className="text-sm text-red-600">{signError}</p>}
        <button onClick={() => signIn(false)} className="w-full rounded-xl bg-[#2563EB] px-4 py-3 font-medium text-white">用 Google 登录</button>
        <p className="text-xs text-gray-400">只请求访问 MarkRead 自己创建的文件，看不到你 Drive 里的其他内容。</p>
      </div>
    )
  }

  const savedUrls = new Set((pages ?? []).map((p) => normalizeUrl(p.url)))
  const addSheet = adding !== null && !needLogin && <AddLink initial={adding} existing={(u) => savedUrls.has(normalizeUrl(u))}
    onClose={() => setAdding(null)} onAdded={(items) => { setInbox(items); setAdding(null) }} />
  return <>{settings}{addSheet}<List onSettings={() => setShowSettings(true)} onAdd={() => setAdding(undefined)}
    inbox={<InboxSection items={inbox} onChange={setInbox} />} pages={pages ?? []} loading={!pages} syncing={syncing} syncedAt={syncedAt} status={status ?? signError}
    needLogin={needLogin} offline={offline} onSync={() => void sync()} onOpen={openArticle}
    onSignOut={() => { signOut(); setNeedLogin(true); setPages(undefined) }}
    onArchive={(p) => void changePage(p, p.archived ? 'unarchive' : 'archive')} onDelete={(p) => void changePage(p, 'delete')}
    onDeleteFolder={async (name) => {
      let before: SavedPageEntry[] | undefined
      setPages((ps) => { before = ps; return ps?.map((p) => p.folder === name ? { ...p, folder: undefined } : p) })
      try {
        const list = await clearFolder(name)
        setPages(list); await setCachedPages(list)
        showToast(`已删除文件夹「${name}」，里面的文章移到了「未分类」`)
        return true
      } catch (e) {
        setPages(before)
        showToast(e instanceof NeedAuth ? '登录已过期：点「刷新」重新登录后再试。' : !navigator.onLine ? '没有网络，没能删除文件夹。' : `没能删除文件夹：${e instanceof Error ? e.message : String(e)}`)
        return false
      }
    }} />{toastView}</>
}

/** 划词解释 needs a model: provider, key and model live only on this phone. */
function AiSettings({ onClose }: { onClose: () => void }) {
  const [p, setP] = useState<AiPrefs>(loadAi)
  const models = p.provider === 'deepseek' ? DEEPSEEK_MODELS : p.provider === 'openai' ? OPENAI_MODELS : []
  const field = 'w-full rounded-xl bg-gray-100 px-3 py-2 text-[16px] outline-none'
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-white text-gray-900">
      <div className="mx-auto max-w-md px-4 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-[calc(env(safe-area-inset-top)+12px)]">
        <div className="mb-4 flex items-center">
          <h1 className="flex-1 text-lg font-semibold">划词解释设置 <span className="text-xs font-normal text-gray-400">MarkRead {APP_VERSION}</span></h1>
          <button onClick={onClose} className="px-2 py-1 text-[15px] text-gray-500">取消</button>
        </div>
        <label className="mb-1 block text-sm text-gray-500">模型服务</label>
        <div className="mb-4 flex gap-2">
          {(['deepseek', 'openai', 'ollama'] as const).map((id) => (
            <button key={id} onClick={() => setP({ ...p, provider: id, model: '' })}
              className={`flex-1 rounded-xl border px-3 py-2 text-sm ${p.provider === id ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]' : 'border-gray-200'}`}>
              {id === 'deepseek' ? 'DeepSeek' : id === 'openai' ? 'OpenAI' : 'Ollama'}
            </button>
          ))}
        </div>
        {p.provider !== 'ollama' && <>
          <label className="mb-1 block text-sm text-gray-500">API Key</label>
          <input className={field + ' mb-4'} type="password" autoComplete="off" value={p.apiKey} onChange={(e) => setP({ ...p, apiKey: e.target.value })} placeholder="sk-…" />
        </>}
        <label className="mb-1 block text-sm text-gray-500">模型</label>
        <input className={field + ' mb-1'} list="mr-models" value={p.model} onChange={(e) => setP({ ...p, model: e.target.value })} placeholder={models[0] ?? 'llama3'} />
        <datalist id="mr-models">{models.map((m) => <option key={m} value={m} />)}</datalist>
        <p className="mb-4 text-xs text-gray-400">留空用默认：{models[0] ?? '见 Ollama'}</p>
        <label className="mb-1 block text-sm text-gray-500">Base URL（可选）</label>
        <input className={field + ' mb-1'} value={p.baseUrl} onChange={(e) => setP({ ...p, baseUrl: e.target.value })} placeholder={p.provider === 'ollama' ? 'http://电脑IP:11434' : '留空用官方地址'} />
        {p.provider === 'ollama' && <p className="mb-4 text-xs text-gray-400">手机上的网页只能访问 https 地址；Ollama 需要放在 https 反向代理后面，并允许跨域（OLLAMA_ORIGINS）。</p>}
        <p className="mb-6 mt-3 text-xs text-gray-400">这些设置只存在这台手机上，不会同步，也不会上传到 Drive。Key 只会发给你选的模型服务商。</p>
        <button onClick={() => { saveAi(p); onClose() }} className="w-full rounded-xl bg-[#2563EB] px-4 py-3 font-medium text-white">保存</button>
        {p !== DEFAULT_AI && p.apiKey && <button onClick={() => { const d = { ...DEFAULT_AI }; setP(d); saveAi(d) }} className="mt-3 w-full py-2 text-sm text-red-600">清除 Key</button>}
      </div>
    </div>
  )
}

function Setup() {
  return (
    <div className="mx-auto max-w-md p-8 text-sm leading-relaxed text-gray-700">
      <h1 className="mb-2 text-lg font-semibold">还差一步：配置 Google 登录</h1>
      <p>在 <code>source/src/pwa/config.ts</code> 里填入 Web 应用类型的 Google OAuth Client ID，然后重新构建。步骤见 README 的「手机版（PWA）」。</p>
    </div>
  )
}

// ---- list ---------------------------------------------------------------------------------------

interface ListProps {
  onArchive: (p: SavedPageEntry) => void; onDelete: (p: SavedPageEntry) => void
  onDeleteFolder: (name: string) => Promise<boolean>
  onSettings: () => void; onAdd: () => void; inbox: React.ReactNode; pages: SavedPageEntry[]; loading: boolean; syncing: boolean; syncedAt?: string; status?: string; needLogin: boolean
  offline: Set<string>; onSync: () => void; onOpen: (id: string) => void; onSignOut: () => void
}

function List({ onArchive, onDelete, onDeleteFolder, onSettings, onAdd, inbox, pages, loading, syncing, syncedAt, status, needLogin, offline, onSync, onOpen, onSignOut }: ListProps) {
  const [q, setQ] = useState('')
  const [folder, setFolder] = useState(() => localStorage.getItem('mr-folder') ?? ALL)
  const pick = (f: string) => { setFolder(f); localStorage.setItem('mr-folder', f) }
  const folders = useMemo(() => [...new Set(pages.filter((p) => !p.archived && p.folder).map((p) => p.folder!))].sort((a, b) => a.localeCompare(b, 'zh')), [pages])
  const archivedCount = pages.filter((p) => p.archived).length
  const fiveCount = pages.filter((p) => p.rating === 5).length
  const docsCount = pages.filter((p) => !p.archived && isDocEntry(p)).length
  const hasUnfiled = folders.length > 0 && pages.some((p) => !p.archived && !p.folder)
  const [sort, setSort] = useState<SortKey>(loadSort)
  const shown = pages.filter((p) => {
    if (folder === FIVE ? p.rating !== 5 : folder === ARCHIVE ? !p.archived : p.archived) return false
    if (folder === DOCS && !isDocEntry(p)) return false
    if (folder !== ALL && folder !== ARCHIVE && folder !== FIVE && folder !== DOCS && (p.folder ?? UNFILED) !== folder) return false
    const k = q.trim().toLowerCase()
    return !k || p.title.toLowerCase().includes(k) || p.siteName?.toLowerCase().includes(k) || p.url.toLowerCase().includes(k)
  })
  if (sort === 'title') shown.sort((a, b) => (a.title || a.url).localeCompare(b.title || b.url, 'zh'))
  // 最近阅读: opened ones first (newest first), never-opened ones after them by date added.
  else if (sort === 'rating') shown.sort((a, b) => ((b.rating ?? 0) - (a.rating ?? 0)) || (b.savedAt ?? '').localeCompare(a.savedAt ?? ''))
  else if (sort === 'read') shown.sort((a, b) => (getReadAt(b.id) - getReadAt(a.id)) || (b.savedAt ?? '').localeCompare(a.savedAt ?? ''))
  const chip = (f: string, label: string) => (
    <button key={f} onClick={() => pick(f)}
      className={`shrink-0 rounded-full border px-3 py-1 text-[13px] ${folder === f ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]' : 'border-gray-200 text-gray-600'}`}>{label}</button>
  )

  return (
    <div className="mx-auto min-h-screen max-w-2xl bg-white pb-[env(safe-area-inset-bottom)]">
      <header className="sticky top-0 z-10 border-b border-gray-100 bg-white/95 px-4 pb-2 pt-[calc(env(safe-area-inset-top)+10px)] backdrop-blur">
        <div className="mb-2 flex items-center gap-2">
          <h1 className="flex-1 text-lg font-semibold">稍后阅读 <span onClick={(e) => { const now = Date.now(); const el = e.currentTarget; if (now - Number(el.dataset.t || 0) < 400) { el.textContent = '正在更新…'; void forceUpdate() } el.dataset.t = String(now) }} title="双击：强制更新到最新版" className="select-none align-middle text-xs font-normal text-gray-400">v{APP_VERSION}</span></h1>
          <button onClick={onAdd} className="rounded-lg px-2 py-1 text-sm text-[#2563EB]">＋ 链接</button>
          <button onClick={onSync} disabled={syncing} className="rounded-lg px-2 py-1 text-sm text-[#2563EB] disabled:opacity-50">{syncing ? '同步中…' : '刷新'}</button>
          <FullscreenButton className="rounded-lg px-1.5 py-1 text-gray-500" />
          <button onClick={onSettings} className="rounded-lg px-2 py-1 text-sm text-gray-500" aria-label="设置">⚙</button>
          <button onClick={() => { if (confirm('退出 Google 登录？这台设备上缓存的文章会保留。')) onSignOut() }} className="rounded-lg px-2 py-1 text-sm text-gray-400">退出</button>
        </div>
        <div className="mb-2 flex gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜索标题、网站" type="search"
            className="min-w-0 flex-1 rounded-xl bg-gray-100 px-3 py-2 text-[16px] outline-none" />
          <select value={sort} onChange={(e) => { const v = e.target.value as SortKey; setSort(v); saveSort(v) }} aria-label="排序"
            className="shrink-0 rounded-xl bg-gray-100 px-2 py-2 text-[14px] text-gray-600 outline-none">
            {(Object.keys(SORTS) as SortKey[]).map((k) => <option key={k} value={k}>{SORTS[k]}</option>)}
          </select>
        </div>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {chip(ALL, '全部')}
          {hasUnfiled && chip(UNFILED, '未分类')}
          {folders.map((f) => chip(f, f))}
          {docsCount > 0 && chip(DOCS, `📚 PDF / 电子书 ${docsCount}`)}
          {fiveCount > 0 && chip(FIVE, `★ 五星 ${fiveCount}`)}
          {archivedCount > 0 && chip(ARCHIVE, `🗄 归档 ${archivedCount}`)}
        </div>
        {folders.includes(folder) && (
          <div className="mt-1 flex justify-end">
            <button className="px-1 text-[12px] text-gray-400 active:text-red-600" onClick={() => {
              const n = pages.filter((p) => p.folder === folder).length
              if (!confirm(`删除文件夹「${folder}」？${n ? `里面的 ${n} 篇会移到「未分类」，不会被删除。` : ''}`)) return
              void onDeleteFolder(folder).then((ok) => { if (ok) pick(ALL) })
            }}>删除文件夹「{folder}」</button>
          </div>
        )}
      </header>

      {needLogin && <button onClick={() => signIn(false)} className="m-4 block w-[calc(100%-2rem)] rounded-xl bg-[#2563EB] px-4 py-3 text-white">用 Google 登录，同步最新列表</button>}
      {status && <p className="mx-4 mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{status}</p>}
      {inbox}
      {loading && <p className="p-8 text-center text-sm text-gray-400">正在载入…</p>}
      {!loading && shown.length === 0 && <p className="p-8 text-center text-sm text-gray-400">{q ? '没有匹配的文章' : '这里还没有文章'}</p>}

      <ul>
        {shown.map((p) => {
          const pos = getPos(p.id)
          const done = pos != null && pos >= READ_DONE
          return (
            <li key={p.id}>
              <SwipeRow right={{ label: p.archived ? '放回列表' : '归档', color: '#16a34a', run: () => onArchive(p) }}
                left={{ label: '删除', color: '#dc2626', run: () => onDelete(p) }}>
              <button onClick={() => onOpen(p.id)} className="block w-full border-b border-gray-100 px-4 py-3 text-left active:bg-gray-50">
                <div className={`text-[15px] font-medium leading-snug ${done ? 'text-gray-400' : 'text-gray-900'}`}>
                  {isDocEntry(p) && <span className="mr-1 rounded bg-red-50 px-1 text-[11px] text-red-600">{fileBadge(p)}</span>}
                  {p.title || p.url}
                </div>
                <div className="mt-1 flex items-center gap-2 text-xs text-gray-400">
                  {!!p.rating && <span className="shrink-0 text-[#F59E0B]" aria-label={`${p.rating} 星`}>{'★'.repeat(p.rating)}</span>}
                  <span className="truncate">{p.siteName}</span>
                  <span className="shrink-0">{sort === 'read' && getReadAt(p.id) ? `读于 ${day(new Date(getReadAt(p.id)).toISOString())}` : day(p.savedAt)}</span>
                  {p.folder && folder === ALL && <span className="shrink-0">· {p.folder}</span>}
                  {done ? <span className="shrink-0 text-emerald-600">已读完</span>
                    : pos != null ? <span className="shrink-0 text-[#2563EB]">读到 {Math.round(pos * 100)}%</span> : null}
                  {offline.has(p.id) && <span className="shrink-0" title="已缓存，可离线阅读">⤓</span>}
                </div>
              </button>
              </SwipeRow>
            </li>
          )
        })}
      </ul>
      {syncedAt && <p className="p-4 text-center text-xs text-gray-300">上次同步 {new Date(syncedAt).toLocaleString('zh-CN')}</p>}
    </div>
  )
}

// ---- reader -------------------------------------------------------------------------------------

interface ReaderProps { id: string; page?: SavedPageEntry; prefs: Prefs; setPrefs: (p: Prefs) => void; eink: boolean; setEink: (on: boolean) => void; onBack: () => void; onCached: (id: string) => void; onSettings: () => void; listReady: boolean
  onArchive?: () => void; onDelete?: () => void; onRefetch?: () => void; onRate?: (v: number | undefined) => void }

function Reader({ id, page, prefs, setPrefs, eink, setEink, onBack, onCached, onSettings, listReady, onArchive, onDelete, onRefetch, onRate }: ReaderProps) {
  const [article, setArticle] = useState<CachedArticle>()
  const [error, setError] = useState<string>()
  const [showPrefs, setShowPrefs] = useState(false)
  const [margin, setMarginState] = useState(loadMargin)
  // The Aa panel closes on a tap anywhere else; that tap only closes it (no link / highlight opens underneath).
  const prefsPanel = useRef<HTMLDivElement>(null)
  const prefsButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!showPrefs) return
    const onClick = (e: MouseEvent) => {
      const t = e.target as Node
      if (prefsPanel.current?.contains(t) || prefsButton.current?.contains(t)) return
      e.preventDefault()
      e.stopPropagation()
      setShowPrefs(false)
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [showPrefs])
  const setMargin = (v: number) => { const m = Math.min(MARGIN.max, Math.max(MARGIN.min, v)); setMarginState(m); saveMargin(m) }
  const [toast, setToast] = useState<string>()
  const html = useMemo(() => article ? sanitize(article.content) : '', [article])
  // A converted e-book's 目录 / in-book links (#mrb-…): scroll there (the URL hash holds the app's own state).
  useEffect(() => {
    const f = (e: MouseEvent) => { jumpToBookAnchor(e, document.querySelector('.reader > header')?.getBoundingClientRect().bottom ?? 0) }
    document.addEventListener('click', f, true)
    return () => document.removeEventListener('click', f, true)
  }, [])
  const restored = useRef(false)
  useEffect(() => { touchRead(id); return () => { if (navigator.onLine && hasToken()) void pushReading() } }, [id])
  const content = useRef<HTMLDivElement>(null)
  const [showMarks, setShowMarks] = useState(false)
  const url = markUrl(page?.url || article?.url || '')
  const [markCount, setMarkCount] = useState(0)
  useEffect(() => {
    if (!url) return
    const count = () => setMarkCount(Object.keys(marksFor(url)).length)
    void loadMarks().then(count)
    return onMarks(count)
  }, [url])

  useEffect(() => {
    let alive = true
    setError(undefined)
    void (async () => {
      try {
        const cached = await getCachedArticle(id)
        // Show the offline copy at once; if the record changed since (re-fetched on the computer), quietly swap in Drive's copy.
        const stale = !!cached && !!page?.driveFileId && !isFileEntry(page) && cached.ver !== page.updatedAt && navigator.onLine
        if (cached) {
          if (alive) setArticle(cached)
          if (!stale) return
          try {
            const fresh = parsePageHtml(await fetchText(page!.driveFileId!))
            if (!fresh) return
            const a: CachedArticle = { ...fresh, id, ver: page!.updatedAt }
            await putCachedArticle(a)
            if (alive && fresh.content !== cached.content) setArticle(a)
          } catch { /* keep the offline copy */ }
          return
        }
        // Opened from a link before the list has loaded: wait for it (this effect runs again then).
        if (!page?.driveFileId && !listReady) return
        if (!page?.driveFileId) throw new Error('列表里找不到这篇文章，回到列表刷新一下。')
        if (isFileEntry(page)) return
        const parsed = parsePageHtml(await fetchText(page.driveFileId))
        if (!parsed) throw new Error('无法解析 Drive 上的文件。')
        const a: CachedArticle = { ...parsed, id, ver: page.updatedAt }
        await putCachedArticle(a)
        onCached(id)
        if (alive) setArticle(a)
      } catch (e) {
        if (!alive) return
        setError(e instanceof NeedAuth ? '登录已过期：回到列表点「刷新」重新登录后再打开。'
          : !navigator.onLine ? '没有网络，这篇文章还没有缓存到这台设备。' : e instanceof Error ? e.message : String(e))
      }
    })()
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, page?.driveFileId, page?.kind, listReady, page?.updatedAt])

  // Reading position: restore once the article is on screen, then remember it while scrolling.
  useEffect(() => {
    if (!article || restored.current) return
    restored.current = true
    const ratio = getPos(id)
    const shared = takeSharePos(id) // the tab was reloaded while 「Anki」 had the share sheet open: back to the exact spot
    if (shared != null) requestAnimationFrame(() => scrollTo(0, shared))
    else if (ratio && ratio > 0.02 && ratio < READ_DONE) {
      requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - innerHeight
        scrollTo(0, ratio * max)
        setToast('已回到上次读到的位置')
        setTimeout(() => setToast(undefined), 2500)
      })
    }
    let t: ReturnType<typeof setTimeout> | undefined
    const onScroll = () => {
      clearTimeout(t)
      t = setTimeout(() => {
        const max = document.documentElement.scrollHeight - innerHeight
        if (max > 0) setPos(id, Math.min(1, scrollY / max))
      }, 300)
    }
    addEventListener('scroll', onScroll, { passive: true })
    return () => { removeEventListener('scroll', onScroll); clearTimeout(t) }
  }, [article, id])

  // 「Anki」 opens the system share sheet: Chrome leaves fullscreen (and may reset the scroll, or even reload the tab).
  // Remember the exact spot and put it back on return, until the reader touches the page again.
  useEffect(() => {
    if (!article) return
    let y: number | undefined, until = 0
    const back = () => { if (y != null && Date.now() < until && Math.abs(scrollY - y) > 2) scrollTo(0, y) }
    const start = () => { y = scrollY; until = Infinity; sessionStorage.setItem(SHARE_POS, JSON.stringify({ id, y })) }
    const settle = () => { if (y == null) return; until = Date.now() + 5000; back(); for (const ms of [100, 300, 700, 1500]) setTimeout(back, ms) }
    const end = () => { sessionStorage.removeItem(SHARE_POS); settle() }
    const vis = () => { if (document.visibilityState === 'visible') settle() }
    const input = () => { if (until !== Infinity) { y = undefined; until = 0 } }
    addEventListener('mr-share-start', start); addEventListener('mr-share-end', end)
    document.addEventListener('visibilitychange', vis); document.addEventListener('fullscreenchange', back); addEventListener('resize', back)
    addEventListener('touchstart', input, true); addEventListener('keydown', input, true); addEventListener('wheel', input, true)
    return () => {
      removeEventListener('mr-share-start', start); removeEventListener('mr-share-end', end)
      document.removeEventListener('visibilitychange', vis); document.removeEventListener('fullscreenchange', back); removeEventListener('resize', back)
      removeEventListener('touchstart', input, true); removeEventListener('keydown', input, true); removeEventListener('wheel', input, true)
    }
  }, [article, id])

  // Pinch to change the text size (like A− / A+). The page itself never zooms: the gesture is ours.
  const prefsRef = useRef(prefs)
  prefsRef.current = prefs
  const [pinchSize, setPinchSize] = useState<number>()
  useEffect(() => {
    let base = 0
    let last = 0
    let ratio = 0 // where in the text the gesture started: kept while the text reflows
    const apply = (scale: number) => {
      // Damped so a normal pinch moves a few sizes, not straight to the end of the range.
      const size = Math.min(SIZE.max, Math.max(SIZE.min, Math.round(base * Math.pow(scale, 0.6))))
      if (size === last) return
      last = size
      setPrefs({ ...prefsRef.current, size })
      setPinchSize(size)
      requestAnimationFrame(() => { const m = document.documentElement.scrollHeight - innerHeight; if (m > 0) scrollTo(0, ratio * m) })
    }
    const start = () => {
      base = prefsRef.current.size
      last = base
      const max = document.documentElement.scrollHeight - innerHeight
      ratio = max > 0 ? Math.min(1, scrollY / max) : 0
      setPinchSize(base)
    }
    const end = () => { setTimeout(() => setPinchSize(undefined), 600) }
    // Safari (iPhone / iPad): gesture events carry the pinch scale; cancelling them stops page zoom.
    if ('ongesturestart' in window) {
      const gs = (e: Event) => { e.preventDefault(); start() }
      const gc = (e: Event) => { e.preventDefault(); apply((e as unknown as { scale: number }).scale) }
      const ge = (e: Event) => { e.preventDefault(); end() }
      document.addEventListener('gesturestart', gs)
      document.addEventListener('gesturechange', gc)
      document.addEventListener('gestureend', ge)
      return () => { document.removeEventListener('gesturestart', gs); document.removeEventListener('gesturechange', gc); document.removeEventListener('gestureend', ge) }
    }
    // Other browsers: two-finger touch distance.
    let d0 = 0
    const dist = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)
    const ts = (e: TouchEvent) => { if (e.touches.length === 2) { d0 = dist(e.touches); start() } }
    const tm = (e: TouchEvent) => { if (e.touches.length === 2 && d0) { e.preventDefault(); apply(dist(e.touches) / d0) } }
    const te = (e: TouchEvent) => { if (d0 && e.touches.length < 2) { d0 = 0; end() } }
    document.addEventListener('touchstart', ts, { passive: true })
    document.addEventListener('touchmove', tm, { passive: false })
    document.addEventListener('touchend', te)
    document.addEventListener('touchcancel', te)
    return () => {
      document.removeEventListener('touchstart', ts); document.removeEventListener('touchmove', tm)
      document.removeEventListener('touchend', te); document.removeEventListener('touchcancel', te)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 水墨屏模式: no drag-scrolling (it smears on e-ink); the text moves a whole screen at a time.
  // Tap the right two thirds / swipe left or up / PageDown, →, ↓, space, volume-down: next page; the left third / the opposite: previous.
  const [pageInfo, setPageInfo] = useState<string>()
  const turnRef = useRef<(dir: 1 | -1) => void>()
  const bookTurn = useRef<(dir: 1 | -1) => void>()
  const [arrows, setArrowsState] = useState(loadArrows)
  const setArrows = (on: boolean) => { setArrowsState(on); saveArrows(on) }
  const [touchLog, setTouchLogState] = useState(touchLogOn)
  const [pageMask, setPageMask] = useState<number>()
  useEffect(() => {
    if (!eink || !article) { setPageInfo(undefined); setPageMask(undefined); return }
    const root = document.documentElement
    root.style.overflow = 'hidden'
    // No browser gestures at all (scroll, pull-to-refresh, its own long-press selection): they can cancel the touch
    // mid-way, which ends a drag-selection after the first word. Pages turn by our taps / swipes / keys.
    // (Only the text area: the explanation sheet and lists must still scroll.)
    const textArea = document.querySelector<HTMLElement>('.reader > main')
    if (textArea) textArea.style.touchAction = 'none'
    const view = () => ({
      top: document.querySelector('.reader > header')?.getBoundingClientRect().bottom ?? 0,
      bottom: document.querySelector('.reader .dock')?.getBoundingClientRect().top ?? innerHeight,
    })
    /** Top of the text line (or picture) the horizontal line y cuts through, if any. */
    const cutAt = (y: number): number | undefined => {
      const art = document.querySelector<HTMLElement>('.reader-article')
      if (!art) return
      const box = art.getBoundingClientRect()
      // Caret lookup finds nothing in text that can't be selected (the touch reader turns selection off).
      const prev = art.style.userSelect
      art.style.userSelect = art.style.webkitUserSelect = 'text'
      let best: number | undefined
      try {
        for (const x of [box.left + 6, box.left + box.width * 0.33, box.left + box.width * 0.66, box.right - 6]) {
          const el = document.elementFromPoint(x, y)
          if (!el || !art.contains(el)) continue
          const media = el.closest('img, video, svg, figure, iframe')
          if (media) { const r = media.getBoundingClientRect(); if (r.top < y && r.bottom > y) best = Math.min(best ?? r.top, r.top); continue }
          const doc = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null }
          const pos = doc.caretPositionFromPoint?.(x, y)
          const cr = pos ? undefined : document.caretRangeFromPoint?.(x, y)
          const node = pos?.offsetNode ?? cr?.startContainer
          const off = pos?.offset ?? cr?.startOffset ?? 0
          if (!node || node.nodeType !== Node.TEXT_NODE || !node.textContent) continue
          const r = document.createRange()
          const i = Math.min(off, node.textContent.length - 1)
          r.setStart(node, i); r.setEnd(node, i + 1)
          const g = r.getClientRects()[0]
          if (!g) continue
          const lh = parseFloat(getComputedStyle(node.parentElement!).lineHeight) || g.height * 1.6
          const pad = Math.max(0, (lh - g.height) / 2)
          if (g.top - pad < y && g.bottom + pad > y) best = Math.min(best ?? g.top - pad, g.top - pad)
        }
      } finally {
        art.style.userSelect = art.style.webkitUserSelect = prev
      }
      return best
    }
    // Pages end on a whole line: the line cut by the bottom edge starts the next page, and is covered here.
    const info = () => {
      const { top, bottom } = view()
      const h = bottom - top
      const max = root.scrollHeight - innerHeight
      setPageInfo(max > 0 ? `${Math.min(Math.ceil(max / h), Math.round(scrollY / h)) + 1} / ${Math.ceil(max / h) + 1}` : undefined)
      const cut = scrollY < max - 1 ? cutAt(bottom - 1) : undefined
      setPageMask(cut != null && cut > top + 40 ? Math.floor(cut) : undefined)
    }
    const starts: number[] = [] // where earlier pages began, so 上一页 lands exactly there
    const turn = (dir: 1 | -1) => {
      const { top, bottom } = view()
      const h = bottom - top
      if (dir > 0) {
        if (scrollY >= root.scrollHeight - innerHeight - 1) return
        const cut = cutAt(bottom - 1)
        starts.push(scrollY)
        scrollTo(0, scrollY + Math.floor(cut != null && cut > top + 40 ? cut - top : h))
      } else {
        const back = starts.pop()
        if (back != null && back < scrollY && scrollY - back <= h + 1) scrollTo(0, back)
        else {
          starts.length = 0
          scrollTo(0, Math.max(0, scrollY - h))
          const cut = cutAt(top + 1) // a line cut at the top: show it whole
          if (cut != null && cut < top && scrollY > 0) scrollTo(0, Math.max(0, scrollY - Math.ceil(top - cut)))
        }
      }
      info()
    }
    turnRef.current = turn // the big ‹ › buttons
    const busy = () => !!document.querySelector('.reader .sel-bar, .reader .sheet, .reader [role="dialog"]')
    const skip = (t: EventTarget | null) => t instanceof Element && !!t.closest('a, button, input, textarea, select, label, mark, pre, table, [data-rate], header, nav, .sel-bar, .sheet, [role="dialog"]')
    let x0 = 0, y0 = 0, t0 = 0, blocked = false, moved = false
    const ts = (e: TouchEvent) => {
      const t = e.touches[0]
      x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); moved = false
      blocked = e.touches.length > 1 || busy() || skip(e.target)
    }
    const tm = (e: TouchEvent) => {
      if (e.touches.length > 1) { blocked = true; return }
      const t = e.touches[0]
      if (Math.hypot(t.clientX - x0, t.clientY - y0) > 10) moved = true
      if (!(e.target instanceof Element && e.target.closest('.sheet, [role="dialog"], pre, table'))) e.preventDefault()
    }
    const te = (e: TouchEvent) => {
      if (blocked || !moved || Date.now() - t0 > 500) return // a long press is selecting text, not turning pages
      const t = e.changedTouches[0]
      const dx = t.clientX - x0, dy = t.clientY - y0
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 40) return
      turn((Math.abs(dx) > Math.abs(dy) ? dx : dy) < 0 ? 1 : -1)
    }
    let down = 0, downBusy = false
    const pd = (e: PointerEvent) => { down = Date.now(); downBusy = busy() || e.pointerType === 'mouse' && !!getSelection()?.toString() }
    const click = (e: MouseEvent) => {
      if (downBusy || busy() || Date.now() - down > 400 || skip(e.target) || getSelection()?.toString()) return
      turn(e.clientX < innerWidth / 3 ? -1 : 1)
    }
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest('input, textarea, select') || busy()) return
      const next = ['PageDown', 'ArrowDown', 'ArrowRight', ' ', 'AudioVolumeDown', 'VolumeDown'].includes(e.key)
      const prev = ['PageUp', 'ArrowUp', 'ArrowLeft', 'AudioVolumeUp', 'VolumeUp'].includes(e.key)
      if (!next && !prev) return
      e.preventDefault()
      turn(next ? 1 : -1)
    }
    document.addEventListener('touchstart', ts, { passive: true })
    document.addEventListener('touchmove', tm, { passive: false })
    document.addEventListener('touchend', te)
    addEventListener('pointerdown', pd, true) // window capture: before the selection's own tap-away handler clears it
    document.addEventListener('click', click)
    addEventListener('keydown', key)
    addEventListener('scroll', info, { passive: true })
    const onResize = () => { starts.length = 0; info() }
    addEventListener('resize', onResize)
    requestAnimationFrame(info)
    return () => {
      root.style.overflow = ''
      turnRef.current = undefined
      if (textArea) textArea.style.touchAction = ''
      document.removeEventListener('touchstart', ts); document.removeEventListener('touchmove', tm); document.removeEventListener('touchend', te)
      removeEventListener('pointerdown', pd, true); document.removeEventListener('click', click)
      removeEventListener('keydown', key); removeEventListener('scroll', info); removeEventListener('resize', onResize)
    }
  }, [eink, article])
  // Text size / margin / font changed: the lines moved, re-cut the page.
  useEffect(() => { if (eink) requestAnimationFrame(() => dispatchEvent(new Event('resize'))) }, [eink, prefs.size, prefs.font, margin])

  const theme = prefs.theme
  return (
    <div className="reader min-h-screen" data-theme={theme}>
      <header className="bar sticky top-0 z-10 flex items-center gap-2 border-b px-2 pb-2 pt-[calc(env(safe-area-inset-top)+8px)]">
        <button onClick={onBack} className="px-2 py-1 text-[15px] text-[var(--link)]">‹ 列表</button>
        <div className="muted min-w-0 flex-1 truncate text-center text-sm">{article?.siteName || page?.siteName}{pageInfo && <span className="ml-2 tabular-nums">{pageInfo}</span>}</div>
        <FullscreenButton />
        <button ref={prefsButton} onClick={() => setShowPrefs((v) => !v)} className="px-3 py-1 text-[15px]" aria-pressed={showPrefs}>Aa</button>
      </header>

      {showPrefs && (
        <div ref={prefsPanel} className="bar sticky top-[calc(env(safe-area-inset-top)+45px)] z-10 space-y-3 border-b px-4 py-3 text-sm">
          <div className="flex items-center gap-2">
            <span className="muted w-10">字号</span>
            <button className="chip rounded-lg px-3 py-1" disabled={prefs.size <= SIZE.min} onClick={() => setPrefs({ ...prefs, size: prefs.size - 1 })}>A−</button>
            <span className="w-8 text-center">{prefs.size}</span>
            <button className="chip rounded-lg px-3 py-1" disabled={prefs.size >= SIZE.max} onClick={() => setPrefs({ ...prefs, size: prefs.size + 1 })}>A+</button>
          </div>
          <div className="flex items-center gap-2">
            <span className="muted w-10">边距</span>
            <button className="chip rounded-lg px-3 py-1" disabled={margin <= MARGIN.min} onClick={() => setMargin(margin - MARGIN.step)} aria-label="边距减小">−</button>
            <span className="w-8 text-center">{margin}</span>
            <button className="chip rounded-lg px-3 py-1" disabled={margin >= MARGIN.max} onClick={() => setMargin(margin + MARGIN.step)} aria-label="边距增大">+</button>
            {margin !== MARGIN.def && <button className="muted px-2 py-1 text-xs" onClick={() => setMargin(MARGIN.def)}>默认</button>}
          </div>
          <div className="flex items-center gap-2">
            <span className="muted w-10">宽度</span>
            {(Object.keys(WIDTHS) as Width[]).map((w) => (
              <button key={w} className="chip rounded-lg px-3 py-1" aria-pressed={prefs.width === w} onClick={() => setPrefs({ ...prefs, width: w })}>{WIDTHS[w].label}</button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <span className="muted w-10">字体</span>
            <button className="chip rounded-lg px-3 py-1" aria-pressed={prefs.font === 'sans'} onClick={() => setPrefs({ ...prefs, font: 'sans' })}>黑体</button>
            <button className="chip rounded-lg px-3 py-1" aria-pressed={prefs.font === 'serif'} onClick={() => setPrefs({ ...prefs, font: 'serif' })}>宋体</button>
          </div>
          <div className="flex items-center gap-2">
            <span className="muted w-10">水墨屏</span>
            <button className="chip rounded-lg px-3 py-1" aria-pressed={!eink} onClick={() => setEink(false)}>关</button>
            <button className="chip rounded-lg px-3 py-1" aria-pressed={eink} onClick={() => setEink(true)}>开</button>
            <span className="muted text-xs">按页翻、黑白、无动画</span>
          </div>
          {eink && <div className="flex items-center gap-2">
            <span className="muted w-10 shrink-0 text-xs leading-tight">翻页箭头</span>
            <button className="chip rounded-lg px-3 py-1" aria-pressed={!arrows} onClick={() => setArrows(false)}>关</button>
            <button className="chip rounded-lg px-3 py-1" aria-pressed={arrows} onClick={() => setArrows(true)}>开</button>
            <span className="muted text-xs">底部按钮栏两头的大号 ‹ › ，点一下翻页</span>
          </div>}
          {eink && <div className="flex items-center gap-2">
            <span className="muted w-10 shrink-0 text-xs leading-tight">触摸日志</span>
            <button className="chip rounded-lg px-3 py-1" aria-pressed={!touchLog} onClick={() => { setTouchLogOn(false); setTouchLogState(false) }}>关</button>
            <button className="chip rounded-lg px-3 py-1" aria-pressed={touchLog} onClick={() => { setTouchLogOn(true); setTouchLogState(true) }}>开</button>
            <span className="muted text-xs">排查选字问题时打开，屏幕上方显示触摸记录</span>
          </div>}
          {!eink && <div className="flex items-center gap-2">
            <span className="muted w-10">配色</span>
            {(Object.keys(THEMES) as Theme[]).map((t) => (
              <button key={t} className="chip rounded-lg px-3 py-1" aria-pressed={theme === t} onClick={() => setPrefs({ ...prefs, theme: t })}>
                <span className="mr-1 inline-block h-3 w-3 rounded-full border align-[-1px]" style={{ background: THEMES[t].swatch }} />{THEMES[t].label}
              </button>
            ))}
          </div>}
          <p className="muted text-right text-[11px]">MarkRead {APP_VERSION}</p>
          {eink && <p className="muted text-xs leading-relaxed">点屏幕右边 / 往左或往上滑：下一页；点左边三分之一 / 反方向滑：上一页。翻页键、PageDown、方向键也能翻。</p>}
        </div>
      )}

      <main className="pb-[calc(env(safe-area-inset-bottom)+96px)] pt-5"
        style={{ paddingLeft: `max(${margin}px, env(safe-area-inset-left))`, paddingRight: `max(${margin}px, env(safe-area-inset-right))` }}>
        {page?.kind === 'pdf' ? (
          <PdfNotice page={page} />
        ) : page?.kind === 'ebook' ? (
          <BookPane page={page} prefs={prefs} eink={eink} margin={margin} turnRef={bookTurn} onCached={onCached} onNeedSettings={onSettings} />
        ) : error ? (
          <p className="py-16 text-center text-sm text-red-600">{error}</p>
        ) : !article ? (
          <p className="muted py-16 text-center text-sm">正在从 Google Drive 下载…</p>
        ) : (
          <article className="reader-article mx-auto" data-font={prefs.font} style={{ fontSize: prefs.size, maxWidth: WIDTHS[prefs.width]?.max ?? 800 }}>
            <h1>{article.title}</h1>
            <p className="muted !mt-0 text-[0.8em]">
              {[article.byline, article.siteName, new Date(article.savedAt).toLocaleDateString('zh-CN')].filter(Boolean).join(' · ')}
              {/^https?:/i.test(article.url) && <> · <a href={article.url} target="_blank" rel="noreferrer noopener">原网页</a></>}
            </p>
            <div ref={content} dangerouslySetInnerHTML={{ __html: html }} />
            {onRate && (
              <div className="mb-6 mt-10 flex flex-col items-center gap-2 border-t pt-6" style={{ borderColor: 'var(--line)' }} data-rate>
                <span className="muted text-sm">{page?.rating ? '你的评分' : '给这篇打分'}</span>
                <Stars value={page?.rating} size={30} onChange={onRate} />
              </div>
            )}
          </article>
        )}
      </main>
      <style>{MARKDOWN_CSS}</style>
      {pageMask != null && <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[15]" style={{ top: pageMask, background: 'var(--bg)' }} />}
      {pinchSize != null && <div className="pointer-events-none fixed left-1/2 top-1/3 z-50 -translate-x-1/2 rounded-2xl bg-black/75 px-5 py-3 text-lg text-white">字号 {pinchSize}</div>}
      {article && url && <Annotator root={content} url={url} html={html} title={article.title} onNeedSettings={onSettings} />}
      {showMarks && url && <MarksList root={content} url={url} onClose={() => setShowMarks(false)} />}
      <Dock eink={eink} onTurn={eink && arrows && (article || page?.kind === 'ebook') ? (d) => article ? turnRef.current?.(d) : bookTurn.current?.(d) : undefined} archived={!!page?.archived} marks={article ? markCount : undefined} onMarks={() => setShowMarks(true)}
        shareUrl={[article?.url, page?.url].find((u) => u && /^https?:/i.test(u))} title={article?.title || page?.title} onArchive={onArchive} onDelete={onDelete} onRefetch={/^https?:/i.test(page?.url ?? '') ? onRefetch : undefined} />
      {toast && <div className="fixed bottom-[calc(env(safe-area-inset-bottom)+76px)] left-1/2 -translate-x-1/2 rounded-full bg-black/75 px-4 py-2 text-sm text-white">{toast}</div>}
    </div>
  )
}

const icon = (d: string) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
)
const ICONS = {
  archive: 'M3 5h18v4H3zM5 9v10h14V9M10 13h4',
  unarchive: 'M3 5h18v4H3zM5 9v10h14V9M12 17v-6M9.5 13.5 12 11l2.5 2.5',
  marks: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  share: 'M12 3v12M8 7l4-4 4 4M5 12v7h14v-7',
  refetch: 'M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
}

/**
 * Bottom dock while reading (like X): 归档 / 高亮 / 分享 / 删除. Slides away while scrolling down
 * through the text, comes back on scrolling up or at the end.
 */
function Dock({ eink, onTurn, archived, marks, onMarks, shareUrl, title, onArchive, onDelete, onRefetch }: {
  eink: boolean; onTurn?: (dir: 1 | -1) => void; archived: boolean; marks?: number; onMarks: () => void; shareUrl?: string; title?: string; onArchive?: () => void; onDelete?: () => void; onRefetch?: () => void
}) {
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    let last = scrollY
    const onScroll = () => {
      const y = scrollY
      const atEnd = y + innerHeight >= document.documentElement.scrollHeight - 40
      if (atEnd || y < 60) setHidden(false)
      else if (Math.abs(y - last) > 8) setHidden(y > last)
      last = y
    }
    addEventListener('scroll', onScroll, { passive: true })
    return () => removeEventListener('scroll', onScroll)
  }, [])
  const share = async () => {
    if (!shareUrl) return
    if (navigator.share) { try { await navigator.share({ url: shareUrl, title }) } catch { /* cancelled */ } }
    else await navigator.clipboard?.writeText(shareUrl)
  }
  const item = 'flex flex-1 flex-col items-center gap-0.5 py-1.5 text-[11px] disabled:opacity-30'
  return (
    <nav className="bar dock fixed inset-x-0 bottom-0 z-20 border-t pb-[env(safe-area-inset-bottom)]"
      style={eink ? undefined : { transform: hidden ? 'translateY(100%)' : undefined, transition: 'transform .25s ease' }}>
      <div className="flex items-stretch">
      {/* 水墨屏: big ‹ › at the two ends of the bar turn pages. */}
      {onTurn && <button aria-label="上一页" onClick={() => onTurn(-1)} className="w-16 shrink-0 border-r" style={{ borderColor: 'var(--line)' }}><svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="mx-auto" aria-hidden><path d="M15 4 7 12l8 8" /></svg></button>}
      <div className="mx-auto flex min-w-0 max-w-md flex-1 px-2">
        <button className={item} disabled={!onArchive} onClick={onArchive}>{icon(archived ? ICONS.unarchive : ICONS.archive)}{archived ? '取消归档' : '归档'}</button>
        <button className={item} disabled={marks == null} onClick={onMarks}>{icon(ICONS.marks)}{marks ? `高亮 ${marks}` : '高亮'}</button>
        <button className={item} disabled={!shareUrl} onClick={() => void share()}>{icon(ICONS.share)}分享</button>
        <button className={item} disabled={!onRefetch} onClick={onRefetch}>{icon(ICONS.refetch)}重新抓取</button>
        <button className={item + ' text-red-600'} disabled={!onDelete} onClick={onDelete}>{icon(ICONS.trash)}删除</button>
      </div>
      {onTurn && <button aria-label="下一页" onClick={() => onTurn(1)} className="w-16 shrink-0 border-l" style={{ borderColor: 'var(--line)' }}><svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="mx-auto" aria-hidden><path d="m9 4 8 8-8 8" /></svg></button>}
      </div>
    </nav>
  )
}

/** An e-book from Drive, paginated in the page (cached on the device after the first download). */
function BookPane({ page, prefs, eink, margin, turnRef, onCached, onNeedSettings }: { page: SavedPageEntry; prefs: Prefs; eink: boolean; margin: number; turnRef: React.MutableRefObject<((dir: 1 | -1) => void) | undefined>; onCached: (id: string) => void; onNeedSettings: () => void }) {
  const [file, setFile] = useState<Blob>()
  const [err, setErr] = useState<string>()
  // Reopened after the tab was reloaded during 「Anki」's share sheet: the exact page, not just the rough fraction.
  const [sharedCfi] = useState(() => takeShared(page.id)?.cfi)
  useEffect(() => {
    const start = () => { const cfi = view.current?.location(); if (cfi) sessionStorage.setItem(SHARE_POS, JSON.stringify({ id: page.id, cfi })) }
    const end = () => sessionStorage.removeItem(SHARE_POS)
    addEventListener('mr-share-start', start); addEventListener('mr-share-end', end)
    return () => { removeEventListener('mr-share-start', start); removeEventListener('mr-share-end', end) }
  }, [page.id])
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

/** PDFs open in the system viewer (full pages, zoom, search) via a downloaded copy. */
function PdfNotice({ page }: { page: SavedPageEntry }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string>()
  const openPdf = async () => {
    setBusy(true)
    setErr(undefined)
    // Open the tab inside the tap (pop-up rules), then point it at the file once downloaded.
    const tab = window.open('', '_blank')
    try {
      const blob = new Blob([await fetchBlob(page.driveFileId!)], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      if (tab) tab.location.href = url
      else location.href = url
    } catch (e) {
      tab?.close()
      setErr(e instanceof NeedAuth ? '登录已过期：回到列表点「刷新」后再试。' : e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="mx-auto max-w-md py-12 text-center">
      <h1 className="mb-2 text-lg font-semibold">{page.title}</h1>
      <p className="muted mb-6 text-sm">PDF 用系统自带的阅读器打开。</p>
      <button onClick={() => void openPdf()} disabled={busy} className="w-full rounded-xl bg-[#2563EB] px-4 py-3 text-white disabled:opacity-60">{busy ? '下载中…' : '打开 PDF'}</button>
      <a className="mt-3 block text-sm" href={`https://drive.google.com/file/d/${page.driveFileId}/view`} target="_blank" rel="noreferrer noopener">在 Google Drive 中打开</a>
      {err && <p className="mt-3 text-sm text-red-600">{err}</p>}
    </div>
  )
}

/** Fullscreen on / off (hides the browser's address bar and status bar). Not shown where unsupported (iPhone). */
function FullscreenButton({ className = 'px-2 py-1' }: { className?: string }) {
  const [on, setOn] = useState(() => !!document.fullscreenElement)
  useEffect(() => {
    const f = () => setOn(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', f)
    return () => document.removeEventListener('fullscreenchange', f)
  }, [])
  if (!document.fullscreenEnabled) return null
  return (
    <button className={className} aria-label={on ? '退出全屏' : '全屏'} title={on ? '退出全屏' : '全屏（隐藏浏览器地址栏和状态栏）'} aria-pressed={on}
      onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}) }}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {on ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}
      </svg>
    </button>
  )
}
