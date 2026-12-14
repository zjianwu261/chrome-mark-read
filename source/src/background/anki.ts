import { getSettings } from '../shared/storage'
import { getProvider } from '../ai/provider'
import { isEnglishWord, lookupDictionary } from '../ai/dictionary'
import { DEFAULT_ACTIONS, renderPrompt } from '../prompts'
import type { AnkiAddRequest, AnkiResponse } from '../shared/messages'
import { DEFAULT_DECK, fieldTemplates, splitTags } from '../shared/anki'

/**
 * Cards go to Anki through the AnkiConnect add-on (code 2055492159), which listens on
 * 127.0.0.1:8765 while Anki is running. The first request from the extension makes
 * AnkiConnect ask, inside Anki, whether to trust it.
 */
const ANKI_URL = 'http://127.0.0.1:8765'
/** Built-in "front / back" note type, by UI language. */
const BASIC_MODELS = ['Basic', '问答题', '基础', '基本', 'Basic (and reversed card)']

class AnkiError extends Error {}

async function call<T>(action: string, params: Record<string, unknown> = {}, timeoutMs = 10_000): Promise<T> {
  let res: Response
  try {
    res = await fetch(ANKI_URL, {
      method: 'POST',
      body: JSON.stringify({ action, version: 6, params }),
      signal: AbortSignal.timeout(timeoutMs),
    })
  } catch {
    throw new AnkiError('连不上 Anki：请先打开 Anki，并安装 AnkiConnect 插件（插件代码 2055492159），装好后重启 Anki。')
  }
  const data = await res.json().catch(() => null) as { result: T; error: string | null } | null
  if (!data) throw new AnkiError(`AnkiConnect 返回了无法识别的内容（HTTP ${res.status}）。`)
  if (data.error) throw new AnkiError(data.error)
  return data.result
}

async function ensurePermission() {
  // Waits while Anki shows its "allow this origin?" dialog the first time.
  const r = await call<{ permission: string }>('requestPermission', {}, 120_000)
  if (r?.permission !== 'granted') throw new AnkiError('Anki 拒绝了 MarkRead 的访问。可以在 Anki → 工具 → 插件 → AnkiConnect → 配置里，把扩展加入 webCorsOriginList。')
}

