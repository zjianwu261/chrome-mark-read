import { openSavedPages } from '../shared/openSaved'
import { useEffect, useState } from 'react'
import type { SavePageResponse, SavedPageEntry } from '../shared/messages'
import { findSamePage, listPages } from '../shared/pages'
import type { DriveState } from '../background/drive'

export function App() {
  const [saving, setSaving] = useState(false)
  const [saveResult, setSaveResult] = useState<{ ok: boolean; msg: string; existed?: boolean } | null>(null)
  /** This tab's page is already in 稍后阅读 (saving again only refreshes it). */
  const [already, setAlready] = useState<SavedPageEntry>()
  useEffect(() => {
    void (async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
      if (tab?.url && /^https?:/.test(tab.url)) setAlready(findSamePage(await listPages(), tab.url))
    })().catch(() => {})
  }, [])
  const [offline, setOffline] = useState(false)
  const [connecting, setConnecting] = useState(false)

  const connectDrive = async () => {
    setConnecting(true)
    try {
      const st: DriveState = await chrome.runtime.sendMessage({ type: 'DRIVE_CONNECT' })
      if (st?.connected) { setOffline(false); setSaveResult({ ok: true, msg: '已连接 Google Drive，正文已开始上传' }) }
      else setSaveResult({ ok: false, msg: st?.lastError || '没有完成授权' })
    } finally {
      setConnecting(false)
    }
  }

  const openReadLater = () => { void openSavedPages().finally(() => window.close()) }
  /** Shortcut actually bound to each command (users can change them in chrome://extensions/shortcuts). */
  const [keys, setKeys] = useState<Record<string, string>>({})
  useEffect(() => {
    chrome.commands.getAll().then((all) =>
      setKeys(Object.fromEntries(all.map((c) => [c.name ?? '', c.shortcut ?? '']))),
    ).catch(() => {})
  }, [])
  const keyHint = (name: string, light = false) => keys[name]
    ? <span className={`ml-2 text-[11px] font-normal ${light ? 'text-blue-100' : 'text-gray-400'}`}>{keys[name]}</span>
    : null

  const savePage = async () => {
    setSaving(true)
    setSaveResult(null)
    try {
      const res: SavePageResponse = await chrome.runtime.sendMessage({ type: 'SAVE_PAGE' })
      setSaveResult(res.ok ? { ok: true, existed: !!res.existed, msg: res.message ?? '已保存' } : { ok: false, msg: res.error || '保存失败' })
      setOffline(res.ok && res.status === 'offline')
    } catch (e) {
      setSaveResult({ ok: false, msg: e instanceof Error ? e.message : '保存失败' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="w-[240px] bg-white p-3 text-[#111827]">
      {already && !saveResult && (
        <div className="mb-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-700">
          这页已经在稍后阅读里（{new Date(already.savedAt).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })} 保存{already.archived ? '，已归档' : ''}）。再保存不会重复添加，只更新内容。
        </div>
      )}
      <button
        onClick={savePage}
        disabled={saving}
        className="mb-2 w-full rounded-lg bg-[#2563EB] px-3 py-2 text-[13px] font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-60"
      >
        {saving ? '保存中…' : already && !saveResult ? '更新正文' : '保存正文'}{keyHint('save-page', true)}
      </button>
      <button
        onClick={openReadLater}
        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-[13px] font-medium hover:bg-gray-50"
      >
        稍后阅读{keyHint('open-saved')}
      </button>
      <button
        onClick={() => { void chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }); window.close() }}
        className="mt-1.5 w-full text-center text-[11px] text-gray-400 hover:text-[#2563EB]"
        title="在 Chrome 的扩展快捷键页面里修改"
      >
        {keys['save-page'] || keys['open-saved'] ? '修改快捷键' : '设置快捷键'}
      </button>

      {saveResult && (
        <div
          className={`mt-2 break-all rounded-lg px-3 py-2 text-xs ${
            saveResult.ok && saveResult.existed
              ? 'border border-blue-200 bg-blue-50 text-blue-700'
              : saveResult.ok
              ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {saveResult.msg}
        </div>
      )}

      {offline && (
        <button onClick={() => void connectDrive()} disabled={connecting}
          className="mt-2 w-full rounded-lg border border-[#2563EB] px-3 py-1.5 text-[12px] font-medium text-[#2563EB] hover:bg-blue-50 disabled:opacity-60">
          {connecting ? '连接中…' : '连接 Google Drive，以后自动上传'}
        </button>
      )}

    </div>
  )
}
