/** The background queue of links to save (see background/linkQueue.ts). The key dates from the former Reading List import. */
export const RL_IMPORT_KEY = 'readingListImport'

export interface ImportJob {
  url: string
  title: string
  state: 'waiting' | 'working' | 'done' | 'failed'
  error?: string
  /** Done without saving: the page was already in 稍后阅读. */
  skipped?: boolean
  /** 重新抓取 requested from the phone: save even though it's already saved (overwrites, keeps 归档). */
  refetch?: string
}
