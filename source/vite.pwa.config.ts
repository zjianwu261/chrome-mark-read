import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

// Phone / tablet web app (PWA). Output goes to <repo>/docs, which GitHub Pages serves
// (Settings → Pages → Deploy from a branch → main /docs).
export default defineConfig({
  root: 'src/pwa',
  base: './',
  publicDir: fileURLToPath(new URL('./src/pwa/public', import.meta.url)),
  plugins: [react(), tailwindcss()],
  build: {
    outDir: fileURLToPath(new URL('../docs', import.meta.url)),
    emptyOutDir: true,
  },
})
