import { useRef, useState } from 'react'
import { fileBadge, isDocEntry } from '../shared/books'
import type { SavedPageEntry } from '../shared/messages'
import { NOTE_SITE_NAME, isNoteEntry } from '../shared/notes'
import { isDone } from '../shared/readPos'
import { SortMenu, type SortKey } from '../shared/SortMenu'
import { byPlace, countPlaces, type View } from '../shared/places'
import { SHELF_MAX, groupByShelf, hasShelves, matchShelf, shelfNames, shelfOf } from '../shared/shelves'
import { StarIcon, isStarred } from '../shared/Star'
import { allTagsOf, countTags, tagsOf } from '../shared/tags'
import { FullscreenButton } from './FullscreenButton'
import { activeProvider, signIn } from './google'
import { clipboardLink } from './Inbox'
import { PlaceMenu } from './PlaceMenu'
import { getPos, getReadAt, loadSort, saveSort } from './prefs'
import { SwipeRow } from './Swipe'
import { slideUp, useScrolledAway } from './useScrolledAway'
import { usePullRefresh } from './usePullRefresh'
import { APP_VERSION, forceUpdate } from './version'

const day = (iso: string) => new Date(iso).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })

interface ListProps {
  onArchive: (p: SavedPageEntry) => void; onDelete: (p: SavedPageEntry) => void
  /** Into this folder, or out of the one it is in. */
  onShelf: (p: SavedPageEntry, shelf: string | undefined) => void
  onSettings: () => void; onAdd: (url?: string) => void; inbox: React.ReactNode; pages: SavedPageEntry[]; loading: boolean; syncing: boolean; syncedAt?: string; status?: string; needLogin: boolean
  offline: Set<string>; onSync: () => void; onOpen: (id: string) => void
}

