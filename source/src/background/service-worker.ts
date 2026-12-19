import './pdf'
import { getSettings, saveSettings, DEFAULT_SETTINGS } from '../shared/storage'
import type { ExplainSelectionRequest, AiChatRequest, AiChatResponse, AiStreamStart, AiStreamEvent, DictionaryRequest, SavePageRequest } from '../shared/messages'
import { savePage, saveWithNotice } from './savePage'
import { openSettingsWindow } from './settingsWindow'
import { ankiAdd, ankiFields, ankiTest } from './anki'
import { clearImport, enqueueImport, runImport } from './readingListImport'
import { refetchPage } from './refetch'
import type { AnkiAddRequest } from '../shared/messages'
import { AI_STREAM_PORT } from '../shared/messages'
import { lookupDictionary } from '../ai/dictionary'
import { getProvider } from '../ai/provider'
import { AIError } from '../ai/types'
import { reconcileHighlights, startHighlightSync, LOCAL_HL_PREFIX, TOMBSTONES_KEY } from '../shared/sync'
import { addHistory, HISTORY_REV_KEY, type HistoryInput } from '../shared/history'
import { connect, disconnect, downloadPage, getDriveState, pollInbox, scheduleSync, syncNow } from './drive'
import { PAGES_REV_KEY, migratePages } from '../shared/pages'
import { openSavedPages } from '../shared/openSaved'


const EXPLAIN_MENU_ID = 'explain-selection'
const SAVE_PAGE_MENU_ID = 'save-page'
const READER_MENU_ID = 'open-reader'

startHighlightSync()
// Resume a Reading List import that was cut off by a service-worker restart.
void runImport()
// The toolbar icon shows the popup; never open the side panel on icon click
// (this setting persists, so reset it explicitly for older installs).
void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false }).catch(() => {})
chrome.runtime.onStartup.addListener(() => { void reconcileHighlights(); void migratePages().then(() => syncNow()) })

// Google Drive sync: every 15 min, shortly after local changes, and on startup (only when connected).
chrome.alarms.create('drive-sync', { periodInMinutes: 15 })
chrome.alarms.create('inbox-poll', { periodInMinutes: 2 })
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === 'drive-sync') void syncNow()
  else if (a.name === 'inbox-poll') void pollInbox()
})
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return
  if (Object.keys(changes).some((k) => k === HISTORY_REV_KEY || k === PAGES_REV_KEY || k === TOMBSTONES_KEY || k.startsWith(LOCAL_HL_PREFIX) || k.startsWith('readPos:saved:'))) void scheduleSync()
})

// Persist default settings on first install so options page has something to show.
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: EXPLAIN_MENU_ID,
    title: '解释选中文字',
    contexts: ['selection'],
  })
  chrome.contextMenus.create({
    id: READER_MENU_ID,
    title: '在阅读模式中打开',
    contexts: ['page'],
  })
  chrome.contextMenus.create({
    id: SAVE_PAGE_MENU_ID,
    title: '保存此页正文到本地',
    contexts: ['page'],
  })
  getSettings().then((s) => saveSettings({ ...DEFAULT_SETTINGS, ...s }))
  void reconcileHighlights()
})

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command === 'open-saved') {
    await openSavedPages().catch((e) => console.warn('[MarkRead] 打开稍后阅读失败：', e))
    return
  }
  if (command === 'open-reader') {
    if (tab?.windowId != null) void chrome.sidePanel.open({ windowId: tab.windowId })
    return
  }
  if (command !== 'save-page') return
  await saveWithNotice(tab)
})

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === READER_MENU_ID) {
    if (tab?.windowId != null) void chrome.sidePanel.open({ windowId: tab.windowId })
    return
  }
  if (info.menuItemId === SAVE_PAGE_MENU_ID) {
    const result = await saveWithNotice(tab)
    if (!result.ok) console.warn('[MarkRead] 保存正文失败：', result.error)
    return
  }
  if (info.menuItemId !== EXPLAIN_MENU_ID) return
  const text = info.selectionText?.trim() ?? ''
  if (text && tab?.id != null && !info.frameId) {
    try {
      const response = await chrome.tabs.sendMessage(tab.id, {
        type: 'EXPLAIN_SELECTION',
        text,
      } satisfies ExplainSelectionRequest, { frameId: 0 })
      if (response?.opened === true) return
    } catch {
      // Browser viewers and tabs opened before installation may have no receiver.
    }
  }

  const key = `selection-${crypto.randomUUID()}`
  await chrome.storage.session.set({ [key]: text })
  try {
    await chrome.windows.create({
      type: 'popup',
      url: chrome.runtime.getURL(`explanation/index.html#${key}`),
      width: 520,
      height: 560,
    })
  } catch (error) {
    await chrome.storage.session.remove(key)
    throw error
  }
})

