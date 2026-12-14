import { HISTORY, allRecords, putRecords } from './idb'

/** One finished dictionary lookup / AI answer. Kept in IndexedDB; synced through Google Drive. */
export interface HistoryRecord {
  id: string
  kind: 'dict' | 'ai'
  /** Label of the toolbar button (解释 / 词典 / …). */
  action: string
  /** The selection, or the follow-up question. */
  text: string
  context?: string
  /** Full markdown answer. */
  answer: string
  url: string
  title: string
  /** ISO time of the lookup. */
  at: string
  device: string
  deleted?: boolean
  /** ms since epoch; the newest wins when merging devices. */
  updatedAt: number
}

export type HistoryInput = Pick<HistoryRecord, 'kind' | 'action' | 'text' | 'answer' | 'url' | 'title'> & { context?: string }

export const HISTORY_REV_KEY = 'historyRev'
const DEVICE_KEY = 'deviceId'
const DEDUPE_MS = 60_000
const CONTEXT_MAX = 500

/** Content scripts / pages: hand a finished answer to the background, which stores it (extension-origin IndexedDB). */
export function recordHistory(input: HistoryInput, force = false) {
  try {
    void chrome.runtime.sendMessage({ type: 'HISTORY_ADD', input, force }).catch(() => {})
  } catch { /* extension reloaded: nothing to record into */ }
}

async function deviceId(): Promise<string> {
  const got = (await chrome.storage.local.get(DEVICE_KEY))[DEVICE_KEY]
  if (typeof got === 'string') return got
  const id = crypto.randomUUID()
  await chrome.storage.local.set({ [DEVICE_KEY]: id })
  return id
}

/** Tell listeners (manager UI, Drive sync) that history changed. */
export const touchHistory = () => chrome.storage.local.set({ [HISTORY_REV_KEY]: Date.now() })

export const listHistory = async () => (await allRecords<HistoryRecord>(HISTORY))
  .filter((r) => r && typeof r === 'object' && r.id)
  .map((r): HistoryRecord => ({
    ...r,
    kind: r.kind === 'dict' ? 'dict' : 'ai',
    action: String(r.action ?? ''),
    text: String(r.text ?? ''),
    answer: String(r.answer ?? ''),
    url: String(r.url ?? ''),
    title: String(r.title ?? ''),
    at: String(r.at ?? ''),
  }))

/** Background only. Same text+action with an identical answer within 60 s stays a single entry. */
export async function addHistory(input: HistoryInput): Promise<HistoryRecord | undefined> {
  if (!input.answer?.trim() || !input.text?.trim()) return
  const now = Date.now()
  const existing = (await listHistory()).find((r) => !r.deleted && r.text === input.text && r.action === input.action
    && r.answer === input.answer && now - Date.parse(r.at) < DEDUPE_MS)
  if (existing) return existing
  const record: HistoryRecord = {
    id: crypto.randomUUID(),
    kind: input.kind,
    action: input.action,
    text: input.text,
    ...(input.context ? { context: input.context.slice(0, CONTEXT_MAX) } : {}),
    answer: input.answer,
    url: input.url,
    title: input.title,
    at: new Date(now).toISOString(),
    device: await deviceId(),
    updatedAt: now,
  }
  await putRecords(HISTORY, [record])
  await touchHistory()
  return record
}

export async function putHistory(records: HistoryRecord[]) {
  await putRecords(HISTORY, records)
  await touchHistory()
}

export async function softDeleteHistory(id: string) {
  const rec = (await listHistory()).find((r) => r.id === id)
  if (rec) await putHistory([{ ...rec, deleted: true, updatedAt: Date.now() }])
}

/** Newest updatedAt wins per id; on a tie a deletion wins. */
export function mergeRecords<T extends { id: string; updatedAt: number; deleted?: boolean }>(a: T[], b: T[]): T[] {
  const out = new Map<string, T>()
  for (const r of [...a, ...b]) {
    const cur = out.get(r.id)
    if (!cur || r.updatedAt > cur.updatedAt || (r.updatedAt === cur.updatedAt && r.deleted && !cur.deleted)) out.set(r.id, r)
  }
  return [...out.values()]
}
export const mergeHistory = (a: HistoryRecord[], b: HistoryRecord[]) => mergeRecords(a, b)

export const sameHistoryRecord = (a?: { updatedAt: number; deleted?: boolean }, b?: { updatedAt: number; deleted?: boolean }) =>
  !!a && !!b && a.updatedAt === b.updatedAt && !!a.deleted === !!b.deleted