async function pickModel(wanted?: string): Promise<{ model: string; fields: string[] }> {
  const models = await call<string[]>('modelNames')
  const model = wanted && models.includes(wanted) ? wanted
    : BASIC_MODELS.find((m) => models.includes(m)) ?? models[0]
  if (wanted && model !== wanted) throw new AnkiError(`Anki 里没有叫「${wanted}」的笔记类型，请在设置里改一下（留空会自动用「问答题 / Basic」）。`)
  if (!model) throw new AnkiError('Anki 里没有可用的笔记类型。')
  const fields = await call<string[]>('modelFieldNames', { modelName: model })
  if (!fields.length) throw new AnkiError(`笔记类型「${model}」没有字段。`)
  return { model, fields }
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Just enough Markdown → HTML for dictionary / AI answers inside an Anki field. */
function mdToHtml(md: string): string {
  return md.trim().split('\n').map((line) => {
    let l = esc(line)
      .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
      .replace(/(^|[^*])\*([^*\s][^*]*?)\*/g, '$1<i>$2</i>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
    const h = /^#{1,6}\s+(.*)$/.exec(l)
    if (h) return `<b>${h[1]}</b>`
    l = l.replace(/^\s*[-*]\s+/, '• ').replace(/^&gt;\s?/, '')
    return l
  }).join('<br>').replace(/(<br>){3,}/g, '<br><br>')
}

/** The sentence around the selection, with the selection in bold. */
function contextHtml(text: string, context: string): string {
  const ctx = context.replace(/\s+/g, ' ').trim()
  if (!ctx || ctx === text.trim()) return ''
  // Keep it short: the sentence(s) containing the selection, at most ~300 chars around it.
  const at = ctx.indexOf(text.trim())
  let snippet = ctx
  if (ctx.length > 320) {
    const mid = at >= 0 ? at : 0
    snippet = (mid > 150 ? '…' : '') + ctx.slice(Math.max(0, mid - 150), mid + text.length + 150) + (mid + text.length + 150 < ctx.length ? '…' : '')
  }
  const e = esc(snippet)
  const t = esc(text.trim())
  return t && e.includes(t) ? e.replace(t, `<b><u>${t}</u></b>`) : e
}

/** Fill placeholders, then drop separators left dangling by empty values. */
function render(template: string, values: Record<string, string>): string {
  const out = template.replace(/\{\{\s*(\w+)\s*\}\}/g, (all, k: string) => (k in values ? values[k] : all))
  const sep = /(\s|<br\s*\/?>|<hr\s*\/?>|<small>\s*<\/small>|<div[^>]*>\s*<\/div>)+/
  return out
    .replace(new RegExp('^' + sep.source, 'i'), '')
    .replace(new RegExp(sep.source + '$', 'i'), '')
    .replace(/(<hr\s*\/?>\s*(<br\s*\/?>\s*)*){2,}/gi, '<hr>')
    .trim()
}

/** Dictionary for a single English word, otherwise the 解释 prompt. Empty + reason when neither works. */
async function meaning(text: string, context: string): Promise<{ html: string; note?: string }> {
  if (isEnglishWord(text)) {
    const d = await lookupDictionary(text).catch(() => undefined)
    if (d?.ok && d.text) return { html: mdToHtml(d.text) }
  }
  try {
    const settings = await getSettings()
    const explain = settings.actions.find((a) => a.id === 'explain') ?? DEFAULT_ACTIONS[0]
    const answer = await getProvider(settings).chat([{ role: 'user', content: renderPrompt(explain.prompt, text, context) }])
    return { html: mdToHtml(answer) }
  } catch (e) {
    return { html: '', note: e instanceof Error ? e.message : String(e) }
  }
}

export async function ankiAdd(req: AnkiAddRequest): Promise<AnkiResponse> {
  const text = req.text.trim()
  if (!text) return { ok: false, error: '没有选中文字。' }
  try {
    await ensurePermission()
    const settings = await getSettings()
    const deck = settings.ankiDeck?.trim() || DEFAULT_DECK
    const { model, fields } = await pickModel(settings.ankiModel?.trim() || undefined)
    const templates = fieldTemplates(settings, model, fields)
    const needMeaning = Object.values(templates).some((t) => t.includes('{{meaning}}'))
    const [m] = await Promise.all([needMeaning ? meaning(text, req.context) : Promise.resolve({ html: '' } as { html: string; note?: string }), call('createDeck', { deck })])
    const values: Record<string, string> = {
      text: esc(text),
      meaning: m.html,
      context: contextHtml(text, req.context),
      source: req.url ? `<a href="${esc(req.url)}">${esc(req.title || req.url)}</a>` : '',
      title: esc(req.title || ''),
      url: esc(req.url || ''),
    }
    const noteFields = Object.fromEntries(Object.entries(templates).map(([f, t]) => [f, render(t, values)]))
    if (!noteFields[fields[0]]) throw new AnkiError(`第一个字段「${fields[0]}」的模板渲染后是空的，Anki 不允许。请在设置里给它填上内容（例如 {{text}}）。`)
    try {
      await call('addNote', {
        note: {
          deckName: deck,
          modelName: model,
          fields: noteFields,
          tags: splitTags(settings.ankiTags),
          options: { allowDuplicate: false, duplicateScope: 'deck' },
        },
      })
    } catch (e) {
      if (e instanceof AnkiError && /duplicate/i.test(e.message)) return { ok: true, message: `「${deck}」里已经有这张卡片了` }
      throw e
    }
    return { ok: true, message: m.note ? `已加入 Anki（没生成解释：${m.note}）` : `已加入 Anki「${deck}」✓` }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}

/** Settings page: field names of a note type. */
export async function ankiFields(model: string): Promise<AnkiResponse & { fields?: string[] }> {
  try {
    return { ok: true, fields: await call<string[]>('modelFieldNames', { modelName: model }) }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}

/** Settings page: check the connection and list decks / note types. */
export async function ankiTest(): Promise<AnkiResponse & { decks?: string[]; models?: string[]; autoModel?: string }> {
  try {
    await ensurePermission()
    const [decks, models] = await Promise.all([call<string[]>('deckNames'), call<string[]>('modelNames')])
    const auto = BASIC_MODELS.find((m) => models.includes(m)) ?? models[0]
    return { ok: true, message: '已连接 Anki', decks, models, autoModel: auto }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}
