import { getSettings, saveSettings, DEFAULT_SETTINGS } from '../shared/storage'
import type { AiChatRequest, AiChatResponse } from '../shared/messages'
import { getProvider } from '../ai/provider'
import { AIError } from '../ai/types'

// Persist default settings on first install so options page has something to show.
chrome.runtime.onInstalled.addListener(() => {
  getSettings().then((s) => saveSettings({ ...DEFAULT_SETTINGS, ...s }))
})

// Ctrl+B (Mac: Command+B) toggles the side panel for the current window.
chrome.commands.onCommand.addListener((command, tab) => {
  if (command === 'toggle-side-panel' && tab?.windowId != null) {
    chrome.sidePanel.open({ windowId: tab.windowId })
  }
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
