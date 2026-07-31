import { AIError } from './types'

/** Shared helper for OpenAI-compatible /chat/completions APIs. */
export async function chatCompletions(opts: {
  baseUrl: string
  apiKey: string
  model: string
  temperature: number
  messages: { role: string; content: string }[]
  signal?: AbortSignal
}): Promise<string> {
  const url = `${opts.baseUrl.replace(/\/+$/, '')}/chat/completions`
  let res: Response
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${opts.apiKey}`,
      },
      body: JSON.stringify({
        model: opts.model,
        messages: opts.messages,
        temperature: opts.temperature,
        stream: false,
      }),
      signal: opts.signal,
    })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    throw new AIError(`网络错误：无法连接到 ${opts.baseUrl}，请检查网络或代理设置。`)
  }

  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new AIError(friendlyHttpError(res.status, body))
  }

  const data = await res.json().catch(() => null)
  const text = data?.choices?.[0]?.message?.content
  if (typeof text !== 'string' || text.length === 0) {
    throw new AIError('API 返回了无法解析的响应。')
  }
  return text
}

export function friendlyHttpError(status: number, body: string): string {
  switch (status) {
    case 400:
      return `请求参数有误 (400)。${extractApiMessage(body)}`
    case 401:
      return 'API Key 无效或已过期 (401)，请到设置页检查 API Key。'
    case 403:
      return '没有访问权限 (403)，请检查 API Key 权限或账户状态。'
    case 404:
      return '接口或模型不存在 (404)，请到设置页检查模型名称。'
    case 429:
      return '请求过于频繁或额度不足 (429)，请稍后再试或检查账户余额。'
    default:
      if (status >= 500) return `服务端错误 (${status})，请稍后再试。`
      return `请求失败 (${status})。${extractApiMessage(body)}`
  }
}

function extractApiMessage(body: string): string {
  try {
    const msg = JSON.parse(body)?.error?.message
    return typeof msg === 'string' ? msg.slice(0, 200) : ''
  } catch {
    return ''
  }
}
