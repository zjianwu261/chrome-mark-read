import { useEffect, useState } from 'react'
import type { SavedPageEntry } from '../shared/messages'
import { editPages, listPages, migratePages } from '../shared/pages'
import { Markdown } from '../shared/Markdown'
import { HistoryTab } from './HistoryTab'
import { putHistory, type HistoryRecord } from '../shared/history'
import type { DriveState } from '../background/drive'
import { MARKDOWN_CSS } from '../shared/markdownCss'
import { deleteArticle, getArticle } from '../shared/idb'
import { LOCAL_HL_PREFIX, editHighlights, type ExplainEntry, type HighlightRecord } from '../shared/sync'

interface PageHighlights { url: string; marks: { id: string; text: string; note?: string; explain?: ExplainEntry[] }[] }

async function readHighlights(): Promise<PageHighlights[]> {
  const all = await chrome.storage.local.get(null)
  return Object.entries(all)
    .filter(([k]) => k.startsWith(LOCAL_HL_PREFIX))
    .map(([k, v]) => ({ url: k.slice(LOCAL_HL_PREFIX.length), marks: Object.entries((v && typeof v === 'object' ? v : {}) as HighlightRecord).filter(([, m]) => m && typeof m === 'object').map(([id, m]) => ({ id, text: String(m.text ?? ''), note: m.note, explain: Array.isArray(m.explain) ? m.explain.filter((e) => e && typeof e === 'object') : undefined })) }))
    .filter((p) => p.marks.length > 0)
}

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
  const [localIds, setLocalIds] = useState<Set<string>>(new Set())
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState('')
  const [tab, setTab] = useState<'pages' | 'highlights' | 'history'>('pages')
  const [drive, setDrive] = useState<DriveState>({ connected: false, status: '未连接' })
  const [highlights, setHighlights] = useState<PageHighlights[]>([])
  const [syncUsed, setSyncUsed] = useState(0)

  useEffect(() => {
    const load = async () => {
      await migratePages()
      const list = (await listPages()).filter((p) => !p.deleted).sort((a, b) => (b.savedAt ?? '').localeCompare(a.savedAt ?? ''))
      setPages(list)
      setHighlights(await readHighlights())
      setDrive(((await chrome.storage.local.get('driveState')).driveState as DriveState | undefined) ?? { connected: false, status: '未连接' })
      await migrateExplanations()
      setSyncUsed(await chrome.storage.sync.getBytesInUse(null))
      const have = new Set<string>()
      await Promise.all(list.map(async (p) => { if (await getArticle(p.id).catch(() => undefined)) have.add(p.id) }))
      setLocalIds(have)
    }
    void load()
    const listener = () => void load()
    chrome.storage.onChanged.addListener(listener)
    return () => chrome.storage.onChanged.removeListener(listener)
  }, [])

  // Soft-delete: the record is marked deleted (merged to other devices), the local copy is dropped and
  // the sync trashes the Drive file.
  const remove = async (p: SavedPageEntry) => {
    if (!confirm(`删除「${p.title}」？Google Drive 上的文件也会移到回收站，其他设备上同样消失。`)) return
    await editPages((list) => list.map((x) => x.id === p.id ? { ...x, deleted: true, pending: false, updatedAt: Date.now() } : x))
    await deleteArticle(p.id).catch(() => {})
    void chrome.runtime.sendMessage({ type: 'DRIVE_SYNC_NOW' }).catch(() => {})
  }

  const clearHighlights = async (url: string) => {
    if (confirm('删除这个网页上的全部高亮？其他设备上也会一起删除。')) await editHighlights(url, (saved) => { for (const k of Object.keys(saved)) delete saved[k] })
  }

  // Entries open in the reader as a full browser tab. The reader takes the article from the local
  // cache, else from Google Drive, and only as a last resort re-extracts the original page.
  const openReader = async (url: string, title: string, id?: string, hl?: string) => {
    const cand = id ?? (pages ?? []).find((p) => p.url === url)?.id
    const q = cand ? `saved=${encodeURIComponent(cand)}` : `url=${encodeURIComponent(url)}&title=${encodeURIComponent(title)}`
    void chrome.tabs.create({ url: chrome.runtime.getURL(`reader/index.html?${q}${hl ? `&hl=${encodeURIComponent(hl)}` : ''}`) })
  }

  const q = search.trim().toLowerCase()
  const shown = (pages ?? []).filter((p) =>
    !q || [p.title, p.url, p.siteName].some((s) => (s ?? '').toLowerCase().includes(q)))
  const totalSize = (pages ?? []).reduce((s, p) => s + p.size, 0)
  const shownHighlights = highlights.filter((h) =>
    !q || (h.url ?? '').toLowerCase().includes(q) || h.marks.some((m) => [m.text ?? '', m.note ?? ''].some((t) => t.toLowerCase().includes(q))))
  const syncPercent = Math.round((syncUsed / chrome.storage.sync.QUOTA_BYTES) * 100)
  const tabClass = (on: boolean) =>
    `rounded-lg px-3 py-1.5 text-sm ${on ? 'bg-white font-medium shadow-sm' : 'text-gray-500 hover:text-gray-800'}`

  return (
    <div className="min-h-screen bg-[#F6F7F9] py-10 text-[#111827]">
      <div className="mx-auto max-w-[820px] px-4">
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2563EB] text-lg font-bold text-white">I</span>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-semibold">已保存的正文</h1>
            <p className="truncate text-[13px] text-gray-500">
              共 {pages?.length ?? 0} 篇 · {formatSize(totalSize)}
            </p>
            <p className="text-[12px] text-gray-400" title="高亮的精简副本通过 Chrome 登录的 Google 账户同步；需在 Chrome 设置 → 同步 中开启「扩展程序」。">
              Google 账户同步空间已用 {syncPercent}%（{formatSize(syncUsed)} / 100 KB）
            </p>
            <p className="text-[12px] text-gray-400" data-drive-status
              title={drive.lastError ?? ''}>
              Google Drive：{drive.status}{drive.lastSync ? ` · 上次同步 ${formatDate(drive.lastSync)}` : ''}{drive.lastError ? ` · ${drive.lastError}` : ''}
            </p>
          </div>
          <button onClick={() => chrome.runtime.openOptionsPage()}
            className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs hover:bg-gray-50">
            Google Drive 设置
          </button>
        </div>

        <input type="search" placeholder="搜索标题、网址或站点…" value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="mb-3 w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-[#2563EB]" />

        <div className="mb-3 inline-flex gap-1 rounded-xl bg-gray-200/70 p-1">
          <button className={tabClass(tab === 'pages')} onClick={() => setTab('pages')}>
            保存的正文 {pages?.length ?? 0}
          </button>
          <button className={tabClass(tab === 'highlights')} onClick={() => setTab('highlights')}>
            高亮 {highlights.length}
          </button>
          <button className={tabClass(tab === 'history')} onClick={() => setTab('history')}>
            查询记录
          </button>
        </div>

        {notice && (
          <div className="mb-3 flex items-center rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            <span className="flex-1">{notice}</span>
            <button onClick={() => setNotice('')} className="px-1">✕</button>
          </div>
        )}

        {tab === 'history' ? (
          <HistoryTab q={q} openReader={(u, t) => void openReader(u, t || u)} />
        ) : tab === 'highlights' ? (
          shownHighlights.length === 0 ? (
            <div className="py-20 text-center text-sm text-gray-400">
              {q ? '没有匹配的结果' : '还没有高亮。在网页上选中文字，点工具栏里的「高亮」。'}
            </div>
          ) : (
            <ul className="space-y-2">
              <style>{MARKDOWN_CSS}</style>
              {shownHighlights.map((h) => (
                <li key={h.url} className="rounded-xl border border-gray-200 bg-white p-4">
                  <div className="mb-2 flex items-center gap-2">
                    <a href={h.url} target="_blank" rel="noreferrer" title="打开原网页"
                      className="min-w-0 flex-1 truncate text-sm font-medium text-[#2563EB] hover:underline">{h.url}</a>
                    <button onClick={() => void openReader(h.url, h.url)}
                      className="flex-none rounded-lg border border-gray-200 px-2.5 py-1 text-xs hover:bg-gray-50">阅读</button>
                    <button onClick={() => clearHighlights(h.url)}
                      className="flex-none rounded-lg border border-gray-200 px-2.5 py-1 text-xs text-gray-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600">
                      删除高亮
                    </button>
                  </div>
                  <ul className="space-y-1.5">
                    {h.marks.map((m) => (
                      <li key={m.id} className="border-l-[3px] border-yellow-300 bg-yellow-50 px-2 py-1 text-[13px] leading-relaxed">
                        <button className="block text-left hover:text-[#2563EB]" title="在阅读模式中定位到这条高亮"
                          onClick={() => void openReader(h.url, h.url, undefined, m.id)}>{m.text}</button>
                        {m.note && <div className="mt-1 whitespace-pre-wrap border-t border-yellow-200 pt-1 text-gray-600" data-note>{m.note}</div>}
                        {m.explain?.map((e, i) => (
                          <details key={i} open className="group mt-1 text-gray-600">
                            <summary className="cursor-pointer">{e.action}<span className="group-open:hidden"> · {(e.text ?? '').replace(/\s+/g, ' ').slice(0, 50)}…</span> <span className="text-[#2563EB] group-open:hidden">展开</span><span className="hidden text-[#2563EB] group-open:inline">收起</span></summary>
                            <Markdown text={e.text} />
                          </details>
                        ))}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )
        ) : pages === null ? (
          <div className="py-20 text-center text-sm text-gray-400">加载中…</div>
        ) : shown.length === 0 ? (
          <div className="py-20 text-center text-sm text-gray-400">
            {q ? '没有匹配的结果' : '还没有保存任何网页。在网页上点击扩展图标 →「保存正文」，或按 Alt+Shift+S。'}
          </div>
        ) : (
          <ul className="space-y-2">
            {shown.map((p) => {
              const onlyElsewhere = !localIds.has(p.id)
              return (
                <li key={p.id} className="rounded-xl border border-gray-200 bg-white p-4 hover:border-gray-300" data-page={p.id}>
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <button onClick={() => void openReader(p.url, p.title, p.id)} title="在阅读模式中打开"
                        className="block max-w-full truncate text-left text-sm font-semibold hover:text-[#2563EB]">
                        {p.title}
                      </button>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                        {p.siteName && <span>{p.siteName}</span>}
                        <span>{formatDate(p.savedAt)}</span>
                        {p.size > 0 && <span>{formatSize(p.size)}</span>}
                        {p.driveFileId && <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-700">已上传</span>}
                        {p.pending && <span className="rounded bg-amber-50 px-1.5 py-0.5 text-amber-700" title={p.uploadError}>待上传</span>}
                        {onlyElsewhere && p.driveFileId && <span className="rounded bg-gray-100 px-1.5 py-0.5">仅其他设备</span>}
                        {!p.driveFileId && !p.pending && <span className="rounded bg-gray-100 px-1.5 py-0.5" title="Drive 上没有这篇的文件，打开时会重新读取原网页">仅原网页</span>}
                      </div>
                      <a href={p.url} target="_blank" rel="noreferrer"
                        className="mt-1 block truncate text-xs text-[#2563EB] hover:underline">{p.url}</a>
                    </div>
                    <div className="flex flex-none gap-1.5 text-xs">
                      {p.driveFileId && (
                        <a href={`https://drive.google.com/file/d/${p.driveFileId}/view`} target="_blank" rel="noreferrer"
                          className="rounded-lg border border-gray-200 px-2.5 py-1.5 hover:bg-gray-50">在 Google Drive 中打开</a>
                      )}
                      <button onClick={() => void remove(p)}
                        className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-gray-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600">删除</button>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}

      </div>
    </div>
  )
}
