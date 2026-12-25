import { useEffect, useMemo, useState } from 'react'
import { Markdown } from '../shared/Markdown'
import { MARKDOWN_CSS } from '../shared/markdownCss'
import { HISTORY_REV_KEY, listHistory, softDeleteHistory, type HistoryRecord } from '../shared/history'

type Filter = 'all' | 'dict' | 'ai'
const FILTERS: [Filter, string][] = [['all', '全部'], ['dict', '单词'], ['ai', '解释']]

const dayOf = (iso: string) => new Date(iso).toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' })
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
const firstLine = (s?: string) => (s ?? '').replace(/[#*`>_]/g, '').split('\n').find((l) => l.trim())?.trim().slice(0, 80) ?? ''

function toMarkdown(rows: HistoryRecord[]): string {
  const out = ['# MarkRead 查询记录', '', `导出于 ${new Date().toLocaleString('zh-CN')}，共 ${rows.length} 条`, '']
  let day = ''
  for (const r of rows) {
    const d = dayOf(r.at)
    if (d !== day) { day = d; out.push(`## ${d}`, '') }
    out.push(`### ${(r.text ?? '').replace(/\s+/g, ' ').slice(0, 120)}`, '',
      `${r.action} · ${timeOf(r.at)}${r.title || r.url ? ` · [${r.title || r.url}](${r.url})` : ''}`, '', (r.answer ?? '').trim(), '')
  }
  return out.join('\n')
}

function Row({ r, onOpen, onDelete }: { r: HistoryRecord; onOpen: () => void; onDelete: () => void }) {
  const [open, setOpen] = useState(true)
  return (
    <li className="rounded-xl border border-gray-200 bg-white p-3" data-history={r.id}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium break-words">{(r.text ?? '').length > 160 ? (r.text ?? '').slice(0, 160) + '…' : r.text}</div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-gray-500">
            <span className="rounded bg-gray-100 px-1.5 py-0.5">{r.action}</span>
            <span>{timeOf(r.at)}</span>
            {(r.title || r.url) && (
              <button className="max-w-[320px] truncate text-[#2563EB] hover:underline" onClick={onOpen} title="在阅读模式中打开">{r.title || r.url}</button>
            )}
          </div>
        </div>
        <button onClick={onDelete} className="flex-none rounded-lg border border-gray-200 px-2 py-1 text-xs text-gray-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600">删除</button>
      </div>
      <details open className="mt-1.5" onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}>
        <summary className="cursor-pointer text-xs text-gray-500">{open ? '' : `${firstLine(r.answer)}… `}<span className="text-[#2563EB]">{open ? '收起' : '展开'}</span></summary>
        {open && <div className="mt-1 text-sm"><Markdown text={r.answer} /></div>}
      </details>
    </li>
  )
}

export function HistoryList({ q, openReader }: { q: string; openReader: (url: string, title: string) => void }) {
  const [rows, setRows] = useState<HistoryRecord[]>([])
  const [filter, setFilter] = useState<Filter>('all')

  useEffect(() => {
    const load = () => void listHistory().then((all) => setRows(all.filter((r) => !r.deleted).sort((a, b) => (b.at ?? '').localeCompare(a.at ?? ''))))
    load()
    const listener = (c: Record<string, chrome.storage.StorageChange>, area: string) => { if (area === 'local' && c[HISTORY_REV_KEY]) load() }
    chrome.storage.onChanged.addListener(listener)
    return () => chrome.storage.onChanged.removeListener(listener)
  }, [])

  const shown = useMemo(() => rows.filter((r) =>
    (filter === 'all' || r.kind === filter)
    && (!q || [r.text, r.answer, r.title].some((s) => (s ?? '').toLowerCase().includes(q)))), [rows, filter, q])
  const days = useMemo(() => {
    const m = new Map<string, HistoryRecord[]>()
    for (const r of shown) { const d = dayOf(r.at); m.set(d, [...(m.get(d) ?? []), r]) }
    return [...m]
  }, [shown])

  const exportMd = () => {
    const url = URL.createObjectURL(new Blob([toMarkdown(shown)], { type: 'text/markdown;charset=utf-8' }))
    const name = `MarkRead-查询记录-${new Date().toISOString().slice(0, 10)}.md`
    void chrome.downloads.download({ url, filename: `MarkRead/${name}`, saveAs: false })
      .finally(() => setTimeout(() => URL.revokeObjectURL(url), 10000))
  }

  return (
    <div>
      <style>{MARKDOWN_CSS}</style>
      <div className="mb-3 flex items-center gap-2">
        <div className="inline-flex gap-1 rounded-lg bg-gray-200/70 p-0.5">
          {FILTERS.map(([id, label]) => (
            <button key={id} onClick={() => setFilter(id)}
              className={`rounded-md px-2.5 py-1 text-xs ${filter === id ? 'bg-white font-medium shadow-sm' : 'text-gray-500'}`}>{label}</button>
          ))}
        </div>
        <span className="flex-1" />
        <button onClick={exportMd} disabled={!shown.length}
          className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs hover:bg-gray-50 disabled:opacity-50">导出 Markdown</button>
      </div>
      {days.length === 0 ? (
        <div className="py-20 text-center text-sm text-gray-400">{q ? '没有匹配的记录' : '还没有查询记录。在网页上用「解释」或「词典」查询后会自动出现在这里。'}</div>
      ) : days.map(([day, list]) => (
        <section key={day} className="mb-4">
          <h3 className="mb-1.5 text-xs font-semibold text-gray-500">{day}（{list.length}）</h3>
          <ul className="space-y-2">
            {list.map((r) => (
              <Row key={r.id} r={r} onOpen={() => openReader(r.url, r.title)} onDelete={() => void softDeleteHistory(r.id)} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
