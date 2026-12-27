import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

// Pages build: popup / options / sidepanel
// root = src so html outputs land at dist/<page>/index.html
// public/ (manifest.json, icons/) is copied to dist/ verbatim.
export default defineConfig({
  root: 'src',
  base: './',
  publicDir: fileURLToPath(new URL('./public', import.meta.url)),
  plugins: [react(), tailwindcss()],
  build: {
    target: 'chrome116', // the extension only runs in Chrome: no helpers for older browsers
    outDir: fileURLToPath(new URL('../dist', import.meta.url)),
    emptyOutDir: true,
    // Unminified so errors in chrome://extensions point at readable code.
    minify: false,
    rollupOptions: {
      input: {
        explanation: fileURLToPath(new URL('./src/explanation/index.html', import.meta.url)),
        popup: fileURLToPath(new URL('./src/popup/index.html', import.meta.url)),
        options: fileURLToPath(new URL('./src/options/index.html', import.meta.url)),
        saved: fileURLToPath(new URL('./src/saved/index.html', import.meta.url)),
        reader: fileURLToPath(new URL('./src/reader/index.html', import.meta.url)),
        book: fileURLToPath(new URL('./src/book/index.html', import.meta.url)),
        pdfActions: fileURLToPath(new URL('./src/pdf/actions.tsx', import.meta.url)),
      },
      // Loaded by public/pdf/index.html, so its name is fixed.
      output: { entryFileNames: (c) => c.name === 'pdfActions' ? 'pdf/actions.js' : 'assets/[name]-[hash].js' },
    },
  },
})
