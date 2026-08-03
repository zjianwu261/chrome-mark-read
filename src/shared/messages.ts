import type { ChatMessage } from './types'

/** content script / sidepanel -> background: ask the configured AI provider */
export interface AiChatRequest {
  type: 'AI_CHAT'
  messages: ChatMessage[]
}

export interface AiChatResponse {
  ok: boolean
  text?: string
  error?: string
}

/** sidepanel -> content script: extract page title + main text via Readability */
export interface ExtractPageRequest {
  type: 'EXTRACT_PAGE'
}

export interface ExtractPageResponse {
  ok: boolean
  title?: string
  text?: string
  url?: string
  error?: string
}

/** Long-lived port used for streaming answers. */
export const AI_STREAM_PORT = 'AI_CHAT_STREAM'

/** content script -> background, first message on the stream port */
export interface AiStreamStart {
  type: 'START'
  messages: ChatMessage[]
}

/** background -> content script, over the stream port */
export type AiStreamEvent =
  | { type: 'delta'; text: string }
  | { type: 'done'; text: string }
  | { type: 'error'; error: string }

export interface StreamHandlers {
  onDelta: (chunk: string) => void
  onDone: (full: string) => void
  onError: (message: string) => void
}

/**
 * Ask the background for a streamed answer.
 * Returns a cancel function; calling it disconnects the port, which aborts the
 * in-flight request on the background side.
 */
export function streamAiChat(messages: ChatMessage[], handlers: StreamHandlers): () => void {
  let settled = false
  let port: chrome.runtime.Port

  try {
    port = chrome.runtime.connect({ name: AI_STREAM_PORT })
  } catch {
    handlers.onError('无法连接到扩展后台，请尝试刷新页面。')
    return () => {}
  }

  port.onMessage.addListener((msg: AiStreamEvent) => {
    if (settled) return
    if (msg.type === 'delta') {
      handlers.onDelta(msg.text)
    } else if (msg.type === 'done') {
      settled = true
      handlers.onDone(msg.text)
      try { port.disconnect() } catch { /* ignore */ }
    } else if (msg.type === 'error') {
      settled = true
      handlers.onError(msg.error)
      try { port.disconnect() } catch { /* ignore */ }
    }
  })

  port.onDisconnect.addListener(() => {
    if (settled) return
    settled = true
    handlers.onError('连接中断，请重试（扩展可能已更新，刷新页面即可）。')
  })

  try {
    port.postMessage({ type: 'START', messages } satisfies AiStreamStart)
  } catch {
    settled = true
    handlers.onError('无法连接到扩展后台，请尝试刷新页面。')
  }

  return () => {
    if (settled) return
    settled = true
    try { port.disconnect() } catch { /* ignore */ }
  }
}

export function sendAiChat(messages: ChatMessage[]): Promise<AiChatResponse> {
  return chrome.runtime.sendMessage({ type: 'AI_CHAT', messages } satisfies AiChatRequest)
}

export function extractPage(tabId: number): Promise<ExtractPageResponse> {
  return chrome.tabs.sendMessage(tabId, { type: 'EXTRACT_PAGE' } satisfies ExtractPageRequest)
}
