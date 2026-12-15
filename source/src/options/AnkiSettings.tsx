import { useEffect, useState } from 'react'
import type { Settings } from '../shared/types'
import { ANKI_PLACEHOLDERS, DEFAULT_DECK, DEFAULT_TAGS, fieldTemplates } from '../shared/anki'

interface Conn { state: 'idle' | 'busy' | 'ok' | 'error'; error?: string; decks: string[]; models: string[]; autoModel?: string }

const input = 'rounded-lg border border-gray-300 px-3 py-1.5 text-sm outline-none focus:border-[#2563EB]'

/** Anki section of the settings page: deck, note type, per-field templates, tags. */
export function AnkiSettings({ settings, update }: { settings: Settings; update: (patch: Partial<Settings>) => void }) {
  const [conn, setConn] = useState<Conn>({ state: 'idle', decks: [], models: [] })
  const [fields, setFields] = useState<string[]>([])
  const [newDeck, setNewDeck] = useState<string | null>(null)

  const connect = async () => {
    setConn((c) => ({ ...c, state: 'busy', error: undefined }))
    const r = await chrome.runtime.sendMessage({ type: 'ANKI_TEST' }).catch((e: unknown) => ({ ok: false, error: String(e) }))
    setConn(r?.ok
      ? { state: 'ok', decks: r.decks ?? [], models: r.models ?? [], autoModel: r.autoModel }
      : { state: 'error', error: r?.error ?? '连接失败', decks: [], models: [] })
  }
  useEffect(() => { void connect() }, [])

  const deck = settings.ankiDeck?.trim() || DEFAULT_DECK
  const model = settings.ankiModel?.trim() || conn.autoModel || ''

  useEffect(() => {
    if (conn.state !== 'ok' || !model) { setFields([]); return }
    let alive = true
    void chrome.runtime.sendMessage({ type: 'ANKI_FIELDS', model }).then((r) => { if (alive) setFields(r?.ok ? r.fields ?? [] : []) }, () => {})
    return () => { alive = false }
  }, [conn.state, model])

  const templates = model ? fieldTemplates(settings, model, fields) : {}
  const setTemplate = (field: string, value: string) => update({
    ankiFields: { ...settings.ankiFields, [model]: { ...templates, [field]: value } },
  })
  const resetTemplates = () => {
    const next = { ...settings.ankiFields }
    delete next[model]
    update({ ankiFields: next })
  }

  const connected = conn.state === 'ok'
  const deckOptions = connected && !conn.decks.includes(deck) ? [...conn.decks, deck] : conn.decks

  return (
    <section className="mb-6 rounded-2xl border border-gray-200 bg-white p-5">
      <div className="mb-1 flex items-center gap-2">
        <h2 className="text-sm font-semibold">Anki</h2>
        <span className={`rounded px-1.5 py-0.5 text-[11px] ${connected ? 'bg-emerald-50 text-emerald-700' : conn.state === 'busy' ? 'bg-gray-100 text-gray-500' : 'bg-amber-50 text-amber-700'}`}>
          {connected ? `已连接 · ${conn.decks.length} 个牌组` : conn.state === 'busy' ? '连接中…（Anki 弹窗时请点「是」）' : '未连接'}
        </span>
        <span className="flex-1" />
        <button disabled={conn.state === 'busy'} onClick={() => void connect()}
          className="rounded-lg border border-gray-300 px-2.5 py-1 text-xs hover:bg-gray-50 disabled:opacity-50">
          {connected ? '刷新' : '连接 Anki'}
        </button>
      </div>
      <p className="mb-3 text-xs leading-relaxed text-gray-500">
        划词工具栏的「Anki」按钮会高亮选中文字，并按下面的设置新建一张卡片（只放选中的文字和来源，不调用 AI）。需要电脑上开着 Anki，并安装
        {' '}<a className="text-[#2563EB] hover:underline" href="https://ankiweb.net/shared/info/2055492159" target="_blank" rel="noreferrer">AnkiConnect</a>{' '}
        插件（Anki → 工具 → 插件 → 获取插件，代码 <code className="rounded bg-gray-100 px-1">2055492159</code>，装完重启 Anki）。
      </p>
      {conn.state === 'error' && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{conn.error}</p>}

      <div className="mb-3 grid grid-cols-[72px_1fr] items-center gap-2 text-sm">
        <label className="text-gray-600">牌组</label>
        {connected && newDeck === null ? (
          <select value={deck} className={input}
            onChange={(e) => (e.target.value === '\u0000new' ? setNewDeck('') : update({ ankiDeck: e.target.value }))}>
            {deckOptions.map((d) => <option key={d} value={d}>{d}{conn.decks.includes(d) ? '' : '（将自动创建）'}</option>)}
            <option value={'\u0000new'}>＋ 新建牌组…</option>
          </select>
        ) : (
          <div className="flex gap-2">
            <input autoFocus={newDeck !== null} className={`${input} flex-1`} placeholder="牌组名称，可用 :: 表示子牌组，如 英语::MarkRead"
              value={newDeck ?? settings.ankiDeck ?? ''}
              onChange={(e) => (newDeck !== null ? setNewDeck(e.target.value) : update({ ankiDeck: e.target.value }))} />
            {newDeck !== null && (
              <>
                <button className="rounded-lg bg-[#2563EB] px-3 text-xs text-white disabled:opacity-50" disabled={!newDeck.trim()}
                  onClick={() => { update({ ankiDeck: newDeck.trim() }); setNewDeck(null) }}>确定</button>
                <button className="rounded-lg border border-gray-300 px-3 text-xs" onClick={() => setNewDeck(null)}>取消</button>
              </>
            )}
          </div>
        )}

        <label className="text-gray-600">笔记类型</label>
        {connected ? (
          <select value={settings.ankiModel ?? ''} className={input} onChange={(e) => update({ ankiModel: e.target.value })}>
            <option value="">自动（{conn.autoModel ?? 'templateHighlight'}）</option>
            {conn.models.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        ) : (
          <input className={input} value={settings.ankiModel ?? ''} placeholder="留空自动用 templateHighlight（没有时用「问答题 / Basic」）"
            onChange={(e) => update({ ankiModel: e.target.value })} />
        )}

        <label className="text-gray-600">标签</label>
        <input className={input} value={settings.ankiTags ?? DEFAULT_TAGS} placeholder="空格分隔，可留空"
          onChange={(e) => update({ ankiTags: e.target.value })} />
      </div>

      <div className="rounded-xl border border-gray-200 p-3">
        <div className="mb-2 flex items-center">
          <h3 className="text-[13px] font-medium">卡片模板{model ? ` · ${model}` : ''}</h3>
          <span className="flex-1" />
          {model && settings.ankiFields?.[model] && (
            <button onClick={resetTemplates} className="text-xs text-gray-500 hover:text-[#2563EB]">恢复默认</button>
          )}
        </div>
        {!connected ? (
          <p className="text-xs text-gray-400">连接 Anki 后，可以在这里给笔记类型的每个字段设置内容。默认：叫 Content / Source 的字段分别放选中的文字和来源；没有这两个名字时，第一个字段放选中的文字，第二个字段放来源。</p>
        ) : !fields.length ? (
          <p className="text-xs text-gray-400">读取字段中…</p>
        ) : (
          <div className="space-y-2">
            {fields.map((f, i) => (
              <div key={f}>
                <label className="mb-0.5 block text-xs text-gray-600">{f}{i === 0 ? '（卡片正面，不能为空）' : ''}</label>
                <textarea rows={f === fields[0] ? 1 : 2} value={templates[f] ?? ''} onChange={(e) => setTemplate(f, e.target.value)}
                  placeholder="留空则这个字段不填"
                  className="w-full rounded-lg border border-gray-300 px-2.5 py-1.5 font-mono text-[12px] outline-none focus:border-[#2563EB]" />
              </div>
            ))}
          </div>
        )}
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-gray-500">
          {ANKI_PLACEHOLDERS.map(([k, desc]) => (
            <span key={k}><code className="rounded bg-gray-100 px-1 text-[#2563EB]">{k}</code> {desc}</span>
          ))}
          <span>可以写 HTML，如 <code className="rounded bg-gray-100 px-1">&lt;hr&gt;</code> <code className="rounded bg-gray-100 px-1">&lt;br&gt;</code></span>
        </div>
      </div>
      <p className="mt-2 text-xs text-gray-400">同一牌组里已经有相同正面的卡片时不会重复添加。改完记得点页面底部的「保存设置」。</p>
    </section>
  )
}
