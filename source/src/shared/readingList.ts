/** Chrome's Reading List (chrome.readingList, Chrome 120+). @types/chrome here predates it, hence the local types. */
export interface ReadingListEntry {
  url: string
  title: string
  hasBeenRead: boolean
  creationTime: number
  lastUpdateTime: number
}

interface ReadingListApi {
  query(info: { url?: string; title?: string; hasBeenRead?: boolean }): Promise<ReadingListEntry[]>
  updateEntry(info: { url: string; title?: string; hasBeenRead?: boolean }): Promise<void>
}

const api = (): ReadingListApi | undefined => (chrome as unknown as { readingList?: ReadingListApi }).readingList

export const readingListSupported = () => !!api()

export async function listReadingList(): Promise<ReadingListEntry[]> {
  const rl = api()
  if (!rl) throw new Error('这个版本的 Chrome 不支持读取阅读清单（需要 Chrome 120 或更新版本）。')
  return (await rl.query({})).sort((a, b) => b.creationTime - a.creationTime)
}

export async function markRead(url: string): Promise<void> {
  await api()?.updateEntry({ url, hasBeenRead: true }).catch(() => {})
}
