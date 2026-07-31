import type { ChatMessage, Settings } from '../shared/types'
import type { AIProvider } from './types'
import { chatCompletions } from './openaiCompat'

export const DEEPSEEK_BASE_URL = 'https://api.deepseek.com'
export const DEEPSEEK_MODELS = ['deepseek-chat', 'deepseek-reasoner']

export function createDeepSeekProvider(settings: Settings): AIProvider {
  return {
    chat(messages: ChatMessage[], opts?: { signal?: AbortSignal }) {
      return chatCompletions({
        baseUrl: settings.baseUrl || DEEPSEEK_BASE_URL,
        apiKey: settings.apiKey,
        model: settings.model || 'deepseek-chat',
        temperature: settings.temperature,
        messages,
        signal: opts?.signal,
      })
    },
  }
}
