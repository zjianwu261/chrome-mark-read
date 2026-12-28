import { useState } from 'react'
import { DEEPSEEK_MODELS } from '../ai/deepseek'
import { OPENAI_MODELS } from '../ai/openai'
import { DEFAULT_AI, loadAi, saveAi, type AiPrefs } from './ai'
import { activeProvider, activeProviderLabel, currentEmail, getCustomClientId, redirectUri, setCustomClientId } from './google'
import { APP_VERSION } from './version'

/** 划词解释 needs a model: provider, key and model live only on this phone. */
export function AiSettings({ onClose, onSignOut }: { onClose: () => void; onSignOut: () => void }) {
  const [p, setP] = useState<AiPrefs>(loadAi)
  const [clientId, setClientId] = useState(getCustomClientId)
  const [clientSaved, setClientSaved] = useState(false)
  const email = currentEmail()
  const models = p.provider === 'deepseek' ? DEEPSEEK_MODELS : p.provider === 'openai' ? OPENAI_MODELS : []
  const field = 'w-full rounded-xl bg-gray-100 px-3 py-2 text-[16px] outline-none'
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-white text-gray-900">
      <div className="mx-auto max-w-md px-4 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-[calc(env(safe-area-inset-top)+12px)]">
        <div className="mb-4 flex items-center">
          <h1 className="flex-1 text-lg font-semibold">设置 · 划词解释 <span className="text-xs font-normal text-gray-400">MarkRead {APP_VERSION}</span></h1>
          <button onClick={onClose} className="px-2 py-1 text-[15px] text-gray-500">取消</button>
        </div>
        <label className="mb-1 block text-sm text-gray-500">模型服务</label>
        <div className="mb-4 flex gap-2">
          {(['deepseek', 'openai', 'ollama'] as const).map((id) => (
            <button key={id} onClick={() => setP({ ...p, provider: id, model: '' })}
              className={`flex-1 rounded-xl border px-3 py-2 text-sm ${p.provider === id ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]' : 'border-gray-200'}`}>
              {id === 'deepseek' ? 'DeepSeek' : id === 'openai' ? 'OpenAI' : 'Ollama'}
            </button>
          ))}
        </div>
        {p.provider !== 'ollama' && <>
          <label className="mb-1 block text-sm text-gray-500">API Key</label>
          <input className={field + ' mb-4'} type="password" autoComplete="off" value={p.apiKey} onChange={(e) => setP({ ...p, apiKey: e.target.value })} placeholder="sk-…" />
        </>}
        <label className="mb-1 block text-sm text-gray-500">模型</label>
        <input className={field + ' mb-1'} list="mr-models" value={p.model} onChange={(e) => setP({ ...p, model: e.target.value })} placeholder={models[0] ?? 'llama3'} />
        <datalist id="mr-models">{models.map((m) => <option key={m} value={m} />)}</datalist>
        <p className="mb-4 text-xs text-gray-400">留空用默认：{models[0] ?? '见 Ollama'}</p>
        <label className="mb-1 block text-sm text-gray-500">Base URL（可选）</label>
        <input className={field + ' mb-1'} value={p.baseUrl} onChange={(e) => setP({ ...p, baseUrl: e.target.value })} placeholder={p.provider === 'ollama' ? 'http://电脑IP:11434' : '留空用官方地址'} />
        {p.provider === 'ollama' && <p className="mb-4 text-xs text-gray-400">手机上的网页只能访问 https 地址；Ollama 需要放在 https 反向代理后面，并允许跨域（OLLAMA_ORIGINS）。</p>}
        <p className="mb-6 mt-3 text-xs text-gray-400">这些设置只存在这台手机上，不会同步，也不会上传到 Drive。Key 只会发给你选的模型服务商。</p>
        <button onClick={() => { saveAi(p); onClose() }} className="w-full rounded-xl bg-[#2563EB] px-4 py-3 font-medium text-white">保存</button>
        {p !== DEFAULT_AI && p.apiKey && <button onClick={() => { const d = { ...DEFAULT_AI }; setP(d); saveAi(d) }} className="mt-3 w-full py-2 text-sm text-red-600">清除 Key</button>}
        <div className="mt-8 space-y-3 border-t border-gray-100 pt-3">
          {email && <p className="text-center text-xs text-gray-400">当前同步（{activeProviderLabel()}）：{email}</p>}
          <button onClick={() => { if (confirm('退出当前云同步账号？切换到其他账号或网盘时，这台设备的旧缓存会自动清理。')) onSignOut() }} className="w-full py-2 text-sm text-gray-500">退出 / 切换同步账号</button>
          {activeProvider() === 'google' && (
            <details className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-600">
              <summary className="cursor-pointer select-none font-medium text-gray-700">
                高级：自定义 Google Client ID{clientId ? '（已启用）' : '（可选）'}
              </summary>
              <p className="mt-2 leading-relaxed text-gray-500">
                留空使用默认配置；若使用自己的 Google Cloud 项目，把下方地址加到「已获授权的重定向 URI」并填入 Web Client ID（与电脑插件同一项目）：
              </p>
              <code className="mt-1.5 block break-all rounded border border-gray-200 bg-white px-2 py-1 text-[11px] text-gray-700">{redirectUri()}</code>
              <div className="mt-2 flex gap-2">
                <input type="text" value={clientId} onChange={(e) => { setClientId(e.target.value); setClientSaved(false) }}
                  placeholder="xxx.apps.googleusercontent.com（留空默认）"
                  className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#2563EB]" />
                <button type="button" onClick={() => { setCustomClientId(clientId); setClientId(getCustomClientId()); setClientSaved(true); setTimeout(() => setClientSaved(false), 2000) }}
                  className="shrink-0 rounded-lg bg-[#2563EB] px-3 py-1.5 text-white">保存</button>
              </div>
              {clientSaved && <p className="mt-1 text-emerald-600">已保存 ✓（重新登录后生效）</p>}
            </details>
          )}
        </div>
      </div>
    </div>
  )
}
