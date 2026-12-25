import { enableHighlights } from './highlights.js'
import { getDocument, GlobalWorkerOptions } from './vendor/build/pdf.min.mjs'
import { EventBus, PDFViewer, PDFLinkService, LinkTarget } from './vendor/web/pdf_viewer.mjs'
import { keepTextLayersFitted } from './textfit.js'

const status = document.querySelector('#status')
const pageInput = document.querySelector('#page')
const scale = document.querySelector('#scale')
const asset = (path) => new URL('./vendor/' + path, import.meta.url).href

async function rememberPosition(pdf, eventBus, viewer, linkService, params) {
  const key = 'pdf-position:' + pdf.fingerprints.join(':')
  let savedHash
  try {
    savedHash = (await chrome.storage.local.get(key))[key]
  } catch (error) {
    console.warn('无法读取 PDF 阅读位置', error)
  }
  const initialHash = params.size ? params.toString() :
    (typeof savedHash === 'string' ? savedHash : '')
  let ready = false
  let interacted = false
  let pendingHash = null
  let timer

  function save() {
    clearTimeout(timer)
    if (!pendingHash) return
    const hash = pendingHash
    pendingHash = null
    void chrome.storage.local.set({ [key]: hash }).catch((error) => {
      console.warn('无法保存 PDF 阅读位置', error)
    })
  }

  // Initial page placeholders can have different sizes from the loaded pages.
  // Reapply the destination once their dimensions are known, unless reading began.
  const container = document.querySelector('#container')
  for (const name of ['wheel', 'pointerdown', 'touchstart']) {
    container.addEventListener(name, () => { interacted = true }, { passive: true })
  }
  window.addEventListener('keydown', () => { interacted = true })
  pageInput.addEventListener('change', () => { interacted = true })
  scale.addEventListener('change', () => { interacted = true })
  eventBus.on('pagesinit', () => {
    viewer.currentScaleValue = scale.value
    if (initialHash) linkService.setHash(initialHash)
    ready = true
    pageInput.disabled = false
    status.hidden = true
  })
  eventBus.on('pagesloaded', () => {
    if (initialHash && !interacted && !viewer.hasEqualPageSizes) {
      linkService.setHash(initialHash)
      viewer.update()
    }
  })
  eventBus.on('updateviewarea', ({ location }) => {
    if (!ready) return
    pendingHash = location.pdfOpenParams.slice(1)
    clearTimeout(timer)
    timer = setTimeout(save, 400)
  })
  function flush() {
    // PDF.js normally updates on the next animation frame. Capture a final scroll
    // immediately when the tab is hidden or closed.
    if (ready) viewer.update()
    save()
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush()
  })
  window.addEventListener('pagehide', flush)
}

/** A PDF imported into 稍后阅读: the Blob in IndexedDB (same database as saved articles). */
function readSaved(id) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('instaexplain')
    req.onerror = () => reject(req.error)
    req.onsuccess = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('articles')) { db.close(); resolve(undefined); return }
      const get = db.transaction('articles', 'readonly').objectStore('articles').get(id)
      get.onsuccess = () => { db.close(); resolve(get.result) }
      get.onerror = () => { db.close(); reject(get.error) }
    }
  })
}

async function loadSaved(id) {
  let rec = await readSaved(id)
  if (!rec?.pdf) {
    // Imported on another computer: fetch it from Google Drive once, then it is local.
    status.textContent = '正在从 Google Drive 下载 PDF…'
    const got = await chrome.runtime.sendMessage({ type: 'PAGE_DOWNLOAD', id }).catch(() => undefined)
    if (!got?.ok) throw new Error(got?.error || '本机和 Google Drive 上都没有这个文件')
    rec = await readSaved(id)
  }
  if (!rec?.pdf) throw new Error('本机没有这个文件')
  return rec
}

/** 归档 button for a PDF saved in 稍后阅读 (same record and lock as src/shared/pages.ts editPages). */
function archiveButton(id) {
  const btn = document.querySelector('#archive')
  const pages = async () => (await chrome.storage.local.get('savedPages')).savedPages ?? []
  const show = async () => {
    const rec = (await pages()).find((p) => p.id === id)
    if (!rec) { btn.hidden = true; return }
    btn.hidden = false
    btn.textContent = rec.archived ? '取消归档' : '🗄 归档'
    btn.title = rec.archived ? '放回稍后阅读的「全部」' : '读完了？归档后不再出现在「全部」里，可在「归档」里找到'
  }
  btn.onclick = () => navigator.locks.request('instaexplain-pages', async () => {
    const list = await pages()
    const next = list.map((p) => p.id === id ? { ...p, archived: p.archived ? undefined : true, updatedAt: Date.now() } : p)
    await chrome.storage.local.set({ savedPages: next, pagesRev: Date.now() })
  })
  chrome.storage.local.onChanged.addListener((c) => { if (c.savedPages) void show() })
  void show()
}

