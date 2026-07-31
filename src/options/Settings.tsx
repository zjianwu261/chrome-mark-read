import { useEffect, useState } from 'react'
import { getSettings, saveSettings } from '../shared/storage'
import type { ProviderId, Settings as SettingsType } from '../shared/types'
import { DEEPSEEK_BASE_URL, DEEPSEEK_MODELS } from '../ai/deepseek'
import { OPENAI_BASE_URL, OPENAI_MODELS } from '../ai/openai'
import { OLLAMA_BASE_URL, OLLAMA_MODELS } from '../ai/ollama'

const PROVIDERS: { id: ProviderId; name: string; desc: string; models: string[]; defaultModel: string }[] = [
  { id: 'deepseek', name: 'DeepSeek', desc: '高性价比云端模型', models: DEEPSEEK_MODELS, defaultModel: 'deepseek-chat' },
  { id: 'openai', name: 'OpenAI', desc: 'GPT 系列云端模型', models: OPENAI_MODELS, defaultModel: 'gpt-4.1' },
  { id: 'ollama', name: 'Ollama', desc: '本地运行，隐私友好', models: OLLAMA_MODELS, defaultModel: 'deepseek-r1' },
]

const DEFAULT_BASE_URL: Record<ProviderId, string> = {
  deepseek: DEEPSEEK_BASE_URL,
  openai: OPENAI_BASE_URL,
  ollama: OLLAMA_BASE_URL,
}

export function Settings() {
  const [settings, setSettings] = useState<SettingsType | null>(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    getSettings().then(setSettings)
  }, [])

  if (!settings) {
    return <div className="p-10 text-center text-sm text-gray-400">加载中…</div>
  }

  const current = PROVIDERS.find((p) => p.id === settings.provider)!

  const update = (patch: Partial<SettingsType>) => {
    setSettings({ ...settings, ...patch })
    setSaved(false)
  }

  const switchProvider = (id: ProviderId) => {
    const p = PROVIDERS.find((x) => x.id === id)!
    update({
      provider: id,
      model: p.models.includes(settings.model) ? settings.model : p.defaultModel,
      baseUrl: id === 'ollama' ? settings.baseUrl || OLLAMA_BASE_URL : settings.baseUrl,
    })
  }

  const onSave = async () => {
    await saveSettings({ ...settings, model: settings.model.trim() })
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  return (
    <div className="min-h-screen bg-[#F6F7F9] py-10 text-[#111827]">
      <div className="mx-auto max-w-[560px] px-4">
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2563EB] text-lg font-bold text-white">
            I
          </span>
          <div>
            <h1 className="text-xl font-semibold">InstaExplain 设置</h1>
            <p className="text-[13px] text-gray-500">选择你的 AI 模型服务，配置保存后即刻生效</p>
          </div>
        </div>

        {/* Provider */}
        <section className="mb-4 rounded-2xl border border-gray-200 bg-white p-5">
          <h2 className="mb-3 text-sm font-semibold">模型服务</h2>
          <div className="grid grid-cols-3 gap-3">
            {PROVIDERS.map((p) => (
              <button
                key={p.id}
                onClick={() => switchProvider(p.id)}
                className={`rounded-xl border-2 p-3 text-left transition ${
                  settings.provider === p.id
                    ? 'border-[#2563EB] bg-[#EFF4FE]'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="text-sm font-semibold">{p.name}</div>
                <div className="mt-0.5 text-xs text-gray-500">{p.desc}</div>
              </button>
            ))}
          </div>
        </section>

        {/* API Key */}
        {settings.provider !== 'ollama' && (
          <section className="mb-4 rounded-2xl border border-gray-200 bg-white p-5">
            <h2 className="mb-1 text-sm font-semibold">API Key</h2>
            {settings.provider === 'deepseek' && (
              <p className="mb-3 text-xs text-gray-500">
                在{' '}
                <a
                  href="https://platform.deepseek.com/"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#2563EB] hover:underline"
                >
                  platform.deepseek.com
                </a>{' '}
                创建 API Key
              </p>
            )}
            {settings.provider === 'openai' && (
              <p className="mb-3 text-xs text-gray-500">
                在{' '}
                <a
                  href="https://platform.openai.com/api-keys"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#2563EB] hover:underline"
                >
                  platform.openai.com
                </a>{' '}
                创建 API Key
              </p>
            )}
            <input
              type="password"
              value={settings.apiKey}
              onChange={(e) => update({ apiKey: e.target.value.trim() })}
              placeholder="sk-..."
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#2563EB]"
            />
          </section>
        )}

        {/* Model */}
        <section className="mb-4 rounded-2xl border border-gray-200 bg-white p-5">
          <h2 className="mb-3 text-sm font-semibold">模型</h2>
          <input
            list="ie-model-options"
            value={settings.model}
            onChange={(e) => update({ model: e.target.value })}
            placeholder={current.defaultModel}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#2563EB]"
          />
          <datalist id="ie-model-options">
            {current.models.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
          <p className="mt-2 text-xs text-gray-400">可选择推荐模型，也可以直接输入自定义模型名</p>
        </section>

        {/* Base URL (Ollama) */}
        {settings.provider === 'ollama' && (
          <section className="mb-4 rounded-2xl border border-gray-200 bg-white p-5">
            <h2 className="mb-3 text-sm font-semibold">Ollama 地址</h2>
            <input
              type="text"
              value={settings.baseUrl ?? ''}
              onChange={(e) => update({ baseUrl: e.target.value.trim() })}
              placeholder={DEFAULT_BASE_URL.ollama}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#2563EB]"
            />
            <p className="mt-2 text-xs text-gray-400">
              本地默认 {OLLAMA_BASE_URL}，远程 Ollama 服务也可以填这里
            </p>
          </section>
        )}

        {/* Temperature */}
        <section className="mb-6 rounded-2xl border border-gray-200 bg-white p-5">
          <h2 className="mb-3 text-sm font-semibold">
            Temperature <span className="ml-1 font-normal text-gray-500">{settings.temperature.toFixed(1)}</span>
          </h2>
          <input
            type="range"
            min={0}
            max={2}
            step={0.1}
            value={settings.temperature}
            onChange={(e) => update({ temperature: Number(e.target.value) })}
            className="w-full accent-[#2563EB]"
          />
          <div className="mt-1 flex justify-between text-xs text-gray-400">
            <span>0 · 严谨</span>
            <span>2 · 发散</span>
          </div>
        </section>

        <div className="flex items-center gap-3">
          <button
            onClick={onSave}
            className="rounded-lg bg-[#2563EB] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#1D4ED8]"
          >
            保存设置
          </button>
          {saved && <span className="text-sm text-emerald-600">已保存 ✓</span>}
        </div>
      </div>
    </div>
  )
}
