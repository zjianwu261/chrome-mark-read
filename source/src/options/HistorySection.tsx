import { useState } from 'react'
import { HistoryList } from './HistoryList'

/** 查询记录: past lookups and explanations, opened on demand (search, export, delete). */
export function HistorySection() {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  return (
    <details className="mb-4 rounded-xl border border-gray-200" onToggle={(e) => setOpen(e.currentTarget.open)} data-history-section>
      <summary className="cursor-pointer px-3 py-2 text-sm text-[#2563EB]">查看查询记录</summary>
      {open && (
        <div className="max-h-[480px] overflow-y-auto border-t border-gray-200 bg-[#F6F7F9] p-3">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜索查询记录…"
            className="mb-3 w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[13px] outline-none focus:border-[#2563EB]" />
          <HistoryList q={q.trim().toLowerCase()}
            openReader={(url, title) => void chrome.tabs.create({ url: chrome.runtime.getURL(`reader/index.html?url=${encodeURIComponent(url)}&title=${encodeURIComponent(title)}`) })} />
        </div>
      )}
    </details>
  )
}