chrome.runtime.onMessage.addListener((msg: AiChatRequest | DictionaryRequest | SavePageRequest | { type: 'OPEN_OPTIONS' | 'OPEN_SAVED' } | AnkiAddRequest | { type: 'ANKI_TEST' } | { type: 'ANKI_FIELDS'; model: string } | { type: 'RL_IMPORT'; items: { url: string; title: string }[] } | { type: 'RL_IMPORT_CLEAR' } | { type: 'HISTORY_ADD'; input: HistoryInput; force?: boolean } | { type: 'PAGE_DOWNLOAD'; id: string } | { type: 'PAGE_REFETCH'; id: string } | { type: 'DRIVE_CONNECT' | 'DRIVE_DISCONNECT' | 'DRIVE_SYNC_NOW' | 'DRIVE_STATE' }, _sender, sendResponse) => {
  if (msg?.type === 'ANKI_ADD') {
    ankiAdd(msg).then(sendResponse)
    return true
  }
  if (msg?.type === 'RL_IMPORT') {
    enqueueImport(msg.items).then((r) => sendResponse({ ok: true, ...r }), (e) => sendResponse({ ok: false, error: String(e) }))
    return true
  }
  if (msg?.type === 'RL_IMPORT_CLEAR') {
    clearImport().then(() => sendResponse({ ok: true }))
    return true
  }
  if (msg?.type === 'ANKI_FIELDS') {
    ankiFields(msg.model).then(sendResponse)
    return true
  }
  if (msg?.type === 'ANKI_TEST') {
    ankiTest().then(sendResponse)
    return true
  }
  if (msg?.type === 'PAGE_REFETCH') {
    refetchPage(msg.id).then(sendResponse)
    return true
  }
  if (msg?.type === 'PAGE_DOWNLOAD') {
    downloadPage(msg.id).then(sendResponse)
    return true
  }
  if (msg?.type === 'HISTORY_ADD') {
    getSettings()
      .then((s) => (s.autoSaveHistory !== false || msg.force) ? addHistory(msg.input) : undefined)
      .then(() => sendResponse({ ok: true }), () => sendResponse({ ok: false }))
    return true
  }
  if (msg?.type === 'DRIVE_CONNECT' || msg?.type === 'DRIVE_DISCONNECT' || msg?.type === 'DRIVE_SYNC_NOW' || msg?.type === 'DRIVE_STATE') {
    const run = { DRIVE_CONNECT: connect, DRIVE_DISCONNECT: disconnect, DRIVE_SYNC_NOW: syncNow, DRIVE_STATE: getDriveState }[msg.type]
    run().then(sendResponse)
    return true
  }
  if (msg?.type === 'OPEN_SAVED') {
    void openSavedPages()
    return false
  }
  if (msg?.type === 'OPEN_OPTIONS') {
    void openSettingsWindow()
    return false
  }
  if (msg?.type === 'SAVE_PAGE') {
    if (msg.article) {
      savePage(undefined, msg.article).then(sendResponse)
      return true
    }
    const target = msg.tabId != null
      ? chrome.tabs.get(msg.tabId)
      : chrome.tabs.query({ active: true, lastFocusedWindow: true }).then(([tab]) => tab)
    target.then((tab) => savePage(tab), () => savePage(undefined))
      .then(sendResponse)
    return true
  }
  if (msg?.type === 'DICT_LOOKUP') {
    lookupDictionary(msg.word).then(
      (result) => sendResponse(result),
      (error) => sendResponse({ ok: false, error: `词典查询失败：${String(error?.message ?? error)}` }),
    )
    return true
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
