import type { ChatMessage, Settings } from '../shared/types'
import { AIError, type AIProvider } from './types'

export const OLLAMA_BASE_URL = 'http://localhost:11434'
export const OLLAMA_MODELS = ['deepseek-r1', 'qwen3', 'llama3.1']

export function createOllamaProvider(settings: Settings): AIProvider {
  const baseUrl = (settings.baseUrl || OLLAMA_BASE_URL).replace(/\/+$/, '')
  return {
    async chat(messages: ChatMessage[], opts?: { signal?: AbortSignal }): Promise<string> {
      let res: Response
      try {
        res = await fetch(`${baseUrl}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: settings.model || 'deepseek-r1',
            messages,
            stream: false,
            options: { temperature: settings.temperature },
          }),
          signal: opts?.signal,
        })
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') throw e
        throw new AIError(`无法连接 Ollama (${baseUrl})，请确认已在本地运行 ollama serve。`)
      }
      if (!res.ok) {
        const body = await res.text().catch(() => '')
        if (res.status === 404) {
          throw new AIError(`模型不存在 (404)，请先用 ollama pull ${settings.model} 拉取模型。${body.slice(0, 120)}`)
        }
        throw new AIError(`Ollama 请求失败 (${res.status})。${body.slice(0, 120)}`)
      }
      const data = await res.json().catch(() => null)
      const text = data?.message?.content
      if (typeof text !== 'string' || text.length === 0) {
        throw new AIError('Ollama 返回了无法解析的响应。')
      }
      return text
    },
  }
}
