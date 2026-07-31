import { useEffect, useState } from 'react'
import { getSettings } from '../shared/storage'
import type { Settings } from '../shared/types'

const PROVIDER_LABEL: Record<Settings['provider'], string> = {
  deepseek: 'DeepSeek',
  openai: 'OpenAI',
  ollama: 'Ollama',
}

export function App() {
  const [settings, setSettings] = useState<Settings | null>(null)

  useEffect(() => {
    getSettings().then(setSettings)
  }, [])

  const openSidePanel = async () => {
    const win = await chrome.windows.getCurrent()
    if (win.id != null) await chrome.sidePanel.open({ windowId: win.id })
    window.close()
  }

  const openSettings = () => chrome.runtime.openOptionsPage()

  const needsKey = settings && settings.provider !== 'ollama' && !settings.apiKey

  return (
    <div className="w-[300px] bg-white p-4 text-[#111827]">
      <div className="mb-3 flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#2563EB] text-sm font-bold text-white">
          I
        </span>
        <span className="text-base font-semibold">InstaExplain</span>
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
          还没有配置 API Key，先到设置页填写后才能在网页里提问。
        </div>
      )}

      <div className="flex gap-2">
        <button
          onClick={openSidePanel}
          className="flex-1 rounded-lg bg-[#2563EB] px-3 py-2 text-[13px] font-medium text-white hover:bg-[#1D4ED8]"
        >
          打开侧边栏
        </button>
        <button
          onClick={openSettings}
          className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-[13px] font-medium hover:bg-gray-50"
        >
          设置
        </button>
      </div>

      <p className="mt-3 text-center text-xs text-gray-400">
        在任意网页选中文字，即可解释 / 翻译 / 总结
      </p>
    </div>
  )
}
