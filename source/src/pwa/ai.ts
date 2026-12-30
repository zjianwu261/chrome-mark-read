/** Model settings for 划词解释 on this device (localStorage; the key never leaves the phone except to the chosen provider). */
import { getProvider } from '../ai/provider'
import { DEFAULT_ACTIONS, renderPrompt } from '../prompts'
import type { ChatMessage, ProviderId, Settings } from '../shared/types'

export interface AiPrefs { provider: ProviderId; apiKey: string; model: string; baseUrl: string }
const KEY = 'mr-ai'
export const DEFAULT_AI: AiPrefs = { provider: 'deepseek', apiKey: '', model: '', baseUrl: '' }

export function loadAi(): AiPrefs {
  try { return { ...DEFAULT_AI, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } } catch { return DEFAULT_AI }
}
export const saveAi = (p: AiPrefs) => localStorage.setItem(KEY, JSON.stringify(p))
export const aiReady = (p = loadAi()) => p.provider === 'ollama' || !!p.apiKey.trim()

export const EXPLAIN_LABEL = '解释'
const explainPrompt = DEFAULT_ACTIONS.find((a) => a.id === 'explain')!.prompt

/** Streams the built-in 解释 answer for `text` (with its paragraph as context). */
export function explain(text: string, context: string, onDelta: (chunk: string) => void, signal: AbortSignal): Promise<string> {
  const p = loadAi()
  const settings: Settings = { provider: p.provider, apiKey: p.apiKey.trim(), model: p.model.trim(), baseUrl: p.baseUrl.trim() || undefined, temperature: 0.7, actions: [] }
  return getProvider(settings).chat([{ role: 'user', content: renderPrompt(explainPrompt, text, context) }], { onDelta, signal })
}

/** Follow-up question about the same passage. */
export function ask(history: { role: 'user' | 'assistant'; content: string }[], onDelta: (chunk: string) => void, signal: AbortSignal): Promise<string> {
  const p = loadAi()
  const settings: Settings = { provider: p.provider, apiKey: p.apiKey.trim(), model: p.model.trim(), baseUrl: p.baseUrl.trim() || undefined, temperature: 0.7, actions: [] }
  return getProvider(settings).chat(history, { onDelta, signal })
}

/** Stream a structured vocabulary-extraction prompt on the mobile PWA. */
export function runVocabPrompt(messages: ChatMessage[], onDelta: (chunk: string) => void, signal: AbortSignal): Promise<string> {
  const p = loadAi()
  const settings: Settings = { provider: p.provider, apiKey: p.apiKey.trim(), model: p.model.trim(), baseUrl: p.baseUrl.trim() || undefined, temperature: 0.3, actions: [] }
  return getProvider(settings).chat(messages, { onDelta, signal })
}
