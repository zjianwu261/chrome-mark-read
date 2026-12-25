import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

// Background service worker: self-contained IIFE single file.
export default defineConfig({
  define: {
    'process.env.NODE_ENV': '"production"',
  },
  build: {
    target: 'chrome116', // the extension only runs in Chrome: no helpers for older browsers
    outDir: fileURLToPath(new URL('../dist', import.meta.url)),
    emptyOutDir: false,
    lib: {
      entry: fileURLToPath(new URL('./src/background/service-worker.ts', import.meta.url)),
      name: 'InstaExplainBackground',
      formats: ['iife'],
    },
    rollupOptions: {
      output: {
        entryFileNames: 'service-worker.js',
        inlineDynamicImports: true,
      },
    },
  },
})
