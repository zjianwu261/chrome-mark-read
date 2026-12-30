import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { HTML_URL_PREFIX, importFiles } from '../src/shared/importFiles'
import type { SavedPageEntry } from '../src/shared/messages'
import { OCR_CONFIG_KEY, pdfToArticleViaOcr, saveOcrConfig } from '../src/shared/ocr'
import { latexToMathML, ocrMarkdownToHtml } from '../src/shared/ocrMarkdown'
import { buildZip } from '../src/shared/zip'
import { fakeChrome } from './fakes'
import { getArticle, resetIdb } from './fakeIdb'

beforeEach(() => { resetIdb() })

test('latexToMathML converts fractions, roots, scripts, Greek letters, and matrices into native MathML', () => {
  const frac = latexToMathML('\\frac{\\alpha + 1}{\\sqrt{x_i^2}}', true)
  assert.ok(frac.startsWith('<math display="block">'))
  assert.ok(frac.includes('<mfrac>'))
  assert.ok(frac.includes('<mi>α</mi>'))
  assert.ok(frac.includes('<msqrt>'))
  assert.ok(frac.includes('<msubsup>'))

  const mat = latexToMathML('\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}')
  assert.ok(mat.includes('<mtable>'))
  assert.ok(mat.includes('<mtr>'))
  assert.ok(mat.includes('<mtd>'))
})

test('ocrMarkdownToHtml handles headings, GFM & HTML tables, MathML, embedded images, and preserves currency', () => {
  const imgs = new Map<string, string>([
    ['images/fig1.png', 'data:image/png;base64,AAA'],
    ['fig1.png', 'data:image/png;base64,AAA'],
    ['img-0', 'data:image/jpeg;base64,BBB'],
  ])
  const md = `# Deep Learning Review

The model costs $500 and achieves $E = mc^2$ accuracy.

$$
\\sum_{i=1}^{n} x_i
$$

![Architecture Diagram](images/fig1.png)

![img-0.jpeg](img-0.jpeg)

| Metric | Score |
| --- | --- |
| BLEU | **92.4** |

<html><body><table><tr><th>Loss</th><td>$\\alpha \\leq 0.05$</td></tr></table></body></html>`

  const { detectedTitle, html } = ocrMarkdownToHtml(md, imgs)
  assert.equal(detectedTitle, 'Deep Learning Review')
  assert.ok(html.includes('<h1>Deep Learning Review</h1>'))
  // Currency "$500" must NOT be mangled into math, while "$E = mc^2$" becomes <math>
  assert.ok(html.includes('$500'))
  assert.ok(html.includes('<math><mi>E</mi>'))
  assert.ok(html.includes('<math display="block">'))
  // Named caption becomes <figure><figcaption>; placeholder img-0.jpeg becomes clean <img>
  assert.ok(html.includes('<figure><img src="data:image/png;base64,AAA" alt="Architecture Diagram"><figcaption>Architecture Diagram</figcaption></figure>'))
  assert.ok(html.includes('<img src="data:image/jpeg;base64,BBB" alt="">'))
  // Both GFM and MinerU HTML tables preserved with inline formatting/math
  assert.ok(html.includes('<thead><tr><th>Metric</th><th>Score</th></tr></thead>'))
  assert.ok(html.includes('<strong>92.4</strong>'))
  assert.ok(html.includes('<table><tr><th>Loss</th><td><math><mi>α</mi><mo>≤</mo><mn>0.05</mn></math></td></tr></table>'))
})

test('pdfToArticleViaOcr works end-to-end with Mistral OCR (/v1/ocr)', async () => {
  const origFetch = globalThis.fetch
  let capturedUrl = ''
  let capturedBody: Record<string, unknown> = {}
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    capturedUrl = String(input)
    capturedBody = JSON.parse(String(init?.body ?? '{}'))
    return new Response(JSON.stringify({
      pages: [
        {
          index: 0,
          markdown: '# Paper Title\n\nIntro with $\\beta$.\n\n![Figure 1](img-0.jpeg)',
          images: [{ id: 'img-0', image_base64: 'data:image/jpeg;base64,JVBERi0=' }],
        },
        {
          index: 1,
          markdown: '## Results\n\nStrong gains across benchmarks.',
          images: [],
        },
      ],
      usage_info: { pages_processed: 2 },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }) as typeof fetch

  try {
    const pdf = new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46])], { type: 'application/pdf' })
    const art = await pdfToArticleViaOcr(pdf, 'paper', { provider: 'mistral', apiKey: 'msk-test' })

    assert.equal(capturedUrl, 'https://api.mistral.ai/v1/ocr')
    assert.equal(capturedBody.model, 'mistral-ocr-latest')
    assert.equal(capturedBody.include_image_base64, true)
    assert.equal(art.pages, 2)
    assert.equal(art.provider, 'mistral')
    assert.ok(art.content.includes('<h1>Paper Title</h1>'))
    assert.ok(art.content.includes('data:image/jpeg;base64,JVBERi0='))
    assert.ok(art.content.includes('<mi>β</mi>'))
    assert.ok(art.content.includes('<h2>Results</h2>'))
  } finally {
    globalThis.fetch = origFetch
  }
})

