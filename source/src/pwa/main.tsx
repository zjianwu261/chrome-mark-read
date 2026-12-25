import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './App'

// ?r=… only forced a fresh load (double-tap on the version): drop it from the address.
if (new URLSearchParams(location.search).has('r')) {
  const u = new URL(location.href)
  u.searchParams.delete('r')
  history.replaceState(history.state, '', u.toString())
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)

// Offline support (the app shell; articles are kept in IndexedDB by the app itself).
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  void navigator.serviceWorker.register('./sw.js').catch(() => {})
}
