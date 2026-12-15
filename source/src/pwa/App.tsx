import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { SavedPageEntry } from '../shared/messages'
import { parsePageHtml } from '../background/pageHtml'
import { sanitize } from '../shared/sanitize'
import { SIZE, THEMES, type Prefs, type Theme } from '../shared/readerPrefs'
import { configured, everSignedIn, fetchBlob, fetchPages, fetchText, hasToken, NeedAuth, signIn, signOut, takeRedirect } from './google'
import { cachedArticleIds, getCachedArticle, getCachedPages, pruneArticles, putCachedArticle, setCachedPages, type CachedArticle } from './cache'
import { getPos, loadPrefs, READ_DONE, savePrefs, setPos } from './prefs'

const ALL = '*'
const UNFILED = ''
const ARCHIVE = '\u0000archive'

const day = (iso: string) => new Date(iso).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })
const articleId = () => new URLSearchParams(location.hash.slice(1)).get('a') ?? undefined

export function App() {
  const [signError] = useState(() => takeRedirect())
  const [pages, setPages] = useState<SavedPageEntry[]>()
  const [syncedAt, setSyncedAt] = useState<string>()
  const [status, setStatus] = useState<string>()
  const [syncing, setSyncing] = useState(false)
  const [needLogin, setNeedLogin] = useState(false)
  const [offline, setOffline] = useState<Set<string>>(new Set())
  const [open, setOpen] = useState<string | undefined>(articleId)
  const [prefs, setPrefsState] = useState<Prefs>(loadPrefs)
  const setPrefs = (p: Prefs) => { setPrefsState(p); savePrefs(p) }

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
      setPages(list)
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
      const cached = await getCachedPages().catch(() => undefined)
      if (cached) { setPages(cached.pages); setSyncedAt(cached.at); setOffline(await cachedArticleIds()) }
      if (!configured()) return
      if (hasToken()) void sync()
      else if (!everSignedIn()) setNeedLogin(true)
      else if (!cached) signIn(true)
    })()
  }, [sync])

  if (!configured()) return <Setup />

  if (open) {
    const page = pages?.find((p) => p.id === open)
    return <Reader key={open} id={open} page={page} prefs={prefs} setPrefs={setPrefs} onBack={closeArticle}
      onCached={onCached} />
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

  return <List pages={pages ?? []} loading={!pages} syncing={syncing} syncedAt={syncedAt} status={status ?? signError}
    needLogin={needLogin} offline={offline} onSync={() => void sync()} onOpen={openArticle}
    onSignOut={() => { signOut(); setNeedLogin(true); setPages(undefined) }} />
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
  pages: SavedPageEntry[]; loading: boolean; syncing: boolean; syncedAt?: string; status?: string; needLogin: boolean
  offline: Set<string>; onSync: () => void; onOpen: (id: string) => void; onSignOut: () => void
}

