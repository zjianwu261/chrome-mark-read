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

export function sendAiChat(messages: ChatMessage[]): Promise<AiChatResponse> {
  return chrome.runtime.sendMessage({ type: 'AI_CHAT', messages } satisfies AiChatRequest)
}

export function extractPage(tabId: number): Promise<ExtractPageResponse> {
  return chrome.tabs.sendMessage(tabId, { type: 'EXTRACT_PAGE' } satisfies ExtractPageRequest)
}
