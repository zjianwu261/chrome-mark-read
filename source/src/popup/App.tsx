import { useEffect, useRef, useState } from 'react'
import { getSettings } from '../shared/storage'
import type { Settings } from '../shared/types'
import type { SavePageResponse } from '../shared/messages'

const PROVIDER_LABEL: Record<Settings['provider'], string> = {
  deepseek: 'DeepSeek',
  openai: 'OpenAI',
  ollama: 'Ollama',
}

export function App() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveResult, setSaveResult] = useState<{ ok: boolean; msg: string } | null>(null)

  const windowId = useRef<number>()

  useEffect(() => {
    getSettings().then(setSettings)
    void chrome.windows.getCurrent().then((w) => { windowId.current = w.id })
  }, [])

  const openSettings = () => chrome.runtime.openOptionsPage()
  const openSavedPages = () => chrome.tabs.create({ url: chrome.runtime.getURL('saved/index.html') })
  const openReader = () => {
    if (windowId.current == null) return
    void chrome.sidePanel.open({ windowId: windowId.current }).then(() => window.close())
  }

  const savePage = async () => {
    setSaving(true)
    setSaveResult(null)
    try {
      const res: SavePageResponse = await chrome.runtime.sendMessage({ type: 'SAVE_PAGE' })
      if (res.ok) {
        setSaveResult({ ok: true, msg: res.message ?? '已保存' })
      } else {
        setSaveResult({ ok: false, msg: res.error || '保存失败' })
      }
    } catch (e) {
      setSaveResult({ ok: false, msg: e instanceof Error ? e.message : '保存失败' })
    } finally {
      setSaving(false)
    }
  }

  const needsKey = settings && settings.provider !== 'ollama' && !settings.apiKey

  return (
    <div className="w-[300px] bg-white p-4 text-[#111827]">
      <div className="mb-3 flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#2563EB] text-sm font-bold text-white">
          I
        </span>
        <span className="text-base font-semibold">MarkRead</span>
      </div>

      <div className="mb-3 rounded-xl border border-gray-200 bg-gray-50 p-3 text-[13px] leading-relaxed">
        {settings ? (
          <>
            <div className="flex justify-between">
              <span className="text-gray-500">模型服务</span>
              <span className="font-medium">{PROVIDER_LABEL[settings.provider]}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">模型</span>
              <span className="font-medium">{settings.model || '未设置'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">API Key</span>
              {settings.provider === 'ollama' ? (
                <span className="text-gray-400">本地模型，无需 Key</span>
              ) : settings.apiKey ? (
                <span className="text-emerald-600">已配置 ✓</span>
              ) : (
                <span className="text-red-500">未配置</span>
              )}
            </div>
          </>
        ) : (
          <span className="text-gray-400">加载中…</span>
        )}
      </div>

      {needsKey && (
        <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
          还没有配置 API Key，请先到设置页填写后再使用。
        </div>
      )}

      <button
        onClick={openReader}
        className="mb-2 w-full rounded-lg bg-[#111827] px-3 py-2 text-[13px] font-medium text-white hover:bg-[#374151]"
      >
        阅读模式（侧边栏）
      </button>

      <div className="mb-2 flex gap-2">
        <button
          onClick={savePage}
          disabled={saving}
          className="flex-1 rounded-lg bg-[#2563EB] px-3 py-2 text-[13px] font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-60"
        >
          {saving ? '保存中…' : '保存正文'}
        </button>
        <button
          onClick={openSavedPages}
          className="rounded-lg border border-gray-300 px-3 py-2 text-[13px] font-medium hover:bg-gray-50"
          title="查看已保存的页面"
        >
          管理
        </button>
      </div>

      {saveResult && (
        <div
          className={`mb-2 rounded-lg px-3 py-2 text-xs ${
            saveResult.ok
              ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {saveResult.msg}
        </div>
      )}

      <button
        onClick={openSettings}
        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-[13px] font-medium hover:bg-gray-50"
      >
        打开设置
      </button>

      <p className="mt-3 text-center text-xs text-gray-400">
        在任意网页选中文字，即可解释 / 翻译 / 总结 / 追问
      </p>
    </div>
  )
}
