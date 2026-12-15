/** Background Reading List import queue (see background/readingListImport.ts), shared with the pages that show it. */
export const RL_IMPORT_KEY = 'readingListImport'

export interface ImportJob {
  url: string
  title: string
  state: 'waiting' | 'working' | 'done' | 'failed'
  error?: string
  /** Done without saving: the page was already in 稍后阅读. */
  skipped?: boolean
}
