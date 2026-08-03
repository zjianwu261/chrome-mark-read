import type { ChatMessage, Settings } from '../shared/types'
import type { AIProvider, ChatOptions } from './types'
import { chatCompletions } from './openaiCompat'

export const DEEPSEEK_BASE_URL = 'https://api.deepseek.com'
export const DEEPSEEK_MODELS = ['deepseek-v4-flash', 'deepseek-chat', 'deepseek-reasoner']

export function createDeepSeekProvider(settings: Settings): AIProvider {
  return {
    chat(messages: ChatMessage[], opts?: ChatOptions) {
      return chatCompletions({
        baseUrl: settings.baseUrl || DEEPSEEK_BASE_URL,
        apiKey: settings.apiKey,
        model: settings.model || 'deepseek-v4-flash',
        temperature: settings.temperature,
        messages,
        signal: opts?.signal,
        onDelta: opts?.onDelta,
      })
    },
  }
}
