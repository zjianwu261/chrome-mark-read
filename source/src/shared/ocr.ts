/**
 * High-fidelity PDF -> HTML conversion via external OCR APIs:
 * - Mistral OCR (`POST /v1/ocr`, synchronous, returns Markdown + extracted base64 images)
 * - MinerU API v4 (`POST /api/v4/file-urls/batch` -> presigned OSS PUT -> poll status -> unpack ZIP)
 *
 * Credentials stay in `chrome.storage.local` (`ocrConfig`), never synced to Chrome Sync or pages.json.
 */
import { ocrMarkdownToHtml } from './ocrMarkdown'
import { readZip } from './zip'

export type OcrProvider = 'mistral' | 'mineru'

export interface OcrConfig {
  provider: OcrProvider
  apiKey: string
  /** Mistral: `mistral-ocr-latest` | MinerU: `vlm` (default) or `pipeline`. */
  model?: string
  /** Optional custom API base URL (for proxies / self-hosted gateways). */
  baseUrl?: string
}

export const OCR_CONFIG_KEY = 'ocrConfig'
export const MISTRAL_OCR_BASE = 'https://api.mistral.ai'
export const MISTRAL_OCR_MODEL = 'mistral-ocr-latest'
export const MINERU_BASE = 'https://mineru.net'
export const MINERU_MODELS = ['vlm', 'pipeline'] as const

export interface OcrArticle {
  title: string
  content: string
  pages: number
  provider: OcrProvider
}

export async function loadOcrConfig(): Promise<OcrConfig | undefined> {
  const raw = (await chrome.storage.local.get(OCR_CONFIG_KEY))[OCR_CONFIG_KEY] as Partial<OcrConfig> | undefined
  if (!raw?.apiKey?.trim()) return undefined
  return {
    provider: raw.provider === 'mineru' ? 'mineru' : 'mistral',
    apiKey: raw.apiKey.trim(),
    model: raw.model?.trim() || undefined,
    baseUrl: raw.baseUrl?.trim() || undefined,
  }
}

export async function saveOcrConfig(cfg: OcrConfig | undefined): Promise<void> {
  if (!cfg || !cfg.apiKey.trim()) {
    await chrome.storage.local.remove(OCR_CONFIG_KEY)
    return
  }
  await chrome.storage.local.set({
    [OCR_CONFIG_KEY]: {
      provider: cfg.provider,
      apiKey: cfg.apiKey.trim(),
      ...(cfg.model?.trim() ? { model: cfg.model.trim() } : {}),
      ...(cfg.baseUrl?.trim() ? { baseUrl: cfg.baseUrl.trim() } : {}),
    } satisfies OcrConfig,
  })
}

export const ocrProviderLabel = (p: OcrProvider) => p === 'mineru' ? 'MinerU' : 'Mistral OCR'

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(binary)
}

function guessImageMime(name: string): string {
  const ext = name.match(/\.([a-z0-9]+)$/i)?.[1].toLowerCase()
  if (ext === 'png') return 'image/png'
  if (ext === 'webp') return 'image/webp'
  if (ext === 'gif') return 'image/gif'
  return 'image/jpeg'
}

