import { useEffect, useState } from 'react'

/** Fullscreen on / off (hides the browser's address bar and status bar). Not shown where unsupported (iPhone). */
export function FullscreenButton({ className = 'px-2 py-1' }: { className?: string }) {
  const [on, setOn] = useState(() => !!document.fullscreenElement)
  useEffect(() => {
    const f = () => setOn(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', f)
    return () => document.removeEventListener('fullscreenchange', f)
  }, [])
  if (!document.fullscreenEnabled) return null
  return (
    <button className={className} aria-label={on ? '退出全屏' : '全屏'} title={on ? '退出全屏' : '全屏（隐藏浏览器地址栏和状态栏）'} aria-pressed={on}
      onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}) }}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {on ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}
      </svg>
    </button>
  )
}
