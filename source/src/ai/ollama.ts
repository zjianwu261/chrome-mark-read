import type { ChatMessage, Settings } from '../shared/types'
import { AIError, type AIProvider, type ChatOptions } from './types'

export const OLLAMA_BASE_URL = 'http://localhost:11434'
export const OLLAMA_MODELS = ['deepseek-r1', 'qwen3', 'llama3.1']

export function createOllamaProvider(settings: Settings): AIProvider {
  const baseUrl = (settings.baseUrl || OLLAMA_BASE_URL).replace(/\/+$/, '')
  return {
    async chat(messages: ChatMessage[], opts?: ChatOptions): Promise<string> {
      const stream = typeof opts?.onDelta === 'function'
      let res: Response
      try {
        res = await fetch(`${baseUrl}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: settings.model || 'deepseek-r1',
            messages,
            stream,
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

      if (stream) return readNdjsonStream(res, opts!.onDelta!)

      const data = await res.json().catch(() => null)
      const text = data?.message?.content
      if (typeof text !== 'string' || text.length === 0) {
        throw new AIError('Ollama 返回了无法解析的响应。')
      }
      return text
    },
  }
}

/** Ollama streams newline-delimited JSON: one {message:{content}} object per line. */
async function readNdjsonStream(res: Response, onDelta: (chunk: string) => void): Promise<string> {
  if (!res.body) throw new AIError('Ollama 未返回流式响应体。')
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let full = ''

  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })

      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''

      for (const line of lines) {
        const trimmed = line.trim()
        if (!trimmed) continue
        let obj: unknown
        try {
          obj = JSON.parse(trimmed)
        } catch {
          continue // skip malformed line
        }
        const rec = obj as { error?: unknown; message?: { content?: unknown } }
        if (rec?.error) throw new AIError(`Ollama 错误：${String(rec.error).slice(0, 160)}`)
        const chunk = rec?.message?.content
        if (typeof chunk === 'string' && chunk.length > 0) {
          full += chunk
          onDelta(chunk)
        }
      }
    }
  } finally {
    try { reader.releaseLock() } catch { /* ignore */ }
  }

  if (full.length === 0) throw new AIError('Ollama 返回了空的流式响应。')
  return full
}