export function List({ onArchive, onDelete, onShelf, onSettings, onAdd, inbox, pages, loading, syncing, syncedAt, status, needLogin, offline, onSync, onOpen }: ListProps) {
  const [q, setQ] = useState('')
  /** Searching is rare: a magnifier in the top row, its field takes the place of 「添加链接」 while open. */
  const [searching, setSearching] = useState(false)
  // Inbox / 读完 / ★ / 归档 and the tag are kept while the app is open (also when coming back from an article).
  const [view, setViewState] = useState<View>(() => { const v = sessionStorage.getItem('mr-view'); return v === 'done' || v === 'star' || v === 'archive' ? v : 'inbox' })
  const setView = (v: View) => { setViewState(v); sessionStorage.setItem('mr-view', v) }
  const [tagPick, setTagPick] = useState(() => sessionStorage.getItem('mr-tag') || undefined)
  const setTag = (t: string | undefined) => { setTagPick(t); if (t) sessionStorage.setItem('mr-tag', t); else sessionStorage.removeItem('mr-tag') }
  const away = useScrolledAway() && !searching
  const rootRef = useRef<HTMLDivElement>(null)
  const { pull, ready, refreshing } = usePullRefresh(rootRef, syncing, onSync)
  const finished = (p: SavedPageEntry) => isDone(p, getPos(p.id))
  const places = byPlace(pages, finished)
  const inView = places[view]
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
  const go = (act: () => void) => { act(); setQ(''); setSearching(false); scrollTo(0, 0) }

  // 「★ 星标」 and 「归档」 folder by folder (a search is one list); which ones are open stays on this device.
  const shelfView = !k && hasShelves(view)
  const groups = shelfView ? groupByShelf(shown) : undefined
  const names = shelfNames(pages)
  const [openAll, setOpenAll] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('mr-shelves') || '[]') as string[] } catch { return [] } })
  const open = openAll.filter((x) => x.startsWith(view + ':')).map((x) => x.slice(view.length + 1))
  const toggle = (name: string, on = !open.includes(name)) => {
    const next = [...openAll.filter((x) => x !== `${view}:${name}`), ...(on ? [`${view}:${name}`] : [])]
    setOpenAll(next)
    localStorage.setItem('mr-shelves', JSON.stringify(next))
  }
  const move = (p: SavedPageEntry, v: string) => {
    if (v === 'none') return onShelf(p, undefined)
    const name = v === 'new' ? matchShelf(prompt(`新文件夹的名称（最多 ${SHELF_MAX} 个字）`) ?? '', names) : v.slice(6)
    if (!name) return
    onShelf(p, name)
    if (v === 'new') toggle(name, true)
  }
  const row = (p: SavedPageEntry) => {
    const pos = getPos(p.id)
    const done = finished(p)
    return (
      <li key={p.id}>
        <SwipeRow right={{ label: p.archived ? '放回列表' : '归档', color: '#16a34a', run: () => onArchive(p) }}
          left={{ label: '删除', color: '#dc2626', run: () => onDelete(p) }}>
        <button onClick={() => onOpen(p.id)} className="block w-full border-b border-gray-100 px-4 py-3 text-left active:bg-gray-50">
          <div className={`text-[15px] font-medium leading-snug ${done ? 'text-gray-400' : 'text-gray-900'}`}>
            {isDocEntry(p) && <span className="mr-1 rounded bg-red-50 px-1 text-[11px] text-red-600">{fileBadge(p)}</span>}
            {isNoteEntry(p) && <span className="mr-1 rounded bg-emerald-50 px-1 text-[11px] text-emerald-700">笔记</span>}
            {p.title || p.url}
          </div>
          <div className={`mt-1 flex items-center gap-2 text-xs text-gray-400 ${shelfView ? 'pr-12' : ''}`}>
            {isStarred(p) && <span className="shrink-0" aria-label="已加星"><StarIcon on size={13} /></span>}
            {p.siteName && !(isNoteEntry(p) && p.siteName === NOTE_SITE_NAME) && <span className="truncate">{p.siteName}</span>}
            <span className="shrink-0">{sort === 'read' && getReadAt(p.id) ? `读于 ${day(new Date(getReadAt(p.id)).toISOString())}` : day(p.savedAt)}</span>
            {tagsOf(p).slice(0, 2).map((t) => <span key={t} className="shrink-0 text-[#2563EB]">#{t}</span>)}
            {done ? <span className="shrink-0 text-emerald-600">已读完</span>
              : pos != null ? <span className="shrink-0 text-[#2563EB]">读到 {Math.round(pos * 100)}%</span> : null}
            {offline.has(p.id) && <span className="shrink-0" title="已缓存，可离线阅读">⤓</span>}
          </div>
        </button>
        {shelfView && (
          <select value="" aria-label={`放进文件夹：${p.title}`} onChange={(e) => move(p, e.target.value)} className="absolute bottom-1.5 right-2 w-[52px] rounded-md bg-white py-1 pl-1 text-[13px] text-gray-400">
            <option value="" hidden>📁</option>
            {names.filter((n) => n !== shelfOf(p)).map((n) => <option key={n} value={'shelf:' + n}>{n}</option>)}
            <option value="new">＋ 新建文件夹…</option>
            {shelfOf(p) && <option value="none">移出「{shelfOf(p)}」</option>}
          </select>
        )}
        </SwipeRow>
      </li>
    )
  }

  return (
    <div ref={rootRef} className="mx-auto min-h-screen max-w-2xl bg-white pb-[env(safe-area-inset-bottom)]">
      {/* Keeps the titles out from under the phone's clock while the header is away. */}
      <div className="fixed inset-x-0 top-0 z-[11] h-[env(safe-area-inset-top)] bg-white" />
      <header style={slideUp(away && pull === 0)} className="sticky top-0 z-10 border-b border-gray-100 bg-white/95 px-4 pb-2 pt-[calc(env(safe-area-inset-top)+10px)] backdrop-blur">
        <div className="mb-2 flex items-center gap-1">
          <h1 className="mr-1 shrink-0 whitespace-nowrap text-base font-semibold">稍后阅读 <span onClick={(e) => { const now = Date.now(); const el = e.currentTarget; if (now - Number(el.dataset.t || 0) < 400) { el.textContent = '正在更新…'; void forceUpdate() } el.dataset.t = String(now) }} title="双击：强制更新到最新版" className="select-none align-middle text-xs font-normal text-gray-400">v{APP_VERSION}</span></h1>
          <PlaceMenu view={view} counts={countPlaces(places)}
            tags={tags} tag={tag} tagged={inView.filter((p) => !tag || allTagsOf(p).includes(tag)).length} onView={(v) => go(() => { setView(v); setTag(undefined) })} onTag={(t) => go(() => setTag(t))} />
          <span className="flex-1" />
          <button onClick={onSync} disabled={syncing} aria-label={syncing ? '同步中' : '刷新'} className="shrink-0 rounded-lg px-1.5 py-1 text-[#2563EB] disabled:opacity-50">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={syncing ? 'animate-spin' : ''}><path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6" /></svg>
          </button>
          <FullscreenButton className="rounded-lg px-1.5 py-1 text-gray-500" />
          <button onClick={onSettings} className="shrink-0 rounded-lg px-1.5 py-1 text-sm text-gray-500" aria-label="设置">⚙</button>
        </div>
        <div className="flex gap-1">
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
          <div className="flex shrink-0">
            <button onClick={() => { setSearching(!searching); setQ('') }} aria-label="搜索" aria-pressed={searching} className={`flex h-10 w-9 shrink-0 items-center justify-center rounded-lg ${searching ? 'text-[#2563EB]' : 'text-gray-500'}`}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
            </button>
            <SortMenu large sort={sort} onSort={(k) => { setSort(k); saveSort(k) }} />
          </div>
        </div>
      </header>

      {(pull > 0 || refreshing) && (
        <div aria-live="polite" style={{ height: refreshing ? 40 : pull, transition: pull === 0 ? 'height .18s ease' : undefined }}
          className={`flex items-center justify-center gap-1.5 overflow-hidden text-xs ${ready || refreshing ? 'text-[#2563EB]' : 'text-gray-400'}`}>
          {refreshing ? (
            <>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="animate-spin" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6" /></svg>
              <span>正在刷新…</span>
            </>
          ) : (
            <span>{ready ? '↑ 松开刷新' : '↓ 下拉刷新'}</span>
          )}
        </div>
      )}

      {needLogin && <button onClick={() => activeProvider() === 'webdav' ? onSettings() : signIn(false)} className="m-4 block w-[calc(100%-2rem)] rounded-xl bg-[#2563EB] px-4 py-3 text-white">
        {activeProvider() === 'webdav' ? '重新登录坚果云，同步最新列表' : '用 Google 登录，同步最新列表'}
      </button>}
      {status && <p className="mx-4 mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{status}</p>}
      {inbox}
      {loading && <p className="p-8 text-center text-sm text-gray-400">正在载入…</p>}
      {!loading && shown.length === 0 && <p className="p-8 text-center text-sm text-gray-400">{q ? '没有匹配的文章' : '这里还没有文章'}</p>}

      {groups?.shelves.map(([name, list]) => (
        <section key={name} data-shelf={name}>
          <button aria-expanded={open.includes(name)} onClick={() => toggle(name)} className="flex w-full items-center gap-2 border-b border-gray-100 px-4 py-3 text-left text-[15px] font-medium text-gray-700 active:bg-gray-50">
            <span className="w-3 shrink-0 text-[11px] text-gray-400" aria-hidden>{open.includes(name) ? '▼' : '▶'}</span>
            <span className="min-w-0 truncate">📁 {name}</span>
            <span className="shrink-0 text-xs font-normal tabular-nums text-gray-400">{list.length}</span>
          </button>
          {open.includes(name) && <ul className="border-l-4 border-gray-100">{list.map(row)}</ul>}
        </section>
      ))}
      {!!groups?.shelves.length && !!groups.loose.length && <p className="px-4 pb-1 pt-3 text-xs text-gray-400">未放进文件夹 {groups.loose.length}</p>}
      <ul>{(groups?.loose ?? shown).map(row)}</ul>
      {syncedAt && <p className="p-4 text-center text-xs text-gray-300">上次同步 {new Date(syncedAt).toLocaleString('zh-CN')}</p>}
    </div>
  )
}
