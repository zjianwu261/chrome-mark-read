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
    outDir: fileURLToPath(new URL('./dist', import.meta.url)),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        popup: fileURLToPath(new URL('./src/popup/index.html', import.meta.url)),
        options: fileURLToPath(new URL('./src/options/index.html', import.meta.url)),
        sidepanel: fileURLToPath(new URL('./src/sidepanel/index.html', import.meta.url)),
      },
    },
  },
})