/** 删除 button, as on the article and e-book pages (src/shared/deletePage.ts). */
function deleteButton(id) {
  const btn = document.querySelector('#delete')
  btn.hidden = false
  btn.onclick = async () => {
    const title = document.querySelector('#title').textContent || 'PDF'
    if (!confirm(`删除「${title}」？Google Drive 上的文件也会移到回收站，其他设备上同样消失。`)) return
    const res = await chrome.runtime.sendMessage({ type: 'PAGE_DELETE', id }).catch((e) => ({ ok: false, error: String(e) }))
    if (!res?.ok) { alert(`没能删除：${res?.error ?? '后台没有响应'}`); return }
    // In the 稍后阅读 page the list moves on to the next one.
    btn.hidden = true
    document.querySelector('#archive').hidden = true
    if (window.parent === window) status.textContent = '已删除，可以关闭这个页面了。'
  }
}

async function openPdf() {
  const savedId = new URLSearchParams(location.hash.slice(1)).get('saved')
  let source
  let params = new URLSearchParams()
  let docSource
  if (savedId) {
    archiveButton(savedId)
    deleteButton(savedId)
    status.textContent = '正在打开 PDF…'
    const rec = await loadSaved(savedId)
    document.title = document.querySelector('#title').textContent = rec.title || 'PDF'
    docSource = { data: new Uint8Array(await rec.pdf.arrayBuffer()) }
  } else {
    ;({ source, params, docSource } = webSource())
  }
  return showPdf(docSource, source, params, savedId)
}

/** A PDF opened from the web or a local file:// URL (Chrome's PDF navigation is redirected here). */
function webSource() {
  const source = new URL(decodeURIComponent(location.hash.slice(1)))
  if (!['http:', 'https:', 'file:'].includes(source.protocol)) throw new Error('不支持此文件地址')
  const params = new URLSearchParams(source.hash.slice(1))
  const nativeUrl = new URL(source)
  const nativeParams = new URLSearchParams(params)
  nativeParams.set('insta-native', '1')
  nativeUrl.hash = nativeParams.toString()
  const original = document.querySelector('#original')
  original.href = nativeUrl.href
  original.hidden = false
  source.hash = ''
  document.title = document.querySelector('#title').textContent =
    decodeURIComponent(source.pathname.split('/').pop() || 'PDF')
  return { source, params, docSource: { url: source.href, withCredentials: true } }
}

async function showPdf(docSource, source, params, savedId) {
  GlobalWorkerOptions.workerSrc = asset('build/pdf.worker.min.mjs')
  const task = getDocument({
    ...docSource,
    cMapUrl: asset('cmaps/'), cMapPacked: true,
    standardFontDataUrl: asset('standard_fonts/'), wasmUrl: asset('wasm/'), iccUrl: asset('iccs/'),
  })
  task.onPassword = (update) => {
    const password = window.prompt('请输入 PDF 密码')
    if (password !== null) update(password)
    else { status.textContent = '已取消打开加密 PDF。'; void task.destroy() }
  }
  const pdf = await task.promise
  const eventBus = new EventBus()
  const linkService = new PDFLinkService({ eventBus, externalLinkTarget: LinkTarget.BLANK })
  const viewer = new PDFViewer({ container: document.querySelector('#container'), eventBus,
    linkService, imageResourcesPath: asset('web/images/') })
  linkService.setViewer(viewer)
  keepTextLayersFitted(eventBus)
  linkService.setDocument(pdf, source ? source.href : null)
  eventBus.on('scalechanging', ({ scale: value, presetValue }) => {
    const current = presetValue || String(value)
    let option = scale.querySelector('[data-custom-scale]')
    if (![...scale.options].some((item) => item.value === current)) {
      if (!option) {
        option = document.createElement('option')
        option.dataset.customScale = ''
        scale.append(option)
      }
      option.value = current
      option.textContent = Math.round(value * 100) + '%'
    }
    scale.value = current
  })
  eventBus.on('pagechanging', ({ pageNumber }) => {
    pageInput.value = pageNumber
    // Saved PDFs: progress for the 稍后阅读 list (same key scheme as articles, see shared/readPos.ts).
    if (savedId) void chrome.storage.local.set({ ['readPos:saved:' + savedId]: { ratio: pageNumber / pdf.numPages, at: Date.now() } })
  })
  pageInput.max = pdf.numPages
  document.querySelector('#count').textContent = '/ ' + pdf.numPages
  pageInput.onchange = () => {
    viewer.currentPageNumber = Math.max(1, Math.min(pdf.numPages, Number(pageInput.value) || 1))
    pageInput.value = viewer.currentPageNumber
  }
  scale.onchange = () => { viewer.currentScaleValue = scale.value }
  await rememberPosition(pdf, eventBus, viewer, linkService, params)
  await enableHighlights(pdf, eventBus, document.title, viewer)
  viewer.setDocument(pdf)
}

openPdf().catch((error) => { status.textContent = '无法打开 PDF：' + error.message })
