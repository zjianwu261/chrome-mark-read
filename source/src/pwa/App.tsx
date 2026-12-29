import { useCallback, useEffect, useRef, useState } from 'react'
import type { InboxItem } from '../shared/inbox'
import type { SavedPageEntry } from '../shared/messages'
import { normalizeUrl } from '../shared/pages'
import type { Prefs } from '../shared/readerPrefs'
import { AiSettings } from './AiSettings'
import { cachedArticleIds, clearAllCache, contentVersion, getCachedPages, getKv, pruneArticles, putCachedArticle, setCachedPages, setKv, type CachedArticle } from './cache'
import { activeProvider, configured, connectWebDav, editInbox, everSignedIn, fetchAccountEmail, fetchInbox, fetchPages, getCustomClientId, hasToken, NeedAuth, redirectUri, saveArticle, setCustomClientId, signIn, signOut, takeRedirect, updatePage, type CloudProvider } from './google'
import { WEBDAV_PROXY_URL } from './config'
import { JIANGUOYUN_URL } from '../shared/webdav'
import { AddLink, InboxSection, pendingAdd, takeAddParam } from './Inbox'
import { List } from './List'
import { resetMarks, syncMarks } from './marks'
import { clearReading, loadEink, loadPrefs, pushReading, saveEink, savePrefs } from './prefs'
import { Reader } from './Reader'
import { STARRED, isStarred } from '../shared/Star'
import { Toast } from './Swipe'

const REOPEN_KEY = 'mr-reopen'
const AUTO_AUTH_KEY = 'mr-auto-auth'
const articleId = () => new URLSearchParams(location.hash.slice(1)).get('a') ?? undefined

