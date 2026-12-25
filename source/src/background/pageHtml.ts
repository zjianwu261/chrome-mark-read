/** Builds the single-file HTML that goes to Google Drive, and reads it back. */
const MAX_IMAGE_BYTES = 8 * 1024 * 1024
const MAX_TOTAL_IMAGE_BYTES = 40 * 1024 * 1024

export function sanitizeFilename(raw: string): string {
  return raw
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/\s+/g, ' ')
    .replace(/^[.\s]+|[.\s]+$/g, '')
    .slice(0, 100) || 'page'
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(binary)
}

/** Replace remote <img> sources with data: URLs so the file works offline. */
export async function inlineImages(html: string): Promise<string> {
  html = html.replace(/<source\b[^>]*>/gi, '')
  const tags = html.match(/<img\b[^>]*>/gi) ?? []
  const urls = new Set<string>()
  for (const tag of tags) {
    const src = /\ssrc="([^"]+)"/i.exec(tag)?.[1]
    if (src && /^https?:/i.test(src)) urls.add(src)
  }

  const inlined = new Map<string, string>()
  let total = 0
  await Promise.all([...urls].map(async (encoded) => {
    try {
      const res = await fetch(encoded.replace(/&amp;/g, '&'), { credentials: 'include' })
      if (!res.ok) return
      const type = res.headers.get('content-type')?.split(';')[0] || 'image/png'
      if (!type.startsWith('image/')) return
      const buf = await res.arrayBuffer()
      if (buf.byteLength > MAX_IMAGE_BYTES || total + buf.byteLength > MAX_TOTAL_IMAGE_BYTES) return
      total += buf.byteLength
      inlined.set(encoded, `data:${type};base64,${toBase64(buf)}`)
    } catch { /* keep the remote URL */ }
  }))

  return html.replace(/<img\b[^>]*>/gi, (tag) => {
    const src = /\ssrc="([^"]+)"/i.exec(tag)?.[1]
    const data = src && inlined.get(src)
    if (!data) return tag
    return tag
      .replace(/\s(?:srcset|sizes|loading)="[^"]*"/gi, '')
      .replace(/\ssrc="[^"]+"/i, ` src="${data}"`)
  })
}

export interface PageMeta { id: string; title: string; url: string; siteName: string; byline: string; savedAt: string }

/** Meta is embedded as JSON (with `<` escaped) so the article can be parsed back from the Drive file. */
export function buildCleanHtml(a: PageMeta & { content: string }): string {
  const savedAt = new Date(a.savedAt)
  const metaJson = JSON.stringify({ id: a.id, title: a.title, url: a.url, siteName: a.siteName, byline: a.byline, savedAt: a.savedAt }).replace(/</g, '\\u003c')
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(a.title)}</title>
<meta name="source-url" content="${escapeHtml(a.url)}">
<meta name="saved-at" content="${savedAt.toISOString()}">
<meta name="generator" content="MarkRead">
<style>
*{box-sizing:border-box}
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;line-height:1.8;color:#1f2328;background:#fcfcfa;margin:0 auto;padding:48px 22px 96px;max-width:740px;font-size:17px}
h1{font-size:1.7em;line-height:1.3;margin:0 0 12px}
.meta{font-size:.82em;color:#6b7280;margin-bottom:32px;padding-bottom:16px;border-bottom:1px solid #e5e7eb;line-height:1.7}
.meta a{color:inherit;word-break:break-all}
article p{margin:.9em 0}
article h2{font-size:1.35em;margin:1.7em 0 .6em}
article h3{font-size:1.15em;margin:1.4em 0 .5em}
article img,article video{max-width:100%;height:auto;border-radius:6px}
article a{color:#2563eb}
article blockquote{margin:1em 0;padding:.4em 1em;border-left:3px solid #d1d5db;color:#4b5563;background:#f6f7f8}
article pre{background:#f3f4f6;padding:12px 16px;border-radius:8px;overflow-x:auto;font-size:.88em;line-height:1.55}
article code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.9em}
article :not(pre)>code{background:#f3f4f6;padding:1px 5px;border-radius:4px}
article table{border-collapse:collapse;display:block;overflow-x:auto;margin:1em 0}
article th,article td{border:1px solid #d1d5db;padding:6px 10px}
article figure{margin:1.2em 0}
article figcaption{font-size:.85em;color:#6b7280;text-align:center}
@media (prefers-color-scheme:dark){
body{background:#18181b;color:#e4e4e7}
.meta{color:#a1a1aa;border-color:#3f3f46}
article a{color:#60a5fa}
article blockquote{background:#232326;color:#c4c4c8;border-color:#52525b}
article pre,article :not(pre)>code{background:#27272a}
article th,article td{border-color:#3f3f46}
}
@media print{body{padding:0;max-width:none}}
</style>
</head>
<body>
<h1>${escapeHtml(a.title)}</h1>
<div class="meta">
${[a.byline, a.siteName].filter(Boolean).map(escapeHtml).join(' · ')}${a.byline || a.siteName ? '<br>' : ''}
${/^(https?|file):/i.test(a.url) ? `原文：<a href="${escapeHtml(a.url)}">${escapeHtml(a.url)}</a><br>` : ''}
保存于 ${savedAt.toLocaleString('zh-CN')}
</div>
<article id="instaexplain-content">
${a.content}
</article>
<script type="application/json" id="instaexplain-article">${metaJson}</script>
</body>
</html>
`
}


/** Inverse of buildCleanHtml (string based, so it also works in the service worker). */
export function parsePageHtml(html: string): (PageMeta & { content: string }) | undefined {
  const meta = /<script type="application\/json" id="instaexplain-article">([\s\S]*?)<\/script>/.exec(html)?.[1]
  const open = '<article id="instaexplain-content">'
  const start = html.indexOf(open)
  const end = html.lastIndexOf('</article>')
  if (!meta || start < 0 || end < start) return
  try {
    return { ...(JSON.parse(meta) as PageMeta), content: html.slice(start + open.length, end).trim() }
  } catch {
    return
  }
}