/** Register an extracted image under full path, basename, and stem so Markdown refs always resolve. */
function indexImage(map: Map<string, string>, rawKey: string, dataUri: string) {
  const key = rawKey.replace(/^\/+/, '').replace(/^\.\//, '')
  if (!key) return
  map.set(key, dataUri)
  map.set(key.toLowerCase(), dataUri)
  const base = key.split('/').pop() ?? key
  map.set(base, dataUri)
  map.set(base.toLowerCase(), dataUri)
  const stem = base.replace(/\.[a-z0-9]+$/i, '')
  if (stem) {
    map.set(stem, dataUri)
    map.set(stem.toLowerCase(), dataUri)
  }
}

async function readErrorSnippet(res: Response): Promise<string> {
  const text = await res.text().catch(() => '')
  try {
    const j = JSON.parse(text) as { message?: string; msg?: string; error?: { message?: string } | string }
    const msg = j.message ?? j.msg ?? (typeof j.error === 'string' ? j.error : j.error?.message)
    if (msg) return String(msg).slice(0, 180)
  } catch { /* plain text */ }
  return text.slice(0, 180)
}

// ---- Engine 1: Mistral OCR (/v1/ocr) ----

interface MistralOcrPage {
  index?: number
  markdown?: string
  images?: Array<{ id?: string; image_base64?: string }>
}

interface MistralOcrResponse {
  pages?: MistralOcrPage[]
  usage_info?: { pages_processed?: number }
}

async function runMistralOcr(
  file: Blob,
  config: OcrConfig,
  onProgress?: (msg: string) => void,
): Promise<{ markdown: string; images: Map<string, string>; pages: number }> {
  onProgress?.('正在编码 PDF 并发送到 Mistral OCR…')
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (bytes.byteLength > 48 * 1024 * 1024) {
    throw new Error('PDF 文件超过 48 MB，超出 Mistral OCR 单次上限。')
  }
  const b64 = bytesToBase64(bytes)
  const base = (config.baseUrl || MISTRAL_OCR_BASE).replace(/\/+$/, '')
  const endpoint = /\/v1\/ocr$/i.test(base) ? base : `${base}/v1/ocr`

  let res: Response
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model || MISTRAL_OCR_MODEL,
        document: {
          type: 'document_url',
          document_url: `data:application/pdf;base64,${b64}`,
        },
        include_image_base64: true,
      }),
    })
  } catch {
    throw new Error(`无法连接 Mistral OCR（${endpoint}），请检查网络或代理设置。`)
  }

  if (!res.ok) {
    const detail = await readErrorSnippet(res)
    if (res.status === 401 || res.status === 403) throw new Error('Mistral API Key 无效或无权限，请到设置页检查。')
    if (res.status === 429) throw new Error('Mistral OCR 请求过于频繁或额度不足（429），请稍后再试。')
    throw new Error(`Mistral OCR 失败（${res.status}）${detail ? `：${detail}` : ''}`)
  }

  onProgress?.('正在整理 Markdown 与高清插图…')
  const data = (await res.json()) as MistralOcrResponse
  const pages = [...(data.pages ?? [])].sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
  const images = new Map<string, string>()
  const mdParts: string[] = []

  for (const page of pages) {
    for (const img of page.images ?? []) {
      if (!img.id || !img.image_base64) continue
      const uri = img.image_base64.startsWith('data:')
        ? img.image_base64
        : `data:${guessImageMime(img.id)};base64,${img.image_base64}`
      indexImage(images, img.id, uri)
    }
    if (page.markdown?.trim()) mdParts.push(page.markdown.trim())
  }

  return {
    markdown: mdParts.join('\n\n'),
    images,
    pages: data.usage_info?.pages_processed ?? pages.length,
  }
}

// ---- Engine 2: MinerU Official API v4 ----

interface MinerUInitResp {
  code?: number
  msg?: string
  data?: { batch_id?: string; file_urls?: string[] }
}

interface MinerUStatusItem {
  file_name?: string
  state?: string
  err_msg?: string
  full_zip_url?: string
  extract_progress?: { extracted_pages?: number; total_pages?: number }
}

