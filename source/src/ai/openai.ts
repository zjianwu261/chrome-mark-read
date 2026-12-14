import type { ChatMessage, Settings } from '../shared/types'
import type { AIProvider, ChatOptions } from './types'
import { chatCompletions } from './openaiCompat'

export const OPENAI_BASE_URL = 'https://api.openai.com/v1'
export const OPENAI_MODELS = ['gpt-4.1', 'gpt-4.1-mini', 'gpt-4o', 'gpt-5']

export function createOpenAIProvider(settings: Settings): AIProvider {
  return {
    chat(messages: ChatMessage[], opts?: ChatOptions) {
      return chatCompletions({
        baseUrl: settings.baseUrl || OPENAI_BASE_URL,
        apiKey: settings.apiKey,
        model: settings.model || 'gpt-4.1',
        temperature: settings.temperature,
        messages,
        signal: opts?.signal,
        onDelta: opts?.onDelta,
      })
    },
  }
}
