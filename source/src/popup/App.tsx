import { useState } from 'react'
import type { SavePageResponse } from '../shared/messages'

export function App() {
  const [saving, setSaving] = useState(false)
  const [saveResult, setSaveResult] = useState<{ ok: boolean; msg: string } | null>(null)

  const openSettings = () => { chrome.runtime.openOptionsPage(); window.close() }
  const openReadLater = () => { void chrome.tabs.create({ url: chrome.runtime.getURL('saved/index.html') }); window.close() }

  const savePage = async () => {
    setSaving(true)
    setSaveResult(null)
    try {
      const res: SavePageResponse = await chrome.runtime.sendMessage({ type: 'SAVE_PAGE' })
      setSaveResult(res.ok ? { ok: true, msg: res.message ?? '已保存' } : { ok: false, msg: res.error || '保存失败' })
    } catch (e) {
      setSaveResult({ ok: false, msg: e instanceof Error ? e.message : '保存失败' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="w-[240px] bg-white p-3 text-[#111827]">
      <button
        onClick={savePage}
        disabled={saving}
        className="mb-2 w-full rounded-lg bg-[#2563EB] px-3 py-2 text-[13px] font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-60"
      >
        {saving ? '保存中…' : '保存正文'}
      </button>
      <button
        onClick={openReadLater}
        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-[13px] font-medium hover:bg-gray-50"
      >
        稍后阅读
      </button>

      {saveResult && (
        <div
          className={`mt-2 break-all rounded-lg px-3 py-2 text-xs ${
            saveResult.ok
              ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {saveResult.msg}
        </div>
      )}

      <div className="mt-2 flex">
        <button
          onClick={openSettings}
          className="rounded-md px-1.5 py-1 text-[15px] leading-none text-gray-500 hover:bg-gray-100 hover:text-gray-800"
          title="设置"
          aria-label="设置"
        >
          ⚙
        </button>
      </div>
    </div>
  )
}
