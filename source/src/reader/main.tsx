import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './reader.css'
import { Reader } from './Reader'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Reader />
  </StrictMode>,
)
