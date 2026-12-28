import './pdf'
import { getSettings, saveSettings, DEFAULT_SETTINGS } from '../shared/storage'
import type { ExplainSelectionRequest, AiChatRequest, AiChatResponse, AiStreamStart, AiStreamEvent, DictionaryRequest, SoundRequest, SavePageRequest } from '../shared/messages'
import { savePage, saveWithNotice } from './savePage'
import { openSettingsWindow } from './settingsWindow'
import { ankiAdd, ankiFields, ankiTest } from './anki'
import { runImport } from './linkQueue'
import { markFinished, onReadPosChanged } from './finished'
import { refetchPage } from './refetch'
import type { AnkiAddRequest } from '../shared/messages'
import { AI_STREAM_PORT } from '../shared/messages'
import { lookupDictionary } from '../ai/dictionary'
import { phonetics, recording } from '../ai/pronounce'
import { getProvider } from '../ai/provider'
import { AIError } from '../ai/types'
import { reconcileHighlights, startHighlightSync, LOCAL_HL_PREFIX, TOMBSTONES_KEY } from '../shared/sync'
import { addHistory, HISTORY_REV_KEY, type HistoryInput } from '../shared/history'
import { clearInterruptedSync, connect, connectWebDav, disconnect, downloadPage, getDriveState, pollInbox, scheduleSync, syncNow } from './drive'
import type { WebDavConfig } from '../shared/webdav'
import { PAGES_REV_KEY, deletePage, migratePages } from '../shared/pages'
import { openSavedPages } from '../shared/openSaved'
import { TAG_QUEUE_KEY, hasNewJobs, runTagQueue } from '../shared/tagQueue'


const EXPLAIN_MENU_ID = 'explain-selection'
const SAVE_PAGE_MENU_ID = 'save-page'
const READER_MENU_ID = 'open-reader'

startHighlightSync()
void clearInterruptedSync()
void markFinished()
// Resume saving links sent from the phone, if a service-worker restart cut it off.
void runImport()
void runTagQueue()
// The toolbar icon shows the popup; never open the side panel on icon click
// (this setting persists, so reset it explicitly for older installs).
void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false }).catch(() => {})
chrome.runtime.onStartup.addListener(() => { void reconcileHighlights(); void migratePages().then(() => syncNow()) })

// Google Drive sync: every 15 min, shortly after local changes, and on startup (only when connected).
chrome.alarms.create('drive-sync', { periodInMinutes: 15 })
chrome.alarms.create('inbox-poll', { periodInMinutes: 2 })
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === 'drive-sync') void syncNow()
  else if (a.name === 'inbox-poll') { void pollInbox(); void runTagQueue() }
})
chrome.storage.onChanged.addListener((changes, area) => {
  // The model or its key was changed: what failed before may work now.
  if (area === 'sync' && changes.settings) void runTagQueue(true)
  if (area !== 'local') return
  if (changes[TAG_QUEUE_KEY] && hasNewJobs(changes[TAG_QUEUE_KEY])) void runTagQueue(true)
  void onReadPosChanged(changes)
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

/**
 * Requests from our pages and content scripts: one entry per message type. A handler that returns a promise
 * answers with its result (a rejection becomes {ok: false, error}); one that returns nothing sends no answer.
 */
type Handler<M> = (msg: M) => Promise<unknown> | void
interface Requests {
  ANKI_ADD: AnkiAddRequest
  ANKI_TEST: object
  ANKI_FIELDS: { model: string }
  HISTORY_ADD: { input: HistoryInput; force?: boolean }
  PAGE_DOWNLOAD: { id: string }
  PAGE_REFETCH: { id: string }
  PAGE_DELETE: { id: string }
  DRIVE_CONNECT: { mode?: 'chrome' | 'web' }
  WEBDAV_CONNECT: { config: WebDavConfig }
  DRIVE_DISCONNECT: object
  DRIVE_SYNC_NOW: object
  DRIVE_STATE: object
  OPEN_SAVED: object
  OPEN_OPTIONS: object
  SAVE_PAGE: SavePageRequest
  DICT_LOOKUP: DictionaryRequest
  WORD_SOUND: SoundRequest
  AI_CHAT: AiChatRequest
  TAG_RETRY: object
}
const handlers: { [K in keyof Requests]: Handler<Requests[K]> } = {
  ANKI_ADD: (m) => ankiAdd(m),
  ANKI_TEST: () => ankiTest(),
  ANKI_FIELDS: (m) => ankiFields(m.model),
  HISTORY_ADD: async (m) => {
    if (m.force || (await getSettings()).autoSaveHistory !== false) await addHistory(m.input)
    return { ok: true }
  },
  PAGE_DOWNLOAD: (m) => downloadPage(m.id),
  PAGE_REFETCH: (m) => refetchPage(m.id),
  PAGE_DELETE: async (m) => { await deletePage(m.id); void syncNow(); return { ok: true } },
  DRIVE_CONNECT: (m) => connect(m.mode ? { mode: m.mode } : undefined),
  WEBDAV_CONNECT: (m) => connectWebDav(m.config),
  DRIVE_DISCONNECT: () => disconnect(),
  DRIVE_SYNC_NOW: () => syncNow(),
  DRIVE_STATE: () => getDriveState(),
  OPEN_SAVED: () => { void openSavedPages() },
  OPEN_OPTIONS: () => { void openSettingsWindow() },
  SAVE_PAGE: async (m) => {
    if (m.article) return savePage(undefined, m.article)
    const tab = await (m.tabId != null ? chrome.tabs.get(m.tabId)
      : chrome.tabs.query({ active: true, lastFocusedWindow: true }).then(([t]) => t)).catch(() => undefined)
    return savePage(tab)
  },
  DICT_LOOKUP: (m) => lookupDictionary(m.word).catch((e) => ({ ok: false, error: `词典查询失败：${String(e?.message ?? e)}` })),
  WORD_SOUND: async (m) => {
    if (!m.accent) return { ok: true, phonetics: await phonetics(m.word) }
    const audio = await recording(m.word, m.accent)
    return { ok: !!audio, audio }
  },
  AI_CHAT: (m) => handleAiChat(m),
  TAG_RETRY: async () => { await runTagQueue(true); return { ok: true } },
}

chrome.runtime.onMessage.addListener((msg: { type?: string } | undefined, _sender, sendResponse) => {
  const type = msg?.type
  if (!type || !Object.prototype.hasOwnProperty.call(handlers, type)) return false
  const answer = (handlers as unknown as Record<string, Handler<unknown>>)[type](msg)
  if (!answer) return false
  answer.then(sendResponse, (e) => sendResponse({ ok: false, error: e instanceof Error ? e.message : String(e) }))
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
