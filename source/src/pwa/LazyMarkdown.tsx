import { lazy, Suspense } from 'react'

/** The Markdown renderer is most of the app's weight: loaded when the first answer is shown, plain text until then. */
const Loaded = lazy(() => import('../shared/Markdown').then((m) => ({ default: m.Markdown }), () => ({ default: Plain })))

function Plain({ text }: { text: string }) {
  return <div className="ie-md" style={{ whiteSpace: 'pre-wrap' }}>{text}</div>
}

export const Markdown = ({ text }: { text: string }) => <Suspense fallback={<Plain text={text} />}><Loaded text={text} /></Suspense>
