import { useMemo, useState } from 'react'
import { fileBadge, inDocs, inInbox, isDocEntry } from '../shared/books'
import type { SavedPageEntry } from '../shared/messages'
import { FullscreenButton } from './FullscreenButton'
import { signIn } from './google'
import { getPos, getReadAt, loadSort, READ_DONE, saveSort, SORTS, type SortKey } from './prefs'
import { SwipeRow } from './Swipe'
import { APP_VERSION, forceUpdate } from './version'

const ALL = '*'
const UNFILED = ''
const ARCHIVE = '\u0000archive'
const FIVE = '\u0000five' // 5-star pages, archived ones included
const DOCS = '\u0000docs' // PDFs and e-books without a folder

const day = (iso: string) => new Date(iso).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })

interface ListProps {
  onArchive: (p: SavedPageEntry) => void; onDelete: (p: SavedPageEntry) => void
  onDeleteFolder: (name: string) => Promise<boolean>
  onSettings: () => void; onAdd: () => void; inbox: React.ReactNode; pages: SavedPageEntry[]; loading: boolean; syncing: boolean; syncedAt?: string; status?: string; needLogin: boolean
  offline: Set<string>; onSync: () => void; onOpen: (id: string) => void; onSignOut: () => void
}

export function List({ onArchive, onDelete, onDeleteFolder, onSettings, onAdd, inbox, pages, loading, syncing, syncedAt, status, needLogin, offline, onSync, onOpen, onSignOut }: ListProps) {
  const [q, setQ] = useState('')
  // The chosen category is kept while the app is open (also when coming back from an article).
  const [picked, setPicked] = useState(() => sessionStorage.getItem('mr-folder') ?? undefined)
  const pick = (f: string) => { setPicked(f); sessionStorage.setItem('mr-folder', f) }
  const folders = useMemo(() => [...new Set(pages.filter((p) => !p.archived && p.folder).map((p) => p.folder!))].sort((a, b) => a.localeCompare(b, 'zh')), [pages])
  const archivedCount = pages.filter((p) => p.archived).length
  const fiveCount = pages.filter((p) => p.rating === 5).length
  const docsCount = pages.filter((p) => !p.archived && inDocs(p)).length
  const hasUnfiled = (folders.length > 0 || docsCount > 0) && pages.some((p) => !p.archived && inInbox(p))
  // Nothing chosen yet: Inbox, what is still to be sorted. 全部 when there is nothing in it, and while searching.
  const folder = picked ?? (hasUnfiled && !q.trim() ? UNFILED : ALL)
  const [sort, setSort] = useState<SortKey>(loadSort)
  const shown = pages.filter((p) => {
    if (folder === FIVE ? p.rating !== 5 : folder === ARCHIVE ? !p.archived : p.archived) return false
    if (folder === DOCS && !inDocs(p)) return false
    if (folder === UNFILED && !inInbox(p)) return false
    if (folder !== ALL && folder !== ARCHIVE && folder !== FIVE && folder !== DOCS && folder !== UNFILED && p.folder !== folder) return false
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
          {hasUnfiled && chip(UNFILED, 'Inbox')}
          {docsCount > 0 && chip(DOCS, `PDF·书 ${docsCount}`)}
          {folders.map((f) => chip(f, f))}
          {fiveCount > 0 && chip(FIVE, `★ 五星 ${fiveCount}`)}
          {archivedCount > 0 && chip(ARCHIVE, `🗄 归档 ${archivedCount}`)}
        </div>
        {folders.includes(folder) && (
          <div className="mt-1 flex justify-end">
            <button className="px-1 text-[12px] text-gray-400 active:text-red-600" onClick={() => {
              const n = pages.filter((p) => p.folder === folder).length
              if (!confirm(`删除文件夹「${folder}」？${n ? `里面的 ${n} 篇回到「Inbox」或「PDF·书」，不会被删除。` : ''}`)) return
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
