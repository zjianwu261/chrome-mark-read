import type { StoredArticle } from './idb'

/** What an imported file is about, for the AI tags: its own title / description and first words. '' when it can't be read. Needs a page (not the service worker). */
export async function fileExcerpt(art: Pick<StoredArticle, 'pdf' | 'book'>, format = 'epub'): Promise<string> {
  const read = async () => {
    if (art.pdf) return (await import('./pdfToHtml')).pdfExcerpt(art.pdf)
    if (art.book && format !== 'cbz') return (await import('./bookToHtml')).bookExcerpt(art.book, format)
    return ''
  }
  return Promise.race([read().catch(() => ''), new Promise<string>((r) => setTimeout(() => r(''), 10_000))])
}
