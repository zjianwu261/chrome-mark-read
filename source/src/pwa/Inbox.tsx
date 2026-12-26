/**
 * 「＋ 添加链接」: queue a web page for 稍后阅读 from the phone. The phone can't fetch other sites, so the
 * link goes to Drive (inbox.json); the extension saves it on its next sync and the article then shows
 * up in the list. Also reachable as <app>/?add=<url>[&title=…] (e.g. from an iOS Shortcut in the share sheet).
 */
import { useRef, useState } from 'react'
import type { InboxItem } from '../shared/inbox'
import { editInbox, NeedAuth } from './google'

const PENDING_KEY = 'mr-pending-add'

/** Called once on start: moves ?add= into storage (it must survive a sign-in round trip) and cleans the URL. */
export function takeAddParam() {
  const q = new URLSearchParams(location.search)
  const raw = q.get('add') ?? q.get('url') ?? q.get('text')
  if (raw == null) return
  // Shared text often has the link inside it ("标题 https://…").
  const url = raw.match(/https?:\/\/\S+/)?.[0] ?? raw
  localStorage.setItem(PENDING_KEY, JSON.stringify({ url, title: q.get('title') ?? '' }))
  history.replaceState(null, '', location.pathname + location.hash)
}
export function pendingAdd(): { url: string; title: string } | undefined {
  try { return JSON.parse(localStorage.getItem(PENDING_KEY) ?? 'null') ?? undefined } catch { return undefined }
}
export const clearPendingAdd = () => localStorage.removeItem(PENDING_KEY)

const normalize = (s: string) => {
  const t = s.trim()
  if (!t) return ''
  const u = /^https?:\/\//i.test(t) ? t : 'https://' + t
  try { const x = new URL(u); return x.hostname.includes('.') ? x.href : '' } catch { return '' }
}

/** The link on the clipboard (iOS asks once with its own 粘贴 bubble); undefined = empty or not allowed. */
export async function clipboardLink(): Promise<string | undefined> {
  try {
    const text = (await navigator.clipboard.readText()).trim()
    return /https?:\/\/\S+/i.exec(text)?.[0] ?? (text || undefined)
  } catch { return undefined }
}

export function AddLink({ initial, existing, onClose, onAdded }: {
  initial?: { url: string; title: string }; existing: (url: string) => boolean
  onClose: () => void; onAdded: (items: InboxItem[]) => void
}) {
  const [url, setUrl] = useState(initial?.url ?? '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string>()
  const add = async () => {
    const href = normalize(url)
    if (!href) { setErr('请输入完整的网址，例如 https://example.com/post'); return }
    if (existing(href)) { setErr('这篇已经在稍后阅读里了。'); return }
    setBusy(true)
    setErr(undefined)
    try {
      const now = Date.now()
      const items = await editInbox((cur) => {
        const same = cur.find((it) => it.url === href && !it.removed && it.state !== 'done')
        if (same) return [{ ...same, state: 'waiting', error: undefined, updatedAt: now }]
        return [{ id: crypto.randomUUID(), url: href, title: initial?.title || undefined, addedAt: new Date().toISOString(), state: 'waiting', updatedAt: now }]
      })
      clearPendingAdd()
      onAdded(items)
    } catch (e) {
      setErr(e instanceof NeedAuth ? '登录已过期：关掉这个窗口点「刷新」重新登录后再试（链接会保留）。'
        : !navigator.onLine ? '没有网络，联网后再试。' : e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  // 「粘贴」: straight from the clipboard, no keyboard. Nothing there / not allowed: type or long-press paste instead.
  const input = useRef<HTMLInputElement>(null)
  const paste = async () => {
    const link = await clipboardLink()
    if (link) { setUrl(link); setErr(undefined) }
    else input.current?.focus()
  }
  return (
    // At the top of the screen: the iPhone keyboard comes up from the bottom and would cover a bottom sheet.
    <div className="fixed inset-0 z-40 flex flex-col justify-start bg-black/30" onClick={onClose}>
      <form noValidate className="mx-auto w-full max-w-2xl rounded-b-2xl bg-white px-4 pb-4 pt-[calc(env(safe-area-inset-top)+16px)] shadow-xl"
        onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); void add() }}>
        <div className="mb-3 flex items-center">
          <h2 className="flex-1 font-semibold">添加到稍后阅读</h2>
          <button type="button" onClick={() => { clearPendingAdd(); onClose() }} className="px-2 text-xl leading-none text-gray-400" aria-label="关闭">×</button>
        </div>
        {initial?.title && <p className="mb-2 line-clamp-2 text-sm text-gray-600">{initial.title}</p>}
        <div className="flex gap-2">
          <input ref={input} autoFocus={!initial} value={url} onChange={(e) => setUrl(e.target.value)} type="url" inputMode="url" enterKeyHint="done"
            placeholder="粘贴网址" className="min-w-0 flex-1 rounded-xl bg-gray-100 px-3 py-2.5 text-[16px] outline-none" />
          {'clipboard' in navigator && (
            <button type="button" onClick={() => void paste()} className="shrink-0 rounded-xl bg-gray-100 px-3 text-[15px] text-[#2563EB]">粘贴</button>
          )}
        </div>
        {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
        <p className="mt-2 text-xs leading-relaxed text-gray-400">电脑上的 Chrome（装着 MarkRead、开着）下次同步时会抓取正文并保存，一般几分钟内；之后点「刷新」就能在这里读到。</p>
        <button disabled={busy || !url.trim()} className="mt-3 w-full rounded-xl bg-[#2563EB] px-4 py-3 font-medium text-white disabled:opacity-50">{busy ? '添加中…' : '添加'}</button>
      </form>
    </div>
  )
}

const STATE: Record<InboxItem['state'], string> = { waiting: '等待电脑保存', saving: '电脑正在保存', done: '已保存', failed: '保存失败' }

/** Links not saved yet, shown above the list. */
export function InboxSection({ items, onChange }: { items: InboxItem[]; onChange: (items: InboxItem[]) => void }) {
  const [err, setErr] = useState<string>()
  const shown = items.filter((it) => !it.removed && it.state !== 'done')
  if (!shown.length) return null
  const edit = (it: InboxItem, patch: Partial<InboxItem>) => {
    setErr(undefined)
    editInbox(() => [{ ...it, ...patch, updatedAt: Date.now() }]).then(onChange, (e) => setErr(e instanceof Error ? e.message : String(e)))
  }
  return (
    <section className="border-b border-gray-100 bg-gray-50/60 px-4 py-2">
      <h2 className="mb-1 text-xs text-gray-400">待保存 {shown.length}</h2>
      <ul>
        {shown.map((it) => (
          <li key={it.id} className="py-1.5">
            <div className="truncate text-[14px] text-gray-700">{it.refetch && <span className="mr-1 text-xs text-gray-400">重新抓取</span>}{it.title || it.url.replace(/^https?:\/\/(www\.)?/, '')}</div>
            <div className="mt-0.5 flex items-center gap-2 text-xs">
              <span className={it.state === 'failed' ? 'text-red-600' : 'text-amber-600'}>{STATE[it.state]}{it.error ? `：${it.error}` : ''}</span>
              <span className="flex-1" />
              {it.state === 'failed' && <button className="text-[#2563EB]" onClick={() => edit(it, { state: 'waiting', error: undefined })}>重试</button>}
              <button className="text-gray-400" onClick={() => edit(it, { removed: true })}>移除</button>
            </div>
          </li>
        ))}
      </ul>
      {err && <p className="text-xs text-red-600">{err}</p>}
    </section>
  )
}