test('pdfToArticleViaOcr works end-to-end with MinerU v4 (init -> presigned PUT without Content-Type -> poll -> ZIP unpack)', async () => {
  const origFetch = globalThis.fetch
  let putHadContentType = false
  let pollCount = 0
  const resultZip = buildZip([
    { name: 'full.md', data: '# MinerU Paper\n\nFormula: $x^2 + y^2$.\n\n![Plot](images/fig1.png)' },
    { name: 'images/fig1.png', data: new Uint8Array([0x89, 0x50, 0x4e, 0x47]) },
  ])

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input)
    if (url.endsWith('/api/v4/file-urls/batch')) {
      return new Response(JSON.stringify({
        code: 0,
        data: { batch_id: 'b-123', file_urls: ['https://oss.example/upload-1?sig=abc'] },
      }), { status: 200 })
    }
    if (url.startsWith('https://oss.example/upload-1')) {
      const headers = new Headers(init?.headers)
      putHadContentType = headers.has('content-type')
      return new Response(null, { status: 200 })
    }
    if (url.includes('/api/v4/extract-results/batch/b-123')) {
      pollCount++
      if (pollCount === 1) {
        return new Response(JSON.stringify({
          code: 0,
          data: { extract_result: [{ state: 'running', extract_progress: { extracted_pages: 1, total_pages: 3 } }] },
        }), { status: 200 })
      }
      return new Response(JSON.stringify({
        code: 0,
        data: { extract_result: [{ state: 'done', full_zip_url: 'https://oss.example/result.zip', extract_progress: { extracted_pages: 3, total_pages: 3 } }] },
      }), { status: 200 })
    }
    if (url === 'https://oss.example/result.zip') {
      return new Response(resultZip, { status: 200 })
    }
    throw new Error(`Unexpected fetch URL: ${url}`)
  }) as typeof fetch

  try {
    const pdf = new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46])], { type: 'application/pdf' })
    const progressMsgs: string[] = []
    const art = await pdfToArticleViaOcr(
      pdf,
      'mineru-paper',
      { provider: 'mineru', apiKey: 'mineru-tok', model: 'vlm' },
      (m) => progressMsgs.push(m),
      { pollIntervalMs: 1 },
    )

    assert.equal(putHadContentType, false, 'MinerU pre-signed PUT must not send Content-Type header')
    assert.equal(pollCount, 2)
    assert.equal(art.pages, 3)
    assert.equal(art.provider, 'mineru')
    assert.ok(art.content.includes('<h1>MinerU Paper</h1>'))
    assert.ok(art.content.includes('<msup><mi>x</mi><mrow><mn>2</mn></mrow></msup>'))
    assert.ok(art.content.includes('data:image/png;base64,iVBORw=='))
    assert.ok(progressMsgs.some((m) => m.includes('1/3')))
  } finally {
    globalThis.fetch = origFetch
  }
})

test('importFiles with pdfOcr imports external English PDF directly as a native HTML article', async () => {
  const c = fakeChrome({ savedPages: [] }, {})
  await saveOcrConfig({ provider: 'mistral', apiKey: 'msk-key' })
  assert.ok(c.storage.local.data[OCR_CONFIG_KEY])

  const origFetch = globalThis.fetch
  globalThis.fetch = (async () => new Response(JSON.stringify({
    pages: [{ index: 0, markdown: '## Abstract\n\nUbiquitous models transform scientific reading.', images: [] }],
    usage_info: { pages_processed: 1 },
  }), { status: 200 })) as typeof fetch

  try {
    const file = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], 'journal.pdf', { type: 'application/pdf' })
    const res = await importFiles([file], ['英文期刊'], undefined, { pdfOcr: true })
    assert.equal(res.failed, false)
    assert.ok(res.lastId)

    const pages = c.storage.local.data.savedPages as SavedPageEntry[]
    assert.equal(pages.length, 1)
    assert.equal(pages[0].kind, undefined)
    assert.equal(pages[0].siteName, 'PDF · OCR 网页版')
    assert.ok(pages[0].url.startsWith(HTML_URL_PREFIX))
    assert.deepEqual(pages[0].tags, ['英文期刊'])

    const art = await getArticle(pages[0].id)
    assert.ok(art?.content.includes('Ubiquitous models'))
  } finally {
    globalThis.fetch = origFetch
  }
})
