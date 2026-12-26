import { useState } from 'react'
import { fileBadge, isDocEntry } from '../shared/books'
import type { SavedPageEntry } from '../shared/messages'
import { isDone } from '../shared/readPos'
import { SortMenu, type SortKey } from '../shared/SortMenu'
import { StarIcon, isStarred } from '../shared/Star'
import { allTagsOf, countTags, tagsOf } from '../shared/tags'
import { FullscreenButton } from './FullscreenButton'
import { signIn } from './google'
import { clipboardLink } from './Inbox'
import { getPos, getReadAt, loadSort, saveSort } from './prefs'
import { SwipeRow } from './Swipe'
import { slideUp, useScrolledAway } from './useScrolledAway'
import { APP_VERSION, forceUpdate } from './version'

type View = 'inbox' | 'done' | 'star' | 'archive'

const day = (iso: string) => new Date(iso).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })

interface ListProps {
  onArchive: (p: SavedPageEntry) => void; onDelete: (p: SavedPageEntry) => void
  onSettings: () => void; onAdd: (url?: string) => void; inbox: React.ReactNode; pages: SavedPageEntry[]; loading: boolean; syncing: boolean; syncedAt?: string; status?: string; needLogin: boolean
  offline: Set<string>; onSync: () => void; onOpen: (id: string) => void; onSignOut: () => void
}

