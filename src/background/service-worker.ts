import { getSettings, saveSettings, DEFAULT_SETTINGS } from '../shared/storage'
import type { AiChatRequest, AiChatResponse, AiStreamStart, AiStreamEvent } from '../shared/messages'
import { AI_STREAM_PORT } from '../shared/messages'
import { getProvider } from '../ai/provider'
import { AIError } from '../ai/types'

// Persist default settings on first install so options page has something to show.
chrome.runtime.onInstalled.addListener(() => {
  getSettings().then((s) => saveSettings({ ...DEFAULT_SETTINGS, ...s }))
})

chrome.runtime.onMessage.addListener((msg: AiChatRequest | { type: 'OPEN_OPTIONS' }, _sender, sendResponse) => {
  if (msg?.type === 'OPEN_OPTIONS') {
    chrome.runtime.openOptionsPage()
    return false
  }
  if (msg?.type !== 'AI_CHAT') return false

  handleAiChat(msg)
    .then(sendResponse)
    .catch((e) => {
      sendResponse({ ok: false, error: e instanceof Error ? e.message : String(e) } satisfies AiChatResponse)
    })
  return true // async sendResponse
})

// ---- Streaming: one long-lived port per request ----
chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== AI_STREAM_PORT) return

  const controller = new AbortController()
  let closed = false

  const post = (event: AiStreamEvent) => {
    if (closed) return
    try {
      port.postMessage(event)
    } catch {
      // Receiver went away (tab closed / navigated) — stop the request.
      closed = true
      controller.abort()
    }
  }

  port.onDisconnect.addListener(() => {
    closed = true
    controller.abort()
  })

  port.onMessage.addListener((msg: AiStreamStart) => {
    if (msg?.type !== 'START') return
    void (async () => {
      try {
        const settings = await getSettings()
        const provider = getProvider(settings)
        const full = await provider.chat(msg.messages, {
          signal: controller.signal,
          onDelta: (chunk) => post({ type: 'delta', text: chunk }),
        })
        post({ type: 'done', text: full })
      } catch (e) {
        if (controller.signal.aborted) return // user cancelled; nothing to report
        if (e instanceof AIError) post({ type: 'error', error: e.message })
        else post({ type: 'error', error: `未知错误：${e instanceof Error ? e.message : String(e)}` })
      }
      // The receiver disconnects once it sees 'done' / 'error'; disconnecting
      // here too would race with delivery of that final message.
    })()
  })
})

async function handleAiChat(msg: AiChatRequest): Promise<AiChatResponse> {
  try {
    const settings = await getSettings()
    const provider = getProvider(settings)
    const text = await provider.chat(msg.messages)
    return { ok: true, text }
  } catch (e) {
    if (e instanceof AIError) return { ok: false, error: e.message }
    return { ok: false, error: `未知错误：${e instanceof Error ? e.message : String(e)}` }
  }
}
