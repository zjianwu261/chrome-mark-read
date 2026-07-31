export type ProviderId = 'deepseek' | 'openai' | 'ollama'

export interface Settings {
  provider: ProviderId
  apiKey: string
  model: string
  /** Custom base URL (mainly for Ollama, e.g. http://localhost:11434) */
  baseUrl?: string
  temperature: number
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}
