import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

/** Fills in sw.js: the list of built files to keep offline, and a version made from them. */
function offlineFiles(): Plugin {
  let outDir = ''
  return {
    name: 'markread-offline-files',
    apply: 'build',
    configResolved: (c) => { outDir = c.build.outDir },
    closeBundle: () => {
      const assets = readdirSync(join(outDir, 'assets')).sort().map((f) => `./assets/${f}`)
      const files = [...assets, './manifest.webmanifest', ...readdirSync(join(outDir, 'icons')).sort().map((f) => `./icons/${f}`)]
      const version = createHash('sha256').update(files.join() + readFileSync(join(outDir, 'index.html'), 'utf8')).digest('hex').slice(0, 10)
      const sw = join(outDir, 'sw.js')
      const out = readFileSync(sw, 'utf8').replace("const VERSION = 'dev'", `const VERSION = '${version}'`)
        .replace('const ASSETS = []', `const ASSETS = ${JSON.stringify(files)}`)
      if (!out.includes(version) || !out.includes(files[0])) throw new Error('sw.js: could not fill in the file list')
      writeFileSync(sw, out)
    },
  }
}

// Phone / tablet web app (PWA). Output goes to <repo>/docs, which GitHub Pages serves
// (Settings → Pages → Deploy from a branch → main /docs).
export default defineConfig({
  root: 'src/pwa',
  base: './',
  publicDir: fileURLToPath(new URL('./src/pwa/public', import.meta.url)),
  plugins: [react(), tailwindcss(), offlineFiles()],
  build: {
    outDir: fileURLToPath(new URL('../docs', import.meta.url)),
    emptyOutDir: true,
  },
})
