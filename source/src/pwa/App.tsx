import { useCallback, useEffect, useRef, useState } from 'react'
import type { InboxItem } from '../shared/inbox'
import type { SavedPageEntry } from '../shared/messages'
import { normalizeUrl } from '../shared/pages'
import type { Prefs } from '../shared/readerPrefs'
import { AiSettings } from './AiSettings'
import { cachedArticleIds, getCachedPages, getKv, pruneArticles, setCachedPages, setKv } from './cache'
import { clearFolder, configured, editInbox, everSignedIn, fetchInbox, fetchPages, hasToken, NeedAuth, signIn, signOut, takeRedirect, updatePage } from './google'
import { AddLink, InboxSection, pendingAdd, takeAddParam } from './Inbox'
import { List } from './List'
import { syncMarks } from './marks'
import { loadEink, loadPrefs, pushReading, saveEink, savePrefs } from './prefs'
import { Reader } from './Reader'
import { Toast } from './Swipe'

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
        showToast(`已删除文件夹「${name}」，里面的文章回到「Inbox」或「PDF·书」`)
        return true
      } catch (e) {
        setPages(before)
        showToast(e instanceof NeedAuth ? '登录已过期：点「刷新」重新登录后再试。' : !navigator.onLine ? '没有网络，没能删除文件夹。' : `没能删除文件夹：${e instanceof Error ? e.message : String(e)}`)
        return false
      }
    }} />{toastView}</>
}

function Setup() {
  return (
    <div className="mx-auto max-w-md p-8 text-sm leading-relaxed text-gray-700">
      <h1 className="mb-2 text-lg font-semibold">还差一步：配置 Google 登录</h1>
      <p>在 <code>source/src/pwa/config.ts</code> 里填入 Web 应用类型的 Google OAuth Client ID，然后重新构建。步骤见 README 的「手机版（PWA）」。</p>
    </div>
  )
}