export function App() {
  const [signError] = useState(() => {
    takeAddParam()
    const error = takeRedirect()
    // Signed in again in the middle of an edit: back to that article.
    const id = sessionStorage.getItem(REOPEN_KEY)
    sessionStorage.removeItem(REOPEN_KEY)
    if (id && hasToken()) history.replaceState(null, '', `#a=${encodeURIComponent(id)}`)
    return error
  })
  const [inbox, setInboxState] = useState<InboxItem[]>([])
  const setInbox = useCallback((items: InboxItem[]) => { setInboxState(items); void setKv('inbox', items) }, [])
  const [adding, setAdding] = useState<{ url: string; title: string } | undefined | null>(() => pendingAdd() ?? null)
  const [pages, setPages] = useState<SavedPageEntry[]>()
  const [syncedAt, setSyncedAt] = useState<string>()
  const [status, setStatus] = useState<string>()
  const [syncing, setSyncing] = useState(false)
  const syncingRef = useRef(false)
  const lastSyncMs = useRef(0)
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
  const writePage = async (id: string, patch: { archived?: boolean; deleted?: boolean; rating?: number; done?: boolean; shelf?: string; tags?: string[]; folder?: string }, optimistic: (ps: SavedPageEntry[]) => SavedPageEntry[]) => {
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
  /** Star on / off (synced through pages.json like archiving). */
  const starPage = (p: SavedPageEntry, on: boolean, rating = on ? STARRED : undefined) =>
    void writePage(p.id, { rating }, (ps) => ps.map((x) => x.id === p.id ? { ...x, rating } : x))
  /** Into a folder from the reader. Folders are in 星标 and 归档: a page in neither is archived along with it. The article stays open. */
  const movePage = (p: SavedPageEntry, shelf: string | undefined) => {
    const archives = !!shelf && !p.archived && !isStarred(p)
    const to = (patch: { shelf?: string; archived?: boolean }) => writePage(p.id, patch, (ps) => ps.map((x) => x.id === p.id ? { ...x, ...patch } : x))
    const done = to({ shelf, ...(archives ? { archived: true } : {}) })
    showToast(!shelf ? '已移出文件夹' : archives ? `已归档到「${shelf}」` : `已移动到「${shelf}」`, async () => {
      setToast(undefined)
      if (await done) await to({ shelf: p.shelf, ...(archives ? { archived: false } : {}) })
    })
  }
  /** An edited text: to Drive, then into this device's copy and the list. */
  const saveText = async (art: CachedArticle, from: number | undefined, overwrite: boolean): Promise<CachedArticle> => {
    const list = await saveArticle(art, from, overwrite)
    const rec = list.find((p) => p.id === art.id)
    const saved = { ...art, ver: rec && contentVersion(rec) }
    await putCachedArticle(saved)
    setPages(list)
    await setCachedPages(list)
    return saved
  }
  /** 重新抓取 from the phone: the computer does it (via inbox.json), then the new copy comes down on the next open. */
  const requestRefetch = async (p: SavedPageEntry) => {
    if (!confirm(p.edited ? '这篇的正文你编辑过。请电脑重新抓取原网页会覆盖它，改动会丢掉。继续？' : '请电脑重新打开原网页抓取正文，覆盖现在保存的内容？（高亮、阅读位置、标签保留）')) return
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
    if (!configured() || syncingRef.current) return
    if (!hasToken()) {
      if (everSignedIn() && activeProvider() === 'google') signIn(true) // renew quietly (a quick trip to Google and back)
      else setNeedLogin(true)
      return
    }
    syncingRef.current = true
    setSyncing(true)
    setStatus(undefined)
    try {
      const { switched } = await fetchAccountEmail()
      if (switched) {
        await clearAllCache()
        resetMarks()
        clearReading()
        setInboxState([])
        setOffline(new Set())
      }
      const list = await fetchPages()
      await setCachedPages(list)
      await pruneArticles(new Set(list.map((p) => p.id)))
      await pushReading() // before showing the list: 「最近阅读」 includes what was read on the computer
      setPages(list)
      await syncMarks()
      setInbox(await fetchInbox())
      setSyncedAt(new Date().toISOString())
      lastSyncMs.current = Date.now()
      setOffline(await cachedArticleIds())
      setNeedLogin(false)
    } catch (e) {
      if (e instanceof NeedAuth) {
        if (everSignedIn() && activeProvider() === 'google') signIn(true)
        else { setNeedLogin(true); setStatus(e.message) }
      }
      else setStatus(navigator.onLine ? (e instanceof Error ? e.message : String(e)) : '没有网络，显示的是上次同步的列表。')
    } finally {
      syncingRef.current = false
      setSyncing(false)
    }
  }, [])

  /** Auto-refresh on first open (and when returning to the app): renews expired Google token silently once when online. */
  const autoRefresh = useCallback((canRedirect: boolean) => {
    if (!configured() || !navigator.onLine || syncingRef.current) return
    if (hasToken()) { void sync(); return }
    if (!everSignedIn()) { setNeedLogin(true); return }
    if (!canRedirect || signError || activeProvider() !== 'google') return
    const lastTry = Number(sessionStorage.getItem(AUTO_AUTH_KEY) || 0)
    if (Date.now() - lastTry < 30_000) return
    sessionStorage.setItem(AUTO_AUTH_KEY, String(Date.now()))
    signIn(true)
  }, [sync, signError])

  useEffect(() => {
    void (async () => {
      void getKv<InboxItem[]>('inbox').then((v) => v && setInboxState(v), () => {})
      const cached = await getCachedPages().catch(() => undefined)
      if (cached) { setPages(cached.pages); setSyncedAt(cached.at); setOffline(await cachedArticleIds()) }
      if (!configured()) return
      if (!everSignedIn() && !hasToken()) { setNeedLogin(true); return }
      autoRefresh(!open && adding === null)
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sync])

  // Coming back to the home-screen app from background: auto-refresh when away for > 30s on the list.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || open || adding !== null) return
      if (Date.now() - lastSyncMs.current < 30_000) return
      autoRefresh(true)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [autoRefresh, open, adding])

  if (!configured()) return <Setup />

  const settings = showSettings && <AiSettings onClose={() => setShowSettings(false)} onSignOut={() => { setShowSettings(false); if (open) closeArticle(); signOut(); setNeedLogin(true); setPages(undefined) }} />
  if (open) {
    const page = pages?.find((p) => p.id === open)
    return <>
      <Reader key={open} id={open} page={page} pages={pages ?? []} prefs={prefs} setPrefs={setPrefs} eink={eink} setEink={setEink} onBack={closeArticle}
        onCached={onCached} onSettings={() => setShowSettings(true)} listReady={!!pages && !syncing}
        onArchive={page && (() => { const unarchive = !!page.archived; void changePage(page, unarchive ? 'unarchive' : 'archive'); if (!unarchive) closeArticle() })}
        onDelete={page && (() => { void changePage(page, 'delete'); closeArticle() })}
        onDone={page && ((done) => void writePage(page.id, { done }, (ps) => ps.map((x) => x.id === page.id ? { ...x, done } : x)))}
        onTags={page && ((tags) => void writePage(page.id, { tags: tags.length ? tags : undefined, folder: undefined }, (ps) => ps.map((x) => x.id === page.id ? { ...x, tags, folder: undefined } : x)))}
        onShelf={page && ((shelf) => movePage(page, shelf))}
        onSaveText={page && saveText} onSignIn={() => { sessionStorage.setItem(REOPEN_KEY, open); signIn(true) }}
        onStar={page && ((on) => starPage(page, on))}
        onRefetch={page && page.kind !== 'pdf' && /^https?:/i.test(page.url) ? () => void requestRefetch(page) : undefined} />
      {settings}
      {toastView}
    </>
  }

  if (needLogin && !pages) {
    return (
      <LoginScreen signError={signError ?? status} onWebDavLogin={async (switched) => {
        if (switched) {
          await clearAllCache()
          resetMarks()
          clearReading()
          setInboxState([])
          setOffline(new Set())
        }
        setNeedLogin(false)
        void sync()
      }} />
    )
  }

  const savedUrls = new Set((pages ?? []).map((p) => normalizeUrl(p.url)))
  const addSheet = adding !== null && !needLogin && <AddLink initial={adding} existing={(u) => savedUrls.has(normalizeUrl(u))}
    onClose={() => setAdding(null)} onAdded={(items) => { setInbox(items); setAdding(null) }} />
  return <>{settings}{addSheet}<List onSettings={() => setShowSettings(true)} onAdd={(url) => setAdding(url ? { url, title: '' } : undefined)}
    inbox={<InboxSection items={inbox} onChange={setInbox} />} pages={pages ?? []} loading={!pages} syncing={syncing} syncedAt={syncedAt} status={status ?? signError}
    needLogin={needLogin} offline={offline} onSync={() => void sync()} onOpen={openArticle}
    onArchive={(p) => void changePage(p, p.archived ? 'unarchive' : 'archive')} onDelete={(p) => void changePage(p, 'delete')}
    onShelf={(p, shelf) => void writePage(p.id, { shelf }, (ps) => ps.map((x) => x.id === p.id ? { ...x, shelf } : x))} />{toastView}</>
}

function LoginScreen({ signError, onWebDavLogin }: { signError?: string; onWebDavLogin: (switched: boolean) => Promise<void> }) {
  const [tab, setTab] = useState<CloudProvider>('google')
  const [clientId, setClientId] = useState(getCustomClientId)
  const [saved, setSaved] = useState(false)
  const [davUrl, setDavUrl] = useState(JIANGUOYUN_URL)
  const [davUser, setDavUser] = useState('')
  const [davPass, setDavPass] = useState('')
  const [davProxy, setDavProxy] = useState(WEBDAV_PROXY_URL)
  const [davBusy, setDavBusy] = useState(false)
  const [davErr, setDavErr] = useState<string>()
  const loginDav = async (e: React.FormEvent) => {
    e.preventDefault()
    setDavBusy(true)
    setDavErr(undefined)
    try {
      const { switched } = await connectWebDav({ url: davUrl, username: davUser, password: davPass, proxyUrl: davProxy })
      await onWebDavLogin(switched)
    } catch (err) {
      setDavErr(err instanceof Error ? err.message : String(err))
    } finally {
      setDavBusy(false)
    }
  }
  const field = 'w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-[15px] outline-none focus:border-[#2563EB] focus:bg-white'
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#2563EB] text-3xl font-bold text-white">I</div>
      <h1 className="text-xl font-semibold">MarkRead 手机版</h1>
      <p className="text-sm text-gray-500">选择与电脑扩展相同的网盘登录，同步你自己的文章和笔记。</p>

      <div className="grid w-full grid-cols-2 gap-2">
        {([['google', 'Google Drive'], ['webdav', '坚果云 / WebDAV']] as const).map(([id, label]) => (
          <button key={id} type="button" onClick={() => setTab(id)}
            className={`rounded-xl border-2 py-2.5 text-sm font-medium ${tab === id ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]' : 'border-gray-200 text-gray-600'}`}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'google' ? (
        <div className="w-full space-y-3">
          {signError && <p className="text-sm text-red-600">{signError}</p>}
          <button onClick={() => signIn(false)} className="w-full rounded-xl bg-[#2563EB] px-4 py-3 font-medium text-white">用 Google 登录</button>
          <p className="text-xs text-gray-400">只请求访问 MarkRead 自己创建的文件，看不到你 Drive 里的其他内容。</p>
          <details className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-left text-xs text-gray-600">
            <summary className="cursor-pointer select-none font-medium text-gray-700">
              高级：使用自己的 Google Client ID{clientId ? '（已启用）' : '（可选）'}
            </summary>
            <p className="mt-2 leading-relaxed text-gray-500">
              留空使用默认配置。如需使用自己的 Google Cloud 项目，把下方地址加到「已获授权的重定向 URI」，再填入 Web Client ID：
            </p>
            <code className="mt-1.5 block break-all rounded border border-gray-200 bg-white px-2 py-1 text-[11px] text-gray-700">{redirectUri()}</code>
            <div className="mt-2 flex gap-2">
              <input type="text" value={clientId} onChange={(e) => { setClientId(e.target.value); setSaved(false) }}
                placeholder="xxx.apps.googleusercontent.com（留空默认）"
                className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#2563EB]" />
              <button type="button" onClick={() => { setCustomClientId(clientId); setClientId(getCustomClientId()); setSaved(true); setTimeout(() => setSaved(false), 2000) }}
                className="shrink-0 rounded-lg bg-[#2563EB] px-3 py-1.5 text-white">保存</button>
            </div>
            {saved && <p className="mt-1 text-emerald-600">已保存 ✓</p>}
          </details>
        </div>
      ) : (
        <form onSubmit={(e) => void loginDav(e)} className="w-full space-y-2.5 text-left">
          <div>
            <label className="mb-1 block text-xs text-gray-500">WebDAV 服务器地址</label>
            <input className={field} type="url" value={davUrl} onChange={(e) => setDavUrl(e.target.value)} placeholder={JIANGUOYUN_URL} required />
          </div>
          <div>
            <label className="mb-1 block text-xs text-gray-500">坚果云账号（邮箱）</label>
            <input className={field} type="text" autoComplete="username" value={davUser} onChange={(e) => setDavUser(e.target.value)} placeholder="name@example.com" required />
          </div>
          <div>
            <label className="mb-1 block text-xs text-gray-500">应用密码（非登录密码）</label>
            <input className={field} type="password" autoComplete="current-password" value={davPass} onChange={(e) => setDavPass(e.target.value)} placeholder="在坚果云安全选项中生成" required />
          </div>
          <div>
            <label className="mb-1 block text-xs text-gray-500">跨域代理地址（连坚果云必填；自建支持 CORS 的 NAS 可留空）</label>
            <input className={field} type="url" value={davProxy} onChange={(e) => setDavProxy(e.target.value)} placeholder="https://你的边缘代理地址" />
          </div>
          {davErr && <p className="text-sm text-red-600">{davErr}</p>}
          <button type="submit" disabled={davBusy} className="w-full rounded-xl bg-[#2563EB] px-4 py-3 font-medium text-white disabled:opacity-60">
            {davBusy ? '正在连接…' : '登录坚果云 / WebDAV'}
          </button>
          <p className="text-xs leading-relaxed text-gray-400">
            应用密码只存在这台手机本地；手机网页受浏览器跨域限制，连接坚果云时可用仓库 <code>proxy/</code> 中的免费 EdgeOne / Cloudflare 脚本做无状态转发。
          </p>
        </form>
      )}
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
