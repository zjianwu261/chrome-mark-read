import { useEffect, useState } from 'react'
import { listReadingList, type ReadingListEntry } from '../shared/readingList'
import { useImportJobs } from './useImportJobs'
import { normalizeUrl } from '../shared/pages'

const host = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, '') } catch { return url } }
const day = (ms: number) => new Date(ms).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' })

/**
 * Pick entries from Chrome's Reading List (e.g. added on the phone, synced via the Google account).
 * The import itself runs in the background (see background/readingListImport.ts): each page is
 * opened in a background tab, extracted, saved, and marked read. The dialog can be closed anytime.
 */
export function ReadingListImport({ savedUrls, onClose }: { savedUrls: Set<string>; onClose: (message?: string) => void }) {
  const [entries, setEntries] = useState<ReadingListEntry[] | null>(null)
  const [error, setError] = useState('')
  const [startMsg, setStartMsg] = useState<{ ok: boolean; text: string }>()
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const jobs = useImportJobs()
  const jobOf = (url: string) => jobs.find((j) => j.url === url)
  const queued = (url: string) => { const s = jobOf(url)?.state; return s === 'waiting' || s === 'working' }
  const running = jobs.some((j) => j.state === 'waiting' || j.state === 'working')

  useEffect(() => {
    listReadingList().then(setEntries, (e) => setError(e instanceof Error ? e.message : String(e)))
  }, [])

  const isSaved = (e: ReadingListEntry) => savedUrls.has(normalizeUrl(e.url)) || jobOf(e.url)?.state === 'done'
  const selectable = (entries ?? []).filter((e) => !isSaved(e) && !queued(e.url))
  const toggle = (url: string) => setPicked((s) => { const n = new Set(s); if (n.has(url)) n.delete(url); else n.add(url); return n })
  const allPicked = selectable.length > 0 && selectable.every((e) => picked.has(e.url))

  const start = async () => {
    const todo = (entries ?? []).filter((e) => picked.has(e.url) && !isSaved(e) && !queued(e.url))
    if (!todo.length) return
    setStartMsg(undefined)
    let res: { ok?: boolean; queued?: number; skipped?: number; error?: string } | undefined
    try {
      res = await chrome.runtime.sendMessage({ type: 'RL_IMPORT', items: todo.map((e) => ({ url: e.url, title: e.title })) })
    } catch (e) {
      res = { ok: false, error: e instanceof Error ? e.message : String(e) }
    }
    if (!res?.ok || typeof res.queued !== 'number') {
      // No answer = the background still runs an older version (page files update on refresh, the background only on reload).
      setStartMsg({ ok: false, text: res?.error || '后台没有响应。请到 chrome://extensions 点 MarkRead 的「重新加载」↻，再打开这个窗口重试。' })
      return
    }
    setPicked(new Set())
    if (!res.queued) {
      setStartMsg({ ok: true, text: `选中的 ${res.skipped ?? 0} 篇都已经在稍后阅读里了，没有重复导入。` })
      return
    }
    // Queued: the left column shows progress from here on, so the dialog can go away.
    onClose(res.skipped ? `已开始后台导入 ${res.queued} 篇；${res.skipped} 篇已在稍后阅读里，跳过。` : undefined)
  }

  const count = selectable.filter((e) => picked.has(e.url)).length

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-6" onClick={() => onClose()}>
      <div className="flex max-h-full w-[560px] flex-col rounded-2xl bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-gray-100 px-5 py-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-semibold">从 Chrome 阅读清单导入</h2>
            <p className="text-[12px] text-gray-500">在手机 Chrome 里点 ⋮ →「添加到阅读清单」，同步到这台电脑后会出现在这里。</p>
          </div>
          <button onClick={() => onClose()} className="rounded-md px-2 py-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700" aria-label="关闭">✕</button>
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
                const st = jobOf(e.url)
                return (
                  <li key={e.url}>
                    <label className={`flex items-start gap-2.5 rounded-lg px-3 py-2 ${saved ? 'opacity-55' : 'cursor-pointer hover:bg-gray-50'}`}>
                      <input type="checkbox" className="mt-0.5" disabled={saved || queued(e.url)}
                        checked={saved || queued(e.url) || picked.has(e.url)} onChange={() => toggle(e.url)} />
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-[13px] font-medium leading-snug">{e.title || e.url}</span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-gray-500">
                          <span className="max-w-[260px] truncate">{host(e.url)}</span>
                          <span>{day(e.creationTime)}</span>
                          {e.hasBeenRead && !saved && <span className="rounded bg-gray-100 px-1">已读</span>}
                          {saved && <span className="rounded bg-emerald-50 px-1 text-emerald-700">{st?.skipped ? '已在稍后阅读里，跳过' : '已保存'}</span>}
                          {st?.state === 'waiting' && <span className="text-gray-400">排队中</span>}
                          {st?.state === 'working' && <span className="text-[#2563EB]">提取中…</span>}
                          {st?.state === 'failed' && <span className="text-red-600" title={st.error}>失败：{st.error}（可再勾选重试）</span>}
                        </span>
                      </span>
                    </label>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        {startMsg && (
          <p className={`border-t border-gray-100 px-5 py-2 text-[12px] ${startMsg.ok ? 'text-emerald-700' : 'text-red-600'}`}>{startMsg.text}</p>
        )}
        <div className="flex items-center gap-2 border-t border-gray-100 px-5 py-3">
          <label className="flex items-center gap-1.5 text-[12px] text-gray-600">
            <input type="checkbox" disabled={!selectable.length} checked={allPicked}
              onChange={() => setPicked(allPicked ? new Set() : new Set(selectable.map((e) => e.url)))} />
            全选未保存的
          </label>
          <span className="flex-1" />
          <span className="text-[11px] text-gray-400">{running ? '后台导入中，进度显示在左栏' : '点导入后在后台进行，保存后标为已读'}</span>
          <button onClick={() => void start()} disabled={!count}
            className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-[13px] font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-50">
            {`导入选中${count ? `（${count}）` : ''}`}
          </button>
        </div>
      </div>
    </div>
  )
}
