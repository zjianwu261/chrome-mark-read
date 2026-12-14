import { useEffect, useState } from 'react'
import { getSettings, saveSettings } from '../shared/storage'
import type { ProviderId, PromptAction, Settings as SettingsType } from '../shared/types'
import { defaultActions } from '../prompts'
import { DEEPSEEK_BASE_URL, DEEPSEEK_MODELS } from '../ai/deepseek'
import { OPENAI_BASE_URL, OPENAI_MODELS } from '../ai/openai'
import { OLLAMA_BASE_URL, OLLAMA_MODELS } from '../ai/ollama'

const PROVIDERS: { id: ProviderId; name: string; desc: string; models: string[]; defaultModel: string }[] = [
  { id: 'deepseek', name: 'DeepSeek', desc: '高性价比云端模型', models: DEEPSEEK_MODELS, defaultModel: 'deepseek-v4-flash' },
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
  const [expanded, setExpanded] = useState<number | null>(null)
  const [drive, setDrive] = useState<{ connected: boolean; status: string; lastSync?: string; lastError?: string }>({ connected: false, status: '未连接' })
  const [driveBusy, setDriveBusy] = useState(false)

  useEffect(() => {
    const show = (s?: typeof drive) => s && setDrive(s)
    void chrome.storage.local.get('driveState').then((d) => show(d.driveState))
    const listener = (c: Record<string, chrome.storage.StorageChange>, area: string) => { if (area === 'local' && c.driveState) show(c.driveState.newValue) }
    chrome.storage.onChanged.addListener(listener)
    return () => chrome.storage.onChanged.removeListener(listener)
  }, [])
  const driveCall = async (type: 'DRIVE_CONNECT' | 'DRIVE_DISCONNECT' | 'DRIVE_SYNC_NOW') => {
    setDriveBusy(true)
    try { setDrive(await chrome.runtime.sendMessage({ type })) } finally { setDriveBusy(false) }
  }

  useEffect(() => {
    getSettings().then(setSettings)
  }, [])

  if (!settings) {
    return <div className="p-10 text-center text-sm text-gray-400">加载中…</div>
  }

  const current = PROVIDERS.find((p) => p.id === settings.provider)!

  const [anki, setAnki] = useState<{ busy?: boolean; ok?: boolean; message?: string; decks?: string[]; models?: string[] }>({})
  const testAnki = async () => {
    setAnki((x) => ({ ...x, busy: true, message: undefined }))
    const r = await chrome.runtime.sendMessage({ type: 'ANKI_TEST' }).catch((e: unknown) => ({ ok: false, error: String(e) }))
    setAnki({ ok: !!r?.ok, message: r?.ok ? `已连接 Anki（${r.decks?.length ?? 0} 个牌组）` : r?.error ?? '连接失败', decks: r?.decks, models: r?.models })
  }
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

  // ---- toolbar action editing ----
  const patchAction = (i: number, patch: Partial<PromptAction>) => {
    // Touching the wording opts this action out of future built-in updates;
    // just showing/hiding it does not.
    const marksEdited = 'label' in patch || 'prompt' in patch || 'mode' in patch
    const next = settings.actions.map((a, idx) =>
      idx === i ? { ...a, ...patch, ...(marksEdited ? { edited: true } : null) } : a,
    )
    update({ actions: next })
  }

  const moveAction = (i: number, dir: -1 | 1) => {
    const j = i + dir
    if (j < 0 || j >= settings.actions.length) return
    const next = [...settings.actions]
    ;[next[i], next[j]] = [next[j], next[i]]
    update({ actions: next })
  }

  const removeAction = (i: number) => {
    update({ actions: settings.actions.filter((_, idx) => idx !== i) })
    if (expanded === i) setExpanded(null)
  }

  const addAction = () => {
    const action: PromptAction = {
      id: `custom-${Date.now().toString(36)}`,
      label: '新按钮',
      mode: 'run',
      enabled: true,
      prompt: '请针对下面的内容作答：\n\n{{text}}\n\n【上下文】\n{{context}}',
    }
    update({ actions: [...settings.actions, action] })
    setExpanded(settings.actions.length)
  }

  const resetActions = () => {
    update({ actions: defaultActions() })
    setExpanded(null)
  }

  return (
    <div className="min-h-screen bg-[#F6F7F9] py-10 text-[#111827]">
      <div className="mx-auto max-w-[560px] px-4">
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2563EB] text-lg font-bold text-white">
            I
          </span>
          <div>
            <h1 className="text-xl font-semibold">MarkRead 设置</h1>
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

        {/* Lookup history + Google Drive sync */}
        <section className="mb-6 rounded-2xl border border-gray-200 bg-white p-5">
          <h2 className="mb-3 text-sm font-semibold">查询记录与 Google Drive 同步</h2>
          <label className="mb-4 flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-[#2563EB]" checked={settings.autoSaveHistory !== false}
              onChange={(e) => update({ autoSaveHistory: e.target.checked })} />
            自动保存查询记录（词典结果和 AI 解释，不会高亮网页）
          </label>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded-lg bg-gray-100 px-3 py-1.5">Google Drive：{drive.status}</span>
            {drive.connected ? (
              <>
                <button disabled={driveBusy} onClick={() => driveCall('DRIVE_SYNC_NOW')} className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-white hover:bg-[#1D4ED8] disabled:opacity-50">立即同步</button>
                <button disabled={driveBusy} onClick={() => driveCall('DRIVE_DISCONNECT')} className="rounded-lg border border-gray-300 px-3 py-1.5 hover:bg-gray-50">断开</button>
              </>
            ) : (
              <button disabled={driveBusy} onClick={() => driveCall('DRIVE_CONNECT')} className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-white hover:bg-[#1D4ED8] disabled:opacity-50">连接 Google Drive</button>
            )}
            {drive.lastSync && <span className="text-xs text-gray-500">上次同步：{new Date(drive.lastSync).toLocaleString('zh-CN')}</span>}
          </div>
          {drive.lastError && <p className="mt-2 text-xs text-red-600">{drive.lastError}</p>}
          <p className="mt-3 text-xs text-gray-400">
            保存的正文（<code>MarkRead/pages</code>）、查询记录和带笔记/解释的高亮都存放在你自己 Google Drive 的 <code>MarkRead</code> 文件夹（只能访问本扩展创建的文件，占用你的免费 15 GB）。
            每 15 分钟、改动后约 20 秒、启动时以及点「立即同步」时同步；未连接时保存的正文会先暂存在本机，连接后自动上传。
          </p>
        </section>

        {/* Anki */}
        <section className="mb-6 rounded-2xl border border-gray-200 bg-white p-5">
          <h2 className="mb-1 text-sm font-semibold">Anki</h2>
          <p className="mb-3 text-xs leading-relaxed text-gray-500">
            划词工具栏上的「Anki」按钮会高亮选中文字，并在 Anki 里新建一张卡片：正面是选中的文字；背面是释义（单个英文单词查词典，其他内容用「解释」的提示词问 AI）、原文句子和来源链接。
            需要电脑上开着 Anki，并安装 <a className="text-[#2563EB] hover:underline" href="https://ankiweb.net/shared/info/2055492159" target="_blank" rel="noreferrer">AnkiConnect</a> 插件（插件代码 <code className="rounded bg-gray-100 px-1">2055492159</code>）。第一次使用时 Anki 会弹窗询问是否允许，点「是」。
          </p>
          <div className="mb-2 grid grid-cols-[72px_1fr] items-center gap-2 text-sm">
            <label className="text-gray-600">牌组</label>
            <input list="ie-anki-decks" value={settings.ankiDeck ?? ''} onChange={(e) => update({ ankiDeck: e.target.value })}
              placeholder="MarkRead（不存在会自动创建）"
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm outline-none focus:border-[#2563EB]" />
            <label className="text-gray-600">笔记类型</label>
            <input list="ie-anki-models" value={settings.ankiModel ?? ''} onChange={(e) => update({ ankiModel: e.target.value })}
              placeholder="留空自动用「问答题 / Basic」"
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm outline-none focus:border-[#2563EB]" />
          </div>
          <datalist id="ie-anki-decks">{anki.decks?.map((d) => <option key={d} value={d} />)}</datalist>
          <datalist id="ie-anki-models">{anki.models?.map((m) => <option key={m} value={m} />)}</datalist>
          <div className="flex items-center gap-2 text-sm">
            <button disabled={anki.busy} onClick={() => void testAnki()}
              className="rounded-lg border border-gray-300 px-3 py-1.5 hover:bg-gray-50 disabled:opacity-50">
              {anki.busy ? '连接中…（如 Anki 弹窗请点「是」）' : '测试连接'}
            </button>
            {anki.message && <span className={`text-xs ${anki.ok ? 'text-emerald-600' : 'text-red-600'}`}>{anki.message}</span>}
          </div>
          <p className="mt-2 text-xs text-gray-400">笔记类型的第一个字段放正面、第二个字段放背面。卡片都带 <code>MarkRead</code> 标签；同一牌组里已有相同正面的卡片时不会重复添加。</p>
        </section>

        {/* Toolbar actions + prompts */}
        <section className="mb-6 rounded-2xl border border-gray-200 bg-white p-5">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="text-sm font-semibold">划词工具栏</h2>
            <button onClick={resetActions} className="text-xs text-gray-500 hover:text-[#2563EB]">
              恢复默认
            </button>
          </div>
          <p className="mb-3 text-xs text-gray-500">
            自定义划词后弹出的按钮和它们的提示词。「词典」按钮直接查免费词典（dictionaryapi.dev，仅英文单词），
            不经过大模型。占位符：
            <code className="mx-1 rounded bg-gray-100 px-1 py-0.5 text-[11px]">{'{{text}}'}</code>
            选中文字、
            <code className="mx-1 rounded bg-gray-100 px-1 py-0.5 text-[11px]">{'{{context}}'}</code>
            所在段落（取不到上下文时，含该占位符的整个段落会自动省略）。
          </p>

          <div className="space-y-2">
            {settings.actions.map((a, i) => (
              <div key={a.id} className="rounded-xl border border-gray-200">
                <div className="flex items-center gap-2 p-2.5">
                  <input
                    type="checkbox"
                    checked={a.enabled}
                    onChange={(e) => patchAction(i, { enabled: e.target.checked })}
                    title={a.enabled ? '显示在工具栏' : '已隐藏'}
                    className="h-4 w-4 accent-[#2563EB]"
                  />
                  <input
                    value={a.label}
                    onChange={(e) => patchAction(i, { label: e.target.value })}
                    placeholder="按钮名称"
                    className="w-28 rounded-lg border border-gray-300 px-2 py-1 text-sm outline-none focus:border-[#2563EB]"
                  />
                  {a.kind === 'anki' ? (
                    <span
                      className="rounded-lg border border-dashed border-gray-300 px-2 py-1 text-xs text-gray-400"
                      title="高亮选中文字，并在 Anki 里新建一张卡片（设置见下方「Anki」一节）"
                    >
                      高亮 + 加入 Anki
                    </span>
                  ) : a.kind === 'dictionary' ? (
                    <span
                      className="rounded-lg border border-dashed border-gray-300 px-2 py-1 text-xs text-gray-400"
                      title="直接查免费词典，不走大模型、不需要 API Key"
                    >
                      查词典
                    </span>
                  ) : (
                    <select
                      value={a.mode}
                      onChange={(e) => patchAction(i, { mode: e.target.value as PromptAction['mode'] })}
                      className="rounded-lg border border-gray-300 px-2 py-1 text-xs outline-none focus:border-[#2563EB]"
                    >
                      <option value="run">直接生成</option>
                      <option value="chat">先问我</option>
                    </select>
                  )}

                  <span className="flex-1" />

                  <button
                    onClick={() => moveAction(i, -1)}
                    disabled={i === 0}
                    title="上移"
                    className="rounded px-1.5 py-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30 disabled:hover:bg-transparent"
                  >
                    ↑
                  </button>
                  <button
                    onClick={() => moveAction(i, 1)}
                    disabled={i === settings.actions.length - 1}
                    title="下移"
                    className="rounded px-1.5 py-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30 disabled:hover:bg-transparent"
                  >
                    ↓
                  </button>
                  {a.kind !== 'dictionary' && a.kind !== 'anki' && (
                    <button
                      onClick={() => setExpanded(expanded === i ? null : i)}
                      className="rounded px-2 py-0.5 text-xs text-[#2563EB] hover:bg-[#EFF4FE]"
                    >
                      {expanded === i ? '收起' : '提示词'}
                    </button>
                  )}
                  <button
                    onClick={() => removeAction(i)}
                    title="删除"
                    className="rounded px-1.5 py-0.5 text-gray-400 hover:bg-red-50 hover:text-red-500"
                  >
                    ✕
                  </button>
                </div>

                {expanded === i && (
                  <div className="border-t border-gray-100 p-2.5">
                    <textarea
                      value={a.prompt}
                      onChange={(e) => patchAction(i, { prompt: e.target.value })}
                      rows={10}
                      spellCheck={false}
                      placeholder={a.mode === 'chat' ? '作为对话的系统提示词，可留空' : '提示词模板'}
                      className="w-full resize-y rounded-lg border border-gray-300 p-2.5 font-mono text-xs leading-relaxed outline-none focus:border-[#2563EB]"
                    />
                    <p className="mt-1.5 text-xs text-gray-400">
                      {a.mode === 'chat'
                        ? '“先问我”：面板打开后不自动请求，这段作为系统提示词，等你输入问题。'
                        : '“直接生成”：点击按钮后立即把这段提示词发给模型并流式显示。'}
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>

          <button
            onClick={addAction}
            className="mt-3 w-full rounded-lg border border-dashed border-gray-300 py-2 text-sm text-gray-500 hover:border-[#2563EB] hover:text-[#2563EB]"
          >
            + 添加按钮
          </button>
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
