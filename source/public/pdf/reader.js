import { enableHighlights } from './highlights.js'
import { getDocument, GlobalWorkerOptions } from './vendor/build/pdf.min.mjs'
import { EventBus, PDFViewer, PDFLinkService, LinkTarget } from './vendor/web/pdf_viewer.mjs'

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

async function openPdf() {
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

  GlobalWorkerOptions.workerSrc = asset('build/pdf.worker.min.mjs')
  const task = getDocument({
    url: source.href, withCredentials: true,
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
  linkService.setDocument(pdf, source.href)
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
  eventBus.on('pagechanging', ({ pageNumber }) => { pageInput.value = pageNumber })
  pageInput.max = pdf.numPages
  document.querySelector('#count').textContent = '/ ' + pdf.numPages
  pageInput.onchange = () => {
    viewer.currentPageNumber = Math.max(1, Math.min(pdf.numPages, Number(pageInput.value) || 1))
    pageInput.value = viewer.currentPageNumber
  }
  scale.onchange = () => { viewer.currentScaleValue = scale.value }
  await rememberPosition(pdf, eventBus, viewer, linkService, params)
  await enableHighlights(pdf, eventBus, document.title)
  viewer.setDocument(pdf)
}

openPdf().catch((error) => { status.textContent = '无法打开 PDF：' + error.message })
