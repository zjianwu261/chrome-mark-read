import { useEffect, useState } from 'react'
import { getSettings, saveSettings } from '../shared/storage'
import type { ProviderId, PromptAction, Settings as SettingsType } from '../shared/types'
import { defaultActions } from '../prompts'
import { AnkiSettings } from './AnkiSettings'
import { BackupSection } from './BackupSection'
import { HistorySection } from './HistorySection'
import { ImportSection } from './ImportSection'
import { OcrSettings } from './OcrSettings'
import { DEEPSEEK_BASE_URL, DEEPSEEK_MODELS } from '../ai/deepseek'
import { OPENAI_BASE_URL, OPENAI_MODELS } from '../ai/openai'
import { OLLAMA_BASE_URL, OLLAMA_MODELS } from '../ai/ollama'
import { CUSTOM_CLIENT_ID_KEY, WEBDAV_CONFIG_KEY, providerLabel, type CloudProvider, type DriveState } from '../background/drive'
import { JIANGUOYUN_URL, type WebDavConfig } from '../shared/webdav'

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
  const [drive, setDrive] = useState<DriveState>({ connected: false, status: '未连接' })
  const [driveBusy, setDriveBusy] = useState(false)
  const [cloudTab, setCloudTab] = useState<CloudProvider>('google')
  const [davUrl, setDavUrl] = useState(JIANGUOYUN_URL)
  const [davUser, setDavUser] = useState('')
  const [davPass, setDavPass] = useState('')
  const [customClientId, setCustomClientId] = useState('')
  const [clientSaved, setClientSaved] = useState(false)
  const [copiedRedirect, setCopiedRedirect] = useState(false)
  const redirectUri = chrome.identity?.getRedirectURL?.() ?? ''

  useEffect(() => {
    const show = (s?: DriveState) => {
      if (!s) return
      setDrive(s)
      if (s.connected && s.provider) setCloudTab(s.provider)
    }
    void chrome.storage.local.get(['driveState', CUSTOM_CLIENT_ID_KEY, WEBDAV_CONFIG_KEY]).then((d) => {
      show(d.driveState)
      setCustomClientId(String(d[CUSTOM_CLIENT_ID_KEY] ?? ''))
      const dav = d[WEBDAV_CONFIG_KEY] as Partial<WebDavConfig> | undefined
      if (dav?.url) setDavUrl(dav.url)
      if (dav?.username) setDavUser(dav.username)
      if (dav?.password) setDavPass(dav.password)
    })
    const listener = (c: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && c.driveState) show(c.driveState.newValue)
      if (area === 'local' && c[CUSTOM_CLIENT_ID_KEY]) setCustomClientId(String(c[CUSTOM_CLIENT_ID_KEY].newValue ?? ''))
    }
    chrome.storage.onChanged.addListener(listener)
    return () => chrome.storage.onChanged.removeListener(listener)
  }, [])
  const driveCall = async (type: 'DRIVE_CONNECT' | 'WEBDAV_CONNECT' | 'DRIVE_DISCONNECT' | 'DRIVE_SYNC_NOW', extra?: object) => {
    setDriveBusy(true)
    try { setDrive(await chrome.runtime.sendMessage({ type, ...extra })) } finally { setDriveBusy(false) }
  }
  const saveClientId = async () => {
    const val = customClientId.trim()
    if (val) await chrome.storage.local.set({ [CUSTOM_CLIENT_ID_KEY]: val })
    else await chrome.storage.local.remove(CUSTOM_CLIENT_ID_KEY)
    setCustomClientId(val)
    setClientSaved(true)
    setTimeout(() => setClientSaved(false), 2500)
  }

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
            <h1 className="text-xl font-semibold">MarkRead 设置 <span className="text-xs font-normal text-gray-400">v{chrome.runtime.getManifest().version}</span></h1>
            <p className="text-[13px] text-gray-500">导入文件、模型服务、同步和工具栏；改动后点最下面的「保存设置」生效</p>
          </div>
        </div>

        <ImportSection />
        <OcrSettings />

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

        {/* Lookup history + Cloud sync (Google Drive / 坚果云 WebDAV) */}
        <section className="mb-6 rounded-2xl border border-gray-200 bg-white p-5">
          <h2 className="mb-3 text-sm font-semibold">查询记录与云同步（Google Drive / 坚果云）</h2>
          <label className="mb-4 flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-[#2563EB]" checked={settings.autoSaveHistory !== false}
              onChange={(e) => update({ autoSaveHistory: e.target.checked })} />
            自动保存查询记录（词典结果和 AI 解释，不会高亮网页）
          </label>
          <HistorySection />

          {/* Active connection status */}
          <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded-lg bg-gray-100 px-3 py-1.5">
              {drive.connected ? `${providerLabel(drive.provider)}：${drive.status}${drive.email ? `（${drive.email}）` : ''}` : `云同步：${drive.status}`}
            </span>
            {drive.connected && (
              <>
                <button disabled={driveBusy} onClick={() => driveCall('DRIVE_SYNC_NOW')} className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-white hover:bg-[#1D4ED8] disabled:opacity-50">立即同步</button>
                <button disabled={driveBusy} onClick={() => driveCall('DRIVE_DISCONNECT')} className="rounded-lg border border-gray-300 px-3 py-1.5 hover:bg-gray-50">断开</button>
              </>
            )}
            {drive.lastSync && <span className="text-xs text-gray-500">上次同步：{new Date(drive.lastSync).toLocaleString('zh-CN')}</span>}
          </div>

          {/* Two-provider picker */}
          <div className="mb-3 grid grid-cols-2 gap-2.5">
            {([
              ['google', 'Google Drive', '免费 15 GB，手机版直连同步'],
              ['webdav', '坚果云 / WebDAV', '国内直连速度快，支持 NAS / Alist'],
            ] as const).map(([id, name, desc]) => (
              <button key={id} type="button" onClick={() => setCloudTab(id)}
                className={`rounded-xl border-2 p-2.5 text-left transition ${cloudTab === id ? 'border-[#2563EB] bg-[#EFF4FE]' : 'border-gray-200 hover:border-gray-300'}`}>
                <div className="flex items-center gap-1.5 text-sm font-semibold">
                  <span>{name}</span>
                  {drive.connected && (drive.provider ?? 'google') === id && <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">使用中</span>}
                </div>
                <div className="mt-0.5 text-xs text-gray-500">{desc}</div>
              </button>
            ))}
          </div>

          {cloudTab === 'google' ? (
            <div>
              {!drive.connected ? (
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <button disabled={driveBusy} onClick={() => driveCall('DRIVE_CONNECT')} className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-white hover:bg-[#1D4ED8] disabled:opacity-50">连接 Google Drive</button>
                  {!customClientId.trim() && (
                    <button disabled={driveBusy} onClick={() => driveCall('DRIVE_CONNECT', { mode: 'web' })} className="rounded-lg border border-gray-300 px-3 py-1.5 hover:bg-gray-50 disabled:opacity-50"
                      title="弹出 Google 登录窗口，选择任意 Google 账户登录（Edge / Brave 或非当前 Chrome 账户适用）">选择其他 Google 账户</button>
                  )}
                </div>
              ) : (drive.provider ?? 'google') !== 'google' && (
                <p className="text-xs text-amber-700">当前正在使用坚果云同步；如需切换到 Google Drive，请先点上面的「断开」。</p>
              )}
              <details className="mt-3 rounded-xl border border-gray-200 bg-gray-50/70 px-3 py-2 text-xs text-gray-600">
                <summary className="cursor-pointer select-none font-medium text-gray-700">
                  高级：自定义 Google OAuth Client ID{customClientId.trim() ? '（已启用）' : '（可选）'}
                </summary>
                <p className="mt-2 leading-relaxed text-gray-500">
                  留空时使用内置配置，支持任意已授权的 Google 账户登录。如果你想使用自己的 Google Cloud 项目，在控制台创建一个「Web 应用」类型的 OAuth 客户端 ID，并把下方重定向 URI 加入「已获授权的重定向 URI」，然后把 Client ID 填在这里：
                </p>
                {redirectUri && (
                  <div className="mt-2 flex items-center gap-2">
                    <code className="min-w-0 flex-1 truncate rounded border border-gray-200 bg-white px-2 py-1 text-[11px] text-gray-700" title={redirectUri}>{redirectUri}</code>
                    <button type="button" onClick={() => { void navigator.clipboard.writeText(redirectUri); setCopiedRedirect(true); setTimeout(() => setCopiedRedirect(false), 2000) }}
                      className="flex-none rounded border border-gray-300 bg-white px-2 py-1 text-[11px] hover:bg-gray-50">{copiedRedirect ? '已复制 ✓' : '复制 URI'}</button>
                  </div>
                )}
                <div className="mt-2 flex items-center gap-2">
                  <input type="text" value={customClientId} onChange={(e) => { setCustomClientId(e.target.value); setClientSaved(false) }}
                    placeholder="xxx.apps.googleusercontent.com（留空使用默认）"
                    className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#2563EB]" />
                  <button type="button" onClick={() => void saveClientId()} className="flex-none rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs text-white hover:bg-[#1D4ED8]">保存</button>
                  {clientSaved && <span className="flex-none text-emerald-600">已保存 ✓</span>}
                </div>
                <p className="mt-1.5 text-[11px] text-gray-400">切换 Client ID 后，请先点「断开」再重新连接 Google Drive；手机版（PWA）也需填入同一个项目下的 Web Client ID。</p>
              </details>
            </div>
          ) : (
            <div className="space-y-2.5 text-sm">
              {drive.connected && (drive.provider ?? 'google') !== 'webdav' && (
                <p className="text-xs text-amber-700">当前正在使用 Google Drive 同步；如需切换到坚果云，请先点上面的「断开」。</p>
              )}
              <div>
                <label className="mb-1 block text-xs text-gray-500">WebDAV 服务器地址</label>
                <input type="url" value={davUrl} onChange={(e) => setDavUrl(e.target.value)} placeholder={JIANGUOYUN_URL}
                  className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm outline-none focus:border-[#2563EB]" />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs text-gray-500">坚果云账号（邮箱）</label>
                  <input type="text" value={davUser} onChange={(e) => setDavUser(e.target.value)} placeholder="name@example.com" autoComplete="username"
                    className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm outline-none focus:border-[#2563EB]" />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-gray-500">应用密码（非登录密码）</label>
                  <input type="password" value={davPass} onChange={(e) => setDavPass(e.target.value)} placeholder="16 位应用密码" autoComplete="current-password"
                    className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm outline-none focus:border-[#2563EB]" />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" disabled={driveBusy || (drive.connected && (drive.provider ?? 'google') !== 'webdav')}
                  onClick={() => driveCall('WEBDAV_CONNECT', { config: { url: davUrl, username: davUser, password: davPass } })}
                  className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-white hover:bg-[#1D4ED8] disabled:opacity-50">
                  {drive.connected && drive.provider === 'webdav' ? '更新并重新连接' : '连接坚果云'}
                </button>
                <span className="text-xs text-gray-400">在坚果云网页版「账户信息 → 安全选项 → 第三方应用管理」添加应用获取密码</span>
              </div>
            </div>
          )}

          {drive.lastError && <p className="mt-2 text-xs text-red-600">{drive.lastError}</p>}
          <p className="mt-3 text-xs text-gray-400">
            保存的正文和笔记（<code>MarkRead/pages</code>）、查询记录和带笔记/解释的高亮都存放在你所选网盘的 <code>MarkRead</code> 文件夹中。
            每 15 分钟、改动后约 20 秒、启动时以及点「立即同步」时同步；未连接时保存的正文会先暂存在本机，首次连接后自动上传。切换到其他账号或网盘时，会自动清空本机旧账号缓存并拉取新账号数据（不影响旧账号云端文件）。
          </p>
        </section>

        <BackupSection connected={drive.connected} />

        <section className="mb-6 rounded-2xl border border-gray-200 bg-white p-5" data-auto-tag>
          <h2 className="mb-3 text-sm font-semibold">AI 标签</h2>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-[#2563EB]" checked={settings.autoTag !== false} onChange={(e) => update({ autoTag: e.target.checked })} />
            保存或导入新文章后自动打主题标签
          </label>
          <p className="mt-3 text-xs text-gray-400">用上面选的模型，每篇 1–3 个标签，优先用你已有的标签。文章的标题、来源、开头约 240 字（PDF 和电子书约 600 字，含书名、简介和目录），以及已有标签和部分文章标题会发给该模型服务。以前的文章可以在稍后阅读的「标签」里一次打完。没打成的（没网、Key 无效、余额不足等）会自动再试，原因显示在稍后阅读的列表上方。</p>
        </section>

        <AnkiSettings settings={settings} update={update} />

        {/* Toolbar actions + prompts */}
        <section className="mb-6 rounded-2xl border border-gray-200 bg-white p-5">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="text-sm font-semibold">划词工具栏</h2>
            <button onClick={resetActions} className="text-xs text-gray-500 hover:text-[#2563EB]">
              恢复默认
            </button>
          </div>
          <p className="mb-3 text-xs text-gray-500">
            自定义划词后弹出的按钮和它们的提示词。占位符：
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
                      title="高亮选中文字，并在 Anki 里新建一张卡片：选中的文字 + 来源（设置见上方「Anki」一节）"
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
