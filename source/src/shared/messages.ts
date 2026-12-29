import type { Accent, Phonetics } from '../ai/pronounce'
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

export interface ExplainSelectionRequest {
  type: 'EXPLAIN_SELECTION'
  text: string
}

/** content script -> background: instant dictionary lookup (no model call). */
export interface DictionaryRequest {
  type: 'DICT_LOOKUP'
  word: string
}

export interface DictionaryResponse {
  ok: boolean
  text?: string
  error?: string
}

/** content script -> background: a word's IPA, or (with `accent`) its recording. */
export interface SoundRequest {
  type: 'WORD_SOUND'
  word: string
  accent?: Accent
}

export interface SoundResponse {
  ok: boolean
  phonetics?: Phonetics
  /** MP3, base64. */
  audio?: string
}

/** Instant dictionary lookup; resolves to Markdown (or a readable error). */
export function lookupWord(word: string): Promise<DictionaryResponse> {
  return chrome.runtime.sendMessage({ type: 'DICT_LOOKUP', word } satisfies DictionaryRequest)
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

/** popup / toolbar -> background: request to save the current page's article content. */
export interface SavePageRequest {
  type: 'SAVE_PAGE'
  /** Defaults to the active tab of the last focused window. */
  tabId?: number
  /** Save this already-extracted article instead of reading a tab (reader tab, remote entries). */
  article?: { title: string; content: string; byline: string; siteName: string; url: string }
}

export interface SavePageResponse {
  ok: boolean
  /** uploaded = on Google Drive; offline = kept locally until Drive is connected; error = upload failed, will retry. */
  status?: 'uploaded' | 'offline' | 'error'
  /** Ready-to-show Chinese result line. */
  message?: string
  error?: string
  /** The page was already in 稍后阅读: its record was updated instead of adding a second one. */
  existed?: { savedAt: string; wasArchived?: boolean }
}

/** background -> content script: progress / result of a save started by the shortcut or the page menu. */
export interface SaveToastMessage {
  type: 'SAVE_TOAST'
  state: 'saving' | 'saved' | 'existed' | 'error'
  text: string
}

/** background -> content script: extract clean article HTML via Readability. */
export interface ExtractArticleRequest {
  type: 'EXTRACT_ARTICLE'
  /** Helper window only: click "Show more" buttons before extracting (never set on user tabs). */
  expand?: boolean
}

export interface ExtractArticleResponse {
  ok: boolean
  title?: string
  content?: string
  byline?: string
  siteName?: string
  url?: string
  error?: string
}

/** reader side panel -> content script: highlight this passage on the page. */
export interface HighlightTextRequest {
  type: 'HIGHLIGHT_TEXT'
  text: string
  /** Text just before the selection, to pick the right occurrence. */
  prefix: string
}

export interface HighlightTextResponse {
  ok: boolean
  error?: string
}

export const SAVED_PAGES_KEY = 'savedPages'
/** Explanations saved without a page highlight (standalone explanation window). */
export const SAVED_EXPLANATIONS_KEY = 'savedExplanations'
export interface SavedExplanation { id: string; text: string; answer: string; action: string; url?: string; at: string }

/**
 * A saved page. The article itself is in IndexedDB (key = id) and, once uploaded, on Google
 * Drive (`MarkRead/pages/…html`); the record list is mirrored to Drive as pages.json.
 */
export interface SavedPageEntry {
  id: string
  title: string
  url: string
  siteName: string
  byline?: string
  savedAt: string
  size: number
  /** Drive file id of the uploaded HTML. */
  driveFileId?: string
  /** ms: when the Drive file's content was last written. Other edits (stars, tags…) only change `updatedAt`. */
  contentAt?: number
  /** Waiting for an upload (not connected, or the last attempt failed). Local only. */
  pending?: boolean
  uploadError?: string
  /** 'pdf' = a local PDF file imported into 稍后阅读 (stored as a Blob, uploaded as .pdf). Absent = web article. */
  kind?: 'pdf' | 'ebook'
  /** E-books: the file type ('epub', 'mobi', 'azw3', 'fb2', 'cbz' …), also the Drive file's extension. */
  format?: string
  /** Archived: out of Inbox, listed under 归档. Shared between devices. */
  archived?: boolean
  /** Topic tags, see shared/tags.ts. Shared between devices. */
  tags?: string[]
  /** The page's folder, from before tags (0.51 and older): counts as a tag. */
  folder?: string
  /** The folder it is in, in 「★ 星标」 and 「归档」, see shared/shelves.ts. Shared between devices. */
  shelf?: string
  /** Read to the end (set by itself, see background/finished.ts, or by hand); false = put back into Inbox by hand. Shared between devices. */
  done?: boolean
  /** 5 = starred (see shared/Star.tsx). Shared between devices. */
  rating?: number
  /** Its text was edited by hand: saving the page again leaves it alone, 重新抓取 asks first. Shared between devices. */
  edited?: boolean
  deleted?: boolean
  /** The Drive file was moved to trash by this device. Local only. */
  fileTrashed?: boolean
  /** ms since epoch; newest wins when merging devices. */
  updatedAt: number
  /** Legacy (local-folder era) fields, only present until migrated. */
  location?: 'dir' | 'downloads'
  downloadId?: number
  dirFile?: string
  filename?: string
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

/** content -> background: highlight-and-add-to-Anki button. */
export interface AnkiAddRequest {
  type: 'ANKI_ADD'
  text: string
  context: string
  url: string
  title: string
}

export interface AnkiResponse {
  ok: boolean
  message?: string
  error?: string
}