export function List({ onArchive, onDelete, onSettings, onAdd, inbox, pages, loading, syncing, syncedAt, status, needLogin, offline, onSync, onOpen, onSignOut }: ListProps) {
  const [q, setQ] = useState('')
  /** Searching is rare: a magnifier in the top row, its field takes the place of 「添加链接」 while open. */
  const [searching, setSearching] = useState(false)
  // Inbox / 读完 / ★ / 归档 and the tag are kept while the app is open (also when coming back from an article).
  const [view, setViewState] = useState<View>(() => { const v = sessionStorage.getItem('mr-view'); return v === 'done' || v === 'star' || v === 'archive' ? v : 'inbox' })
  const setView = (v: View) => { setViewState(v); sessionStorage.setItem('mr-view', v) }
  const [tagPick, setTagPick] = useState(() => sessionStorage.getItem('mr-tag') || undefined)
  const setTag = (t: string | undefined) => { setTagPick(t); setTagsOpen(false); if (t) sessionStorage.setItem('mr-tag', t); else sessionStorage.removeItem('mr-tag') }
  const [tagsOpen, setTagsOpen] = useState(false)
  const away = useScrolledAway() && !searching && !tagsOpen
  const live = pages.filter((p) => !p.archived)
  const finished = (p: SavedPageEntry) => isDone(p, getPos(p.id))
  const inboxPages = live.filter((p) => !finished(p))
  const inView = view === 'star' ? pages.filter(isStarred) : view === 'archive' ? pages.filter((p) => p.archived) : view === 'done' ? live.filter(finished) : inboxPages
  const tags = countTags(inView)
  const tag = tagPick && pages.some((p) => allTagsOf(p).includes(tagPick)) ? tagPick : undefined
  const [sort, setSort] = useState<SortKey>(loadSort)
  // Searching goes through everything, archived pages included; a chosen tag still applies.
  const k = q.trim().toLowerCase()
  const shown = (k ? pages : inView).filter((p) => (!tag || allTagsOf(p).includes(tag))
    && (!k || [p.title, p.siteName, p.url, ...allTagsOf(p)].some((s) => (s ?? '').toLowerCase().includes(k))))
  if (sort === 'title') shown.sort((a, b) => (a.title || a.url).localeCompare(b.title || b.url, 'zh'))
  // 最近阅读: opened ones first (newest first), never-opened ones after them by date added.
  else if (sort === 'read') shown.sort((a, b) => (getReadAt(b.id) - getReadAt(a.id)) || (b.savedAt ?? '').localeCompare(a.savedAt ?? ''))
  const look = (on: boolean) => `shrink-0 rounded-full border px-[7px] py-1 text-[13px] ${on ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]' : 'border-gray-200 text-gray-600'}`
  const chip = (v: View, label: string, n: number) => <button onClick={() => { setView(v); setQ(''); setSearching(false) }} aria-pressed={view === v} className={look(view === v)}>{label}<span className="ml-[3px] text-[11px] tabular-nums opacity-70">{n}</span></button>

  return (
    <div className="mx-auto min-h-screen max-w-2xl bg-white pb-[env(safe-area-inset-bottom)]">
      {/* Keeps the titles out from under the phone's clock while the header is away. */}
      <div className="fixed inset-x-0 top-0 z-[11] h-[env(safe-area-inset-top)] bg-white" />
      <header style={slideUp(away)} className="sticky top-0 z-10 border-b border-gray-100 bg-white/95 px-4 pb-2 pt-[calc(env(safe-area-inset-top)+10px)] backdrop-blur">
        <div className="mb-2 flex items-center gap-1">
          <h1 className="flex-1 whitespace-nowrap text-lg font-semibold">稍后阅读 <span onClick={(e) => { const now = Date.now(); const el = e.currentTarget; if (now - Number(el.dataset.t || 0) < 400) { el.textContent = '正在更新…'; void forceUpdate() } el.dataset.t = String(now) }} title="双击：强制更新到最新版" className="select-none align-middle text-xs font-normal text-gray-400">v{APP_VERSION}</span></h1>
          <button onClick={onSync} disabled={syncing} className="rounded-lg px-2 py-1 text-sm text-[#2563EB] disabled:opacity-50">{syncing ? '同步中…' : '刷新'}</button>
          <button onClick={() => { setSearching(!searching); setQ('') }} aria-label="搜索" aria-pressed={searching} className={`rounded-lg px-1.5 py-1 ${searching ? 'text-[#2563EB]' : 'text-gray-500'}`}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
          </button>
          <FullscreenButton className="rounded-lg px-1.5 py-1 text-gray-500" />
          <button onClick={onSettings} className="rounded-lg px-2 py-1 text-sm text-gray-500" aria-label="设置">⚙</button>
          <button onClick={() => { if (confirm('退出 Google 登录？这台设备上缓存的文章会保留。')) onSignOut() }} className="rounded-lg px-2 py-1 text-sm text-gray-400">退出</button>
        </div>
        <div className="mb-2 flex gap-2">
          {searching ? (
            <div className="flex h-10 min-w-0 flex-1 items-center rounded-xl bg-gray-100">
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜索标题、网站、标签" type="text" inputMode="search" enterKeyHint="search" aria-label="搜索标题、网站、标签"
                className="min-w-0 flex-1 bg-transparent py-2 pl-3 text-[16px] outline-none" />
              <button onClick={() => { setSearching(false); setQ('') }} aria-label="关闭搜索" className="shrink-0 px-3 py-2 text-lg leading-none text-gray-400">×</button>
            </div>
          ) : (
            <div className="flex h-10 min-w-0 flex-1 items-stretch rounded-xl bg-gray-100">
              <button onClick={() => onAdd()} className="min-w-0 flex-1 truncate py-2 pl-3 text-left text-[15px] text-gray-500">＋ 添加链接</button>
              {'clipboard' in navigator && <button onClick={() => void clipboardLink().then(onAdd)} aria-label="粘贴链接" className="shrink-0 px-3 text-[15px] text-[#2563EB]">粘贴</button>}
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-1 pb-1">
          {chip('inbox', 'Inbox', inboxPages.length)}
          {chip('done', '读完', live.length - inboxPages.length)}
          {chip('star', '★', pages.filter((p) => isStarred(p)).length)}
          {chip('archive', '归档', pages.length - live.length)}
          {/* The rest of the line; a long tag is cut short rather than pushing ⇅ to the next one. */}
          <div className="flex min-w-0 flex-1 basis-[84px] items-center gap-0.5">
          {tag ? <button onClick={() => setTag(undefined)} className={`${look(true)} min-w-0 !shrink truncate`} aria-label={`取消标签 ${tag}`}>#{tag} ✕</button>
            : <button onClick={() => setTagsOpen(!tagsOpen)} aria-expanded={tagsOpen} className={look(tagsOpen)}>标签 {tagsOpen ? '▴' : '▾'}</button>}
          <SortMenu large sort={sort} onSort={(k) => { setSort(k); saveSort(k) }} />
          </div>
        </div>
        {tagsOpen && !tag && (
          <div className="mt-1 flex max-h-[40vh] flex-wrap gap-2 overflow-y-auto pb-1" data-tag-panel>
            {tags.map(([t, n]) => <button key={t} onClick={() => setTag(t)} className={look(false)}>#{t} <span className="text-gray-400">{n}</span></button>)}
            {!tags.length && <p className="text-xs text-gray-400">这里的文章还没有标签。标签由电脑上的插件打：保存新文章时自动打，或在电脑的「标签」里一次打完。</p>}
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
          const done = finished(p)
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
                  {isStarred(p) && <span className="shrink-0" aria-label="已加星"><StarIcon on size={13} /></span>}
                  <span className="truncate">{p.siteName}</span>
                  <span className="shrink-0">{sort === 'read' && getReadAt(p.id) ? `读于 ${day(new Date(getReadAt(p.id)).toISOString())}` : day(p.savedAt)}</span>
                  {tagsOf(p).slice(0, 2).map((t) => <span key={t} className="shrink-0 text-[#2563EB]">#{t}</span>)}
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
