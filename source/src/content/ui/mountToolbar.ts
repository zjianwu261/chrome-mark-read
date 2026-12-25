import { createElement, type ComponentProps } from 'react'
import { createRoot } from 'react-dom/client'
import { SHADOW_CSS } from '../styles'
import { Root } from './Root'

/**
 * The web pages' selection toolbar + explanation panel on one of our own pages (article reader, e-book page),
 * in a shadow root exactly as on web pages. Returns the function that takes it away again.
 */
export function mountToolbar(props: Omit<ComponentProps<typeof Root>, 'host' | 'isPdf' | 'checkContext'>): () => void {
  const host = document.createElement('div')
  host.id = 'instaexplain-host'
  document.documentElement.appendChild(host)
  const shadow = host.attachShadow({ mode: 'open' })
  const style = document.createElement('style')
  style.textContent = SHADOW_CSS
  const container = document.createElement('div')
  shadow.append(style, container)
  const root = createRoot(container)
  root.render(createElement(Root, { ...props, host, isPdf: false, checkContext: () => true }))
  return () => { queueMicrotask(() => root.unmount()); host.remove() }
}
