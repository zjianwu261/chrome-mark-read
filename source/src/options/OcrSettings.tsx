import { useEffect, useState } from 'react'
import {
  MINERU_BASE,
  MINERU_MODELS,
  MISTRAL_OCR_BASE,
  MISTRAL_OCR_MODEL,
  OCR_CONFIG_KEY,
  loadOcrConfig,
  ocrProviderLabel,
  saveOcrConfig,
  type OcrConfig,
  type OcrProvider,
} from '../shared/ocr'

/** PDF 高还原 OCR 配置（Mistral OCR / MinerU API 二选一，凭据仅存本机 chrome.storage.local）。 */
export function OcrSettings() {
  const [provider, setProvider] = useState<OcrProvider>('mistral')
  const [apiKey, setApiKey] = useState('')
  const [model, setModel] = useState('')
  const [baseUrl, setBaseUrl] = useState('')
  const [savedCfg, setSavedCfg] = useState<OcrConfig>()
  const [status, setStatus] = useState('')

  useEffect(() => {
    const sync = async () => {
      const cfg = await loadOcrConfig()
      setSavedCfg(cfg)
      if (cfg) {
        setProvider(cfg.provider)
        setApiKey(cfg.apiKey)
        setModel(cfg.model ?? '')
        setBaseUrl(cfg.baseUrl ?? '')
      }
    }
    void sync()
    const onChanged = (c: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && c[OCR_CONFIG_KEY]) void sync()
    }
    chrome.storage.onChanged.addListener(onChanged)
    return () => chrome.storage.onChanged.removeListener(onChanged)
  }, [])

  const switchProvider = (next: OcrProvider) => {
    setProvider(next)
    setModel('')
    setBaseUrl('')
    setStatus('')
  }

  const save = async () => {
    if (!apiKey.trim()) {
      setStatus('请先填入 API Key / Token')
      return
    }
    await saveOcrConfig({ provider, apiKey: apiKey.trim(), model: model.trim() || undefined, baseUrl: baseUrl.trim() || undefined })
    setStatus(`已保存 ${ocrProviderLabel(provider)} 配置`)
    setTimeout(() => setStatus(''), 2500)
  }

  const clear = async () => {
    await saveOcrConfig(undefined)
    setApiKey('')
    setModel('')
    setBaseUrl('')
    setStatus('已清除 OCR 配置')
    setTimeout(() => setStatus(''), 2500)
  }

  return (
    <section className="mb-4 rounded-2xl border border-gray-200 bg-white p-5" data-ocr-settings>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">PDF 高还原转网页（OCR）</h2>
        <span className={`rounded-full px-2.5 py-0.5 text-xs ${savedCfg ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>
          {savedCfg ? `已配置 ${ocrProviderLabel(savedCfg.provider)}` : '未配置'}
        </span>
      </div>
      <p className="mb-3 text-xs leading-relaxed text-gray-500">
        将外部 PDF（含扫描版、双栏论文、英文期刊）高还原转成 HTML 文章，完整保留高清插图、表格与数学公式（原生 MathML），导入后即可直接一键标注英文重点词汇。凭据仅保存在本机。
      </p>

      <div className="mb-3 grid grid-cols-2 gap-2.5">
        {([
          ['mistral', 'Mistral OCR', '速度快、单次直出图文公式（console.mistral.ai）'],
          ['mineru', 'MinerU 官方 API', '学术论文 / 复杂表格公式极强（mineru.net）'],
        ] as const).map(([id, name, desc]) => (
          <button key={id} type="button" onClick={() => switchProvider(id)}
            className={`rounded-xl border-2 p-3 text-left transition ${provider === id ? 'border-[#2563EB] bg-[#EFF4FE]' : 'border-gray-200 hover:border-gray-300'}`}>
            <div className="text-sm font-semibold">{name}</div>
            <div className="mt-0.5 text-xs text-gray-500">{desc}</div>
          </button>
        ))}
      </div>

      <div className="space-y-2.5">
        <div>
          <label className="mb-1 block text-xs text-gray-500">
            {provider === 'mineru' ? 'MinerU API Token（在 mineru.net 官网 → API 管理申请）' : 'Mistral API Key（在 console.mistral.ai → API Keys 申请）'}
          </label>
          <input type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)}
            placeholder={provider === 'mineru' ? '粘贴 MinerU Bearer Token' : '粘贴 Mistral API Key'}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#2563EB]" />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="mb-1 block text-xs text-gray-500">模型版本（可选）</label>
            {provider === 'mineru' ? (
              <select value={model || 'vlm'} onChange={(e) => setModel(e.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#2563EB]">
                {MINERU_MODELS.map((m) => (
                  <option key={m} value={m}>{m === 'vlm' ? 'vlm（高精度视觉，推荐）' : 'pipeline（经典版面）'}</option>
                ))}
              </select>
            ) : (
              <input type="text" value={model} onChange={(e) => setModel(e.target.value)}
                placeholder={MISTRAL_OCR_MODEL}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#2563EB]" />
            )}
          </div>
          <div>
            <label className="mb-1 block text-xs text-gray-500">自定义接口地址（可选）</label>
            <input type="text" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)}
              placeholder={provider === 'mineru' ? MINERU_BASE : MISTRAL_OCR_BASE}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#2563EB]" />
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button type="button" onClick={() => void save()}
            className="rounded-lg bg-[#2563EB] px-4 py-1.5 text-sm font-medium text-white hover:bg-[#1D4ED8]">
            保存 OCR 配置
          </button>
          {savedCfg && (
            <button type="button" onClick={() => void clear()}
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-50">
              清除
            </button>
          )}
          {status && <span className="text-xs text-emerald-600">{status}</span>}
        </div>
      </div>
    </section>
  )
}
