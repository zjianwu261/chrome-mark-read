import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

// Content script: self-contained IIFE single file, no code splitting.
// CSS is injected into a Shadow DOM at runtime (see src/content/styles.ts),
// so no .css imports exist in this entry.
export default defineConfig({
  define: {
    'process.env.NODE_ENV': '"production"',
  },
  build: {
    target: 'chrome116', // the extension only runs in Chrome: no helpers for older browsers
    outDir: fileURLToPath(new URL('../dist', import.meta.url)),
    emptyOutDir: false,
    cssCodeSplit: false,
    lib: {
      entry: fileURLToPath(new URL('./src/content/content.ts', import.meta.url)),
      name: 'InstaExplainContent',
      formats: ['iife'],
    },
    rollupOptions: {
      output: {
        entryFileNames: 'content.js',
        inlineDynamicImports: true,
      },
    },
  },
})
