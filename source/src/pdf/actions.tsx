import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { NewNoteButton, PageActions, inListPage, useSavedPage } from '../shared/PageActions'

/** The PDF reader itself is plain JS (public/pdf); this puts the same buttons as above articles into its bar. Built to dist/pdf/actions.js. */
function PdfActions({ id }: { id: string }) {
  const { page, pages } = useSavedPage(id)
  const [w, setW] = useState(innerWidth)
  useEffect(() => { const f = () => setW(innerWidth); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])
  const brief = w < 1200
  return (
    <>
      {page && <PageActions page={page} pages={pages} brief={brief} onDeleted={() => {
        if (inListPage()) return
        const status = document.querySelector<HTMLElement>('#status')!
        status.hidden = false
        status.textContent = '已删除，可以关闭这个页面了。'
      }} />}
      <NewNoteButton brief={brief} />
    </>
  )
}

const id = new URLSearchParams(location.hash.slice(1)).get('saved')
if (id) createRoot(document.querySelector('#page-actions')!).render(<PdfActions id={id} />)
