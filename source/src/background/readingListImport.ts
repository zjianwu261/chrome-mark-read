import { fetchRemoteArticle } from '../reader/remote'
import { markRead } from '../shared/readingList'
import { savePage } from './savePage'
import { RL_IMPORT_KEY, type ImportJob } from '../shared/importJobs'
import { normalizeUrl, savedUrlSet } from '../shared/pages'
import { refetchPage } from './refetch'

/**
 * Reading List import runs here, not in the page: the user picks entries, closes the dialog,
 * and the queue keeps going. The queue lives in storage so the dialog / 稍后阅读 page can show
 * progress, and so a service-worker restart resumes where it stopped.
 */
const read = async (): Promise<ImportJob[]> => {
  const v = (await chrome.storage.local.get(RL_IMPORT_KEY))[RL_IMPORT_KEY]
  return Array.isArray(v) ? v : []
}
const write = (jobs: ImportJob[]) => chrome.storage.local.set({ [RL_IMPORT_KEY]: jobs })
const update = async (url: string, patch: Partial<ImportJob>) =>
  write((await read()).map((j) => (j.url === url ? { ...j, ...patch } : j)))

/** Add entries to the queue (finished ones from earlier batches are dropped; failed ones can be retried). */
export async function enqueueImport(items: { url: string; title: string }[]): Promise<{ queued: number; skipped: number }> {
  const jobs = (await read()).filter((j) => j.state !== 'done')
  const saved = await savedUrlSet()
  let queued = 0
  let skipped = 0
  for (const it of items) {
    const key = normalizeUrl(it.url)
    // Already saved, or the same page twice in one batch (e.g. twitter.com vs x.com, ?s=20).
    if (saved.has(key)) { skipped++; void markRead(it.url); continue }
    const cur = jobs.find((j) => normalizeUrl(j.url) === key)
    queued++
    if (cur) { if (cur.state === 'failed') Object.assign(cur, { state: 'waiting', error: undefined }) }
    else jobs.push({ url: it.url, title: it.title, state: 'waiting' })
  }
  await write(jobs)
  void runImport()
  return { queued, skipped }
}

/** 重新抓取 saved pages (phone requests): queued with the imports so they run one at a time. */
export async function enqueueRefetch(items: { url: string; title: string; pageId: string }[]): Promise<void> {
  const jobs = (await read()).filter((j) => !(j.state === 'done' && items.some((it) => it.pageId === j.refetch)))
  for (const it of items) {
    const cur = jobs.find((j) => j.refetch === it.pageId)
    if (cur) { if (cur.state === 'failed') Object.assign(cur, { state: 'waiting', error: undefined }) }
    else jobs.push({ url: it.url, title: it.title, state: 'waiting', refetch: it.pageId })
  }
  await write(jobs)
  void runImport()
}

export async function clearImport(): Promise<void> {
  await write((await read()).filter((j) => j.state === 'waiting' || j.state === 'working'))
}

let running = false

/** Work through the queue one page at a time (each extraction opens a background tab). */
export async function runImport(): Promise<void> {
  if (running) return
  running = true
  try {
    for (;;) {
      const jobs = await read()
      // A 'working' job here was interrupted by a service-worker restart: do it again.
      const job = jobs.find((j) => j.state === 'working') ?? jobs.find((j) => j.state === 'waiting')
      if (!job) break
      await update(job.url, { state: 'working', error: undefined })
      if (job.refetch) {
        const res = await refetchPage(job.refetch)
        await update(job.url, res.ok ? { state: 'done' } : { state: 'failed', error: res.error })
        continue
      }
      try {
        // Saved some other way since it was queued: don't save it twice.
        if ((await savedUrlSet()).has(normalizeUrl(job.url))) {
          await markRead(job.url)
          await update(job.url, { state: 'done', skipped: true })
          continue
        }
        const a = await fetchRemoteArticle(job.url, job.title)
        const res = await savePage(undefined, { title: a.title, content: a.content, byline: a.byline, siteName: a.siteName, url: a.url })
        if (!res.ok) throw new Error(res.error || '保存失败')
        await markRead(job.url)
        await update(job.url, { state: 'done' })
      } catch (e) {
        await update(job.url, { state: 'failed', error: e instanceof Error ? e.message : String(e) })
      }
    }
  } finally {
    running = false
  }
}
