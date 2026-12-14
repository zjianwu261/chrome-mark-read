import { useEffect, useState } from 'react'
import type { SavePageRequest, SavePageResponse } from '../shared/messages'
import { fetchRemoteArticle } from '../reader/remote'
import { listReadingList, markRead, type ReadingListEntry } from '../shared/readingList'

type RowState = { kind: 'waiting' } | { kind: 'working' } | { kind: 'done' } | { kind: 'failed'; error: string }

const norm = (url: string) => url.split('#')[0]
const host = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, '') } catch { return url } }
const day = (ms: number) => new Date(ms).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' })

/**
 * Pick entries from Chrome's Reading List (e.g. added on the phone, synced via the Google account)
 * and save them as articles. Each page is opened in a background tab, extracted, saved, and the
 * Reading List entry is marked read.
 */
export function ReadingListImport({ savedUrls, onClose }: { savedUrls: Set<string>; onClose: () => void }) {
  const [entries, setEntries] = useState<ReadingListEntry[] | null>(null)
  const [error, setError] = useState('')
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [state, setState] = useState<Record<string, RowState>>({})
  const [running, setRunning] = useState(false)

  useEffect(() => {
    listReadingList().then(setEntries, (e) => setError(e instanceof Error ? e.message : String(e)))
  }, [])

  const isSaved = (e: ReadingListEntry) => savedUrls.has(norm(e.url)) || state[e.url]?.kind === 'done'
  const selectable = (entries ?? []).filter((e) => !isSaved(e))
  const toggle = (url: string) => setPicked((s) => { const n = new Set(s); if (n.has(url)) n.delete(url); else n.add(url); return n })
  const allPicked = selectable.length > 0 && selectable.every((e) => picked.has(e.url))

  const run = async () => {
    const todo = (entries ?? []).filter((e) => picked.has(e.url) && !isSaved(e))
    if (!todo.length) return
    setRunning(true)
    setState((s) => ({ ...s, ...Object.fromEntries(todo.map((e) => [e.url, { kind: 'waiting' } as RowState])) }))
    // One at a time: each extraction opens a background tab.
    for (const e of todo) {
      setState((s) => ({ ...s, [e.url]: { kind: 'working' } }))
      try {
        const a = await fetchRemoteArticle(e.url, e.title)
        const res: SavePageResponse = await chrome.runtime.sendMessage({
          type: 'SAVE_PAGE',
          article: { title: a.title, content: a.content, byline: a.byline, siteName: a.siteName, url: a.url },
        } satisfies SavePageRequest)
        if (!res?.ok) throw new Error(res?.error || '保存失败')
        await markRead(e.url)
        setState((s) => ({ ...s, [e.url]: { kind: 'done' } }))
        setPicked((p) => { const n = new Set(p); n.delete(e.url); return n })
      } catch (err) {
        setState((s) => ({ ...s, [e.url]: { kind: 'failed', error: err instanceof Error ? err.message : String(err) } }))
      }
    }
    setRunning(false)
  }

  const count = selectable.filter((e) => picked.has(e.url)).length

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-6" onClick={() => !running && onClose()}>
      <div className="flex max-h-full w-[560px] flex-col rounded-2xl bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-gray-100 px-5 py-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-semibold">从 Chrome 阅读清单导入</h2>
            <p className="text-[12px] text-gray-500">在手机 Chrome 里点 ⋮ →「添加到阅读清单」，同步到这台电脑后会出现在这里。</p>
          </div>
          <button onClick={onClose} disabled={running} className="rounded-md px-2 py-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-40" aria-label="关闭">✕</button>
        </div>

        <div className="min-h-[160px] flex-1 overflow-y-auto px-2 py-2">
          {error ? (
            <p className="px-3 py-10 text-center text-[13px] text-red-600">{error}</p>
          ) : entries === null ? (
            <p className="py-10 text-center text-[13px] text-gray-400">读取中…</p>
          ) : entries.length === 0 ? (
            <p className="px-3 py-10 text-center text-[13px] leading-relaxed text-gray-400">
              阅读清单是空的。<br />确认手机和电脑的 Chrome 登录了同一个 Google 账户，并开启了同步。
            </p>
          ) : (
            <ul>
              {entries.map((e) => {
                const saved = isSaved(e)
                const st = state[e.url]
                return (
                  <li key={e.url}>
                    <label className={`flex items-start gap-2.5 rounded-lg px-3 py-2 ${saved ? 'opacity-55' : 'cursor-pointer hover:bg-gray-50'}`}>
                      <input type="checkbox" className="mt-0.5" disabled={saved || running}
                        checked={saved || picked.has(e.url)} onChange={() => toggle(e.url)} />
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-[13px] font-medium leading-snug">{e.title || e.url}</span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-gray-500">
                          <span className="max-w-[260px] truncate">{host(e.url)}</span>
                          <span>{day(e.creationTime)}</span>
                          {e.hasBeenRead && !saved && <span className="rounded bg-gray-100 px-1">已读</span>}
                          {saved && <span className="rounded bg-emerald-50 px-1 text-emerald-700">已保存</span>}
                          {st?.kind === 'waiting' && <span className="text-gray-400">等待中</span>}
                          {st?.kind === 'working' && <span className="text-[#2563EB]">提取中…</span>}
                          {st?.kind === 'failed' && <span className="text-red-600" title={st.error}>失败：{st.error}</span>}
                        </span>
                      </span>
                    </label>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center gap-2 border-t border-gray-100 px-5 py-3">
          <label className="flex items-center gap-1.5 text-[12px] text-gray-600">
            <input type="checkbox" disabled={!selectable.length || running} checked={allPicked}
              onChange={() => setPicked(allPicked ? new Set() : new Set(selectable.map((e) => e.url)))} />
            全选未保存的
          </label>
          <span className="flex-1" />
          <span className="text-[11px] text-gray-400">保存后会在阅读清单里标为已读</span>
          <button onClick={() => void run()} disabled={!count || running}
            className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-[13px] font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-50">
            {running ? '保存中…' : `保存选中${count ? `（${count}）` : ''}`}
          </button>
        </div>
      </div>
    </div>
  )
}