function List({ pages, loading, syncing, syncedAt, status, needLogin, offline, onSync, onOpen, onSignOut }: ListProps) {
  const [q, setQ] = useState('')
  const [folder, setFolder] = useState(() => localStorage.getItem('mr-folder') ?? ALL)
  const pick = (f: string) => { setFolder(f); localStorage.setItem('mr-folder', f) }
  const folders = useMemo(() => [...new Set(pages.filter((p) => !p.archived && p.folder).map((p) => p.folder!))].sort((a, b) => a.localeCompare(b, 'zh')), [pages])
  const archivedCount = pages.filter((p) => p.archived).length
  const hasUnfiled = folders.length > 0 && pages.some((p) => !p.archived && !p.folder)
  const shown = pages.filter((p) => {
    if (folder === ARCHIVE ? !p.archived : p.archived) return false
    if (folder !== ALL && folder !== ARCHIVE && (p.folder ?? UNFILED) !== folder) return false
    const k = q.trim().toLowerCase()
    return !k || p.title.toLowerCase().includes(k) || p.siteName?.toLowerCase().includes(k) || p.url.toLowerCase().includes(k)
  })
  const chip = (f: string, label: string) => (
    <button key={f} onClick={() => pick(f)}
      className={`shrink-0 rounded-full border px-3 py-1 text-[13px] ${folder === f ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]' : 'border-gray-200 text-gray-600'}`}>{label}</button>
  )

  return (
    <div className="mx-auto min-h-screen max-w-2xl bg-white pb-[env(safe-area-inset-bottom)]">
      <header className="sticky top-0 z-10 border-b border-gray-100 bg-white/95 px-4 pb-2 pt-[calc(env(safe-area-inset-top)+10px)] backdrop-blur">
        <div className="mb-2 flex items-center gap-2">
          <h1 className="flex-1 text-lg font-semibold">稍后阅读</h1>
          <button onClick={onSync} disabled={syncing} className="rounded-lg px-2 py-1 text-sm text-[#2563EB] disabled:opacity-50">{syncing ? '同步中…' : '刷新'}</button>
          <button onClick={() => { if (confirm('退出 Google 登录？这台设备上缓存的文章会保留。')) onSignOut() }} className="rounded-lg px-2 py-1 text-sm text-gray-400">退出</button>
        </div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜索标题、网站" type="search"
          className="mb-2 w-full rounded-xl bg-gray-100 px-3 py-2 text-[15px] outline-none" />
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {chip(ALL, '全部')}
          {hasUnfiled && chip(UNFILED, '未分类')}
          {folders.map((f) => chip(f, f))}
          {archivedCount > 0 && chip(ARCHIVE, `🗄 归档 ${archivedCount}`)}
        </div>
      </header>

      {needLogin && <button onClick={() => signIn(false)} className="m-4 block w-[calc(100%-2rem)] rounded-xl bg-[#2563EB] px-4 py-3 text-white">用 Google 登录，同步最新列表</button>}
      {status && <p className="mx-4 mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{status}</p>}
      {loading && <p className="p-8 text-center text-sm text-gray-400">正在载入…</p>}
      {!loading && shown.length === 0 && <p className="p-8 text-center text-sm text-gray-400">{q ? '没有匹配的文章' : '这里还没有文章'}</p>}

      <ul>
        {shown.map((p) => {
          const pos = getPos(p.id)
          const done = pos != null && pos >= READ_DONE
          return (
            <li key={p.id}>
              <button onClick={() => onOpen(p.id)} className="block w-full border-b border-gray-100 px-4 py-3 text-left active:bg-gray-50">
                <div className={`text-[15px] font-medium leading-snug ${done ? 'text-gray-400' : 'text-gray-900'}`}>
                  {p.kind === 'pdf' && <span className="mr-1 rounded bg-red-50 px-1 text-[11px] text-red-600">PDF</span>}
                  {p.title || p.url}
                </div>
                <div className="mt-1 flex items-center gap-2 text-xs text-gray-400">
                  <span className="truncate">{p.siteName}</span>
                  <span className="shrink-0">{day(p.savedAt)}</span>
                  {p.folder && folder === ALL && <span className="shrink-0">· {p.folder}</span>}
                  {done ? <span className="shrink-0 text-emerald-600">已读完</span>
                    : pos != null ? <span className="shrink-0 text-[#2563EB]">读到 {Math.round(pos * 100)}%</span> : null}
                  {offline.has(p.id) && <span className="shrink-0" title="已缓存，可离线阅读">⤓</span>}
                </div>
              </button>
            </li>
          )
        })}
      </ul>
      {syncedAt && <p className="p-4 text-center text-xs text-gray-300">上次同步 {new Date(syncedAt).toLocaleString('zh-CN')}</p>}
    </div>
  )
}

// ---- reader -------------------------------------------------------------------------------------

interface ReaderProps { id: string; page?: SavedPageEntry; prefs: Prefs; setPrefs: (p: Prefs) => void; onBack: () => void; onCached: (id: string) => void }

function Reader({ id, page, prefs, setPrefs, onBack, onCached }: ReaderProps) {
  const [article, setArticle] = useState<CachedArticle>()
  const [error, setError] = useState<string>()
  const [showPrefs, setShowPrefs] = useState(false)
  const [toast, setToast] = useState<string>()
  const html = useMemo(() => article ? sanitize(article.content) : '', [article])
  const restored = useRef(false)

  useEffect(() => {
    let alive = true
    void (async () => {
      try {
        const cached = await getCachedArticle(id)
        if (cached) { if (alive) setArticle(cached); return }
        if (!page?.driveFileId) throw new Error('列表里找不到这篇文章，回到列表刷新一下。')
        if (page.kind === 'pdf') return
        const parsed = parsePageHtml(await fetchText(page.driveFileId))
        if (!parsed) throw new Error('无法解析 Drive 上的文件。')
        const a: CachedArticle = { ...parsed, id }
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
  }, [id, page?.driveFileId, page?.kind])

  // Reading position: restore once the article is on screen, then remember it while scrolling.
  useEffect(() => {
    if (!article || restored.current) return
    restored.current = true
    const ratio = getPos(id)
    if (ratio && ratio > 0.02 && ratio < READ_DONE) {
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

  const theme = prefs.theme
  return (
    <div className="reader min-h-screen" data-theme={theme}>
      <header className="bar sticky top-0 z-10 flex items-center gap-2 border-b px-2 pb-2 pt-[calc(env(safe-area-inset-top)+8px)]">
        <button onClick={onBack} className="px-2 py-1 text-[15px] text-[var(--link)]">‹ 列表</button>
        <div className="muted min-w-0 flex-1 truncate text-center text-sm">{article?.siteName || page?.siteName}</div>
        <button onClick={() => setShowPrefs((v) => !v)} className="px-3 py-1 text-[15px]" aria-pressed={showPrefs}>Aa</button>
      </header>

      {showPrefs && (
        <div className="bar sticky top-[calc(env(safe-area-inset-top)+45px)] z-10 space-y-3 border-b px-4 py-3 text-sm">
          <div className="flex items-center gap-2">
            <span className="muted w-10">字号</span>
            <button className="chip rounded-lg px-3 py-1" disabled={prefs.size <= SIZE.min} onClick={() => setPrefs({ ...prefs, size: prefs.size - 1 })}>A−</button>
            <span className="w-8 text-center">{prefs.size}</span>
            <button className="chip rounded-lg px-3 py-1" disabled={prefs.size >= SIZE.max} onClick={() => setPrefs({ ...prefs, size: prefs.size + 1 })}>A+</button>
          </div>
          <div className="flex items-center gap-2">
            <span className="muted w-10">字体</span>
            <button className="chip rounded-lg px-3 py-1" aria-pressed={prefs.font === 'sans'} onClick={() => setPrefs({ ...prefs, font: 'sans' })}>黑体</button>
            <button className="chip rounded-lg px-3 py-1" aria-pressed={prefs.font === 'serif'} onClick={() => setPrefs({ ...prefs, font: 'serif' })}>宋体</button>
          </div>
          <div className="flex items-center gap-2">
            <span className="muted w-10">配色</span>
            {(Object.keys(THEMES) as Theme[]).map((t) => (
              <button key={t} className="chip rounded-lg px-3 py-1" aria-pressed={theme === t} onClick={() => setPrefs({ ...prefs, theme: t })}>
                <span className="mr-1 inline-block h-3 w-3 rounded-full border align-[-1px]" style={{ background: THEMES[t].swatch }} />{THEMES[t].label}
              </button>
            ))}
          </div>
        </div>
      )}

      <main className="px-5 pb-[calc(env(safe-area-inset-bottom)+48px)] pt-5">
        {page?.kind === 'pdf' ? (
          <PdfNotice page={page} />
        ) : error ? (
          <p className="py-16 text-center text-sm text-red-600">{error}</p>
        ) : !article ? (
          <p className="muted py-16 text-center text-sm">正在从 Google Drive 下载…</p>
        ) : (
          <article className="reader-article mx-auto max-w-[680px]" data-font={prefs.font} style={{ fontSize: prefs.size }}>
            <h1>{article.title}</h1>
            <p className="muted !mt-0 text-[0.8em]">
              {[article.byline, article.siteName, new Date(article.savedAt).toLocaleDateString('zh-CN')].filter(Boolean).join(' · ')}
              {article.url && <> · <a href={article.url} target="_blank" rel="noreferrer noopener">原网页</a></>}
            </p>
            <div dangerouslySetInnerHTML={{ __html: html }} />
          </article>
        )}
      </main>
      {toast && <div className="fixed bottom-[calc(env(safe-area-inset-bottom)+20px)] left-1/2 -translate-x-1/2 rounded-full bg-black/75 px-4 py-2 text-sm text-white">{toast}</div>}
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