interface MinerUStatusResp {
  code?: number
  msg?: string
  data?: { extract_result?: MinerUStatusItem[] }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function runMinerUOcr(
  file: Blob,
  filename: string,
  config: OcrConfig,
  onProgress?: (msg: string) => void,
  pollIntervalMs = 3000,
): Promise<{ markdown: string; images: Map<string, string>; pages: number }> {
  const base = (config.baseUrl || MINERU_BASE).replace(/\/+$/, '')
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${config.apiKey}`,
  }
  const safeName = (/\.pdf$/i.test(filename) ? filename : `${filename || 'document'}.pdf`).replace(/[\\/:*?"<>|]/g, '_')

  // Step 1: Request pre-signed OSS upload URL
  onProgress?.('正在向 MinerU 申请上传任务…')
  let initRes: Response
  try {
    initRes = await fetch(`${base}/api/v4/file-urls/batch`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        files: [{ name: safeName, is_ocr: true, enable_formula: true, enable_table: true }],
        model_version: config.model || 'vlm',
      }),
    })
  } catch {
    throw new Error(`无法连接 MinerU（${base}），请检查网络。`)
  }
  if (!initRes.ok) {
    const detail = await readErrorSnippet(initRes)
    if (initRes.status === 401 || initRes.status === 403) throw new Error('MinerU API Token 无效或已过期，请到设置页更新。')
    throw new Error(`MinerU 创建任务失败（${initRes.status}）${detail ? `：${detail}` : ''}`)
  }
  const initJson = (await initRes.json()) as MinerUInitResp
  const batchId = initJson.data?.batch_id
  const uploadUrl = initJson.data?.file_urls?.[0]
  if (initJson.code !== 0 || !batchId || !uploadUrl) {
    throw new Error(`MinerU 创建任务失败：${initJson.msg || '未返回上传地址'}`)
  }

  // Step 2: Upload raw PDF binary to pre-signed URL (MUST NOT send Content-Type header or OSS returns 403)
  onProgress?.('正在上传 PDF 到 MinerU…')
  const bytes = await file.arrayBuffer()
  const putRes = await fetch(uploadUrl, { method: 'PUT', body: bytes })
  if (!putRes.ok) {
    throw new Error(`上传 PDF 到 MinerU 失败（${putRes.status}）`)
  }

  // Step 3: Poll task status until done/failed (max ~6 minutes)
  let zipUrl = ''
  let totalPages = 0
  const maxPolls = 120
  for (let attempt = 0; attempt < maxPolls; attempt++) {
    if (attempt > 0) await sleep(pollIntervalMs)
    const statusRes = await fetch(`${base}/api/v4/extract-results/batch/${encodeURIComponent(batchId)}`, {
      headers: { Authorization: `Bearer ${config.apiKey}` },
    })
    if (!statusRes.ok) {
      if (statusRes.status === 401 || statusRes.status === 403) throw new Error('MinerU API Token 无效或已过期。')
      continue
    }
    const statusJson = (await statusRes.json()) as MinerUStatusResp
    const item = statusJson.data?.extract_result?.[0]
    if (!item) continue
    const state = (item.state ?? '').toLowerCase()
    const prog = item.extract_progress
    if (prog?.total_pages) totalPages = prog.total_pages

    if (state === 'done') {
      zipUrl = item.full_zip_url ?? ''
      break
    }
    if (state === 'failed' || state === 'error') {
      throw new Error(`MinerU 解析失败：${item.err_msg || '云端返回错误'}`)
    }
    if (prog?.extracted_pages && prog?.total_pages) {
      onProgress?.(`MinerU 正在解析（${prog.extracted_pages}/${prog.total_pages} 页）…`)
    } else if (state === 'running' || state === 'converting') {
      onProgress?.('MinerU 正在解析版面、公式与图片…')
    } else {
      onProgress?.('MinerU 云端排队中…')
    }
  }
  if (!zipUrl) throw new Error('MinerU 解析超时或未返回结果包。')

  // Step 4: Download result ZIP and unpack Markdown + images with MarkRead's built-in ZIP reader
  onProgress?.('正在下载并解包图文结果…')
  const zipRes = await fetch(zipUrl)
  if (!zipRes.ok) throw new Error(`下载 MinerU 结果包失败（${zipRes.status}）`)
  const entries = await readZip(new Uint8Array(await zipRes.arrayBuffer()))
  const dec = new TextDecoder()

  const images = new Map<string, string>()
  let bestMd = ''
  let bestMdLen = -1

  for (const [name, data] of entries) {
    if (/\.(png|jpe?g|webp|gif)$/i.test(name)) {
      const uri = `data:${guessImageMime(name)};base64,${bytesToBase64(data)}`
      indexImage(images, name, uri)
    } else if (/\.md$/i.test(name)) {
      const text = dec.decode(data)
      // Prefer full.md, else the largest .md file in the archive
      const isFull = /(?:^|\/)full\.md$/i.test(name)
      if (isFull || text.length > bestMdLen) {
        bestMd = text
        bestMdLen = isFull ? Number.MAX_SAFE_INTEGER : text.length
      }
    }
  }

  if (!bestMd.trim()) throw new Error('MinerU 结果包里没有找到 Markdown 正文。')
  return { markdown: bestMd, images, pages: totalPages || 1 }
}

/**
 * Convert a PDF Blob into high-fidelity HTML article content using the configured OCR engine
 * (Mistral OCR or MinerU API v4). Preserves figures (inlined as base64), tables, and MathML formulas.
 */
export async function pdfToArticleViaOcr(
  file: Blob,
  fallbackTitle: string,
  config: OcrConfig,
  onProgress?: (msg: string) => void,
  opts?: { pollIntervalMs?: number },
): Promise<OcrArticle> {
  if (!config.apiKey.trim()) {
    throw new Error('尚未配置 PDF OCR 服务，请先到设置页填写 Mistral OCR 或 MinerU 的 API Key。')
  }
  const raw = config.provider === 'mineru'
    ? await runMinerUOcr(file, fallbackTitle, config, onProgress, opts?.pollIntervalMs)
    : await runMistralOcr(file, config, onProgress)

  if (!raw.markdown.trim()) throw new Error('OCR 未能从这份 PDF 中识别出正文内容。')

  const { detectedTitle, html } = ocrMarkdownToHtml(raw.markdown, raw.images)
  if (!html.trim()) throw new Error('OCR 返回的内容转换后为空。')

  return {
    title: fallbackTitle.trim() || detectedTitle || 'PDF 文章',
    content: html,
    pages: raw.pages,
    provider: config.provider,
  }
}
