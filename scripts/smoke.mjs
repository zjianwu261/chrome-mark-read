// Smoke check: verify dist/ structure and manifest validity after `npm run build`.
import { existsSync, readFileSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const DIST = fileURLToPath(new URL('../dist', import.meta.url))
let failed = 0

function check(name, cond) {
  if (cond) {
    console.log(`  ok  ${name}`)
  } else {
    console.error(`FAIL  ${name}`)
    failed++
  }
}

const requiredFiles = [
  'manifest.json',
  'popup/index.html',
  'options/index.html',
  'sidepanel/index.html',
  'content.js',
  'service-worker.js',
  'icons/icon16.png',
  'icons/icon32.png',
  'icons/icon48.png',
  'icons/icon128.png',
]

for (const f of requiredFiles) {
  const p = `${DIST}/${f}`
  check(`dist/${f} exists and non-empty`, existsSync(p) && statSync(p).size > 0)
}

let manifest = null
try {
  manifest = JSON.parse(readFileSync(`${DIST}/manifest.json`, 'utf8'))
  check('manifest.json is valid JSON', true)
} catch {
  check('manifest.json is valid JSON', false)
}

if (manifest) {
  check('manifest_version === 3', manifest.manifest_version === 3)
  const perms = manifest.permissions ?? []
  for (const p of ['storage', 'sidePanel', 'activeTab', 'tabs', 'scripting']) {
    check(`permissions includes "${p}"`, perms.includes(p))
  }
  const hosts = (manifest.host_permissions ?? []).join(' ')
  check('host_permissions includes api.deepseek.com', hosts.includes('api.deepseek.com'))
  check('host_permissions includes api.openai.com', hosts.includes('api.openai.com'))
  check('host_permissions includes localhost:11434', hosts.includes('localhost:11434'))
  check('background service worker registered', manifest.background?.service_worker === 'service-worker.js')
  check('content script registered', manifest.content_scripts?.[0]?.js?.includes('content.js'))
  check('side_panel default_path set', manifest.side_panel?.default_path === 'sidepanel/index.html')
  check('options_page set', manifest.options_page === 'options/index.html')
  check('commands has toggle-side-panel', Boolean(manifest.commands?.['toggle-side-panel']))
}

// content.js must be a self-contained IIFE (no static imports left).
// Note: dynamic import() is impossible here — the lib build uses
// inlineDynamicImports and Rollup would fail on multiple chunks. The string
// "import(" does appear inside React's own error messages, so we don't grep it.
if (existsSync(`${DIST}/content.js`)) {
  const src = readFileSync(`${DIST}/content.js`, 'utf8')
  check('content.js has no static import statements', !/^import\s/m.test(src))
  check('content.js is wrapped as an IIFE', /^\s*(\(function|var\s+\w+\s*=\s*\(function|!\(?function)/.test(src))
  check('content.js has no require()', !/\brequire\(/.test(src))
}
if (existsSync(`${DIST}/service-worker.js`)) {
  const src = readFileSync(`${DIST}/service-worker.js`, 'utf8')
  check('service-worker.js has no static import statements', !/^import\s/m.test(src))
}

if (failed > 0) {
  console.error(`\n${failed} check(s) failed`)
  process.exit(1)
}
console.log('\nAll smoke checks passed.')
