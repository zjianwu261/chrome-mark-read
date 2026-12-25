/** E-books (EPUB / MOBI / AZW3 / FB2 / CBZ) imported into 稍后阅读 next to local PDFs. */
export const BOOK_MIME: Record<string, string> = {
  epub: 'application/epub+zip',
  mobi: 'application/x-mobipocket-ebook',
  azw3: 'application/vnd.amazon.ebook',
  azw: 'application/vnd.amazon.ebook',
  prc: 'application/x-mobipocket-ebook',
  fb2: 'application/x-fictionbook+xml',
  fbz: 'application/x-zip-compressed-fb2',
  cbz: 'application/vnd.comicbook+zip',
}
export const BOOK_ACCEPT = Object.keys(BOOK_MIME).map((e) => '.' + e).join(',')

/** 'epub' etc. for an e-book file name, else undefined. */
export function bookFormat(name: string): string | undefined {
  const ext = name.match(/\.([a-z0-9]+)$/i)?.[1].toLowerCase()
  return ext && ext in BOOK_MIME ? ext : undefined
}

/** PDFs and e-books: files rather than web articles (no original page, no re-fetch, never de-duplicated by URL). */
export const isFileEntry = (p: { kind?: string }) => p.kind === 'pdf' || p.kind === 'ebook'

/** An e-book turned into an article by 「转成网页」 (reads as an article, listed with the books). */
export const isConvertedBook = (p: { url?: string }) => !!p.url?.startsWith('markread://book/')

/** Imported files, and books converted to articles. */
export const isDocEntry = (p: { kind?: string; url?: string }) => isFileEntry(p) || isConvertedBook(p)

/**
 * Every page is in exactly one place: its folder; without one, 「PDF·书」 for files and converted books, else Inbox.
 * (★ and 归档 cut across these.)
 */
export const inDocs = (p: { kind?: string; url?: string; folder?: string }) => !p.folder && isDocEntry(p)
export const inInbox = (p: { kind?: string; url?: string; folder?: string }) => !p.folder && !isDocEntry(p)

/** Badge text in the lists. */
export const fileBadge = (p: { kind?: string; format?: string; url?: string }) => p.kind === 'pdf' ? 'PDF' : p.kind === 'ebook' ? (p.format ?? 'BOOK').toUpperCase() : isConvertedBook(p) ? '网页版' : ''
