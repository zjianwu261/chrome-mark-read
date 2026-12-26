import { useEffect, useState } from 'react'
import { singleWord, type Accent, type Phonetics } from '../ai/pronounce'

export interface Sound {
  phonetics(word: string): Promise<Phonetics>
  /** Rejects when there is no recording. */
  play(word: string, accent: Accent): Promise<void>
}

/** No recording (rare words, names, offline): the system's own voice. */
function speak(word: string, accent: Accent) {
  if (typeof speechSynthesis === 'undefined') throw new Error('no voice')
  const u = new SpeechSynthesisUtterance(word)
  u.lang = accent === 'uk' ? 'en-GB' : 'en-US'
  speechSynthesis.cancel()
  speechSynthesis.speak(u)
}

/** 「英 /…/ 🔊 美 /…/ 🔊」 above the explanation of a single English word; nothing for other selections. */
export function Pronunciation({ text, sound }: { text: string; sound: Sound }) {
  const word = singleWord(text)
  const [ipa, setIpa] = useState<Phonetics>({})
  const [playing, setPlaying] = useState<Accent>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let alive = true
    setIpa({})
    if (word) sound.phonetics(word).then((p) => { if (alive && p) setIpa(p) }).catch(() => { /* the buttons still work */ })
    return () => { alive = false }
  }, [word, sound])
  if (!word) return null
  const play = async (accent: Accent) => {
    setPlaying(accent)
    setFailed(false)
    try {
      await sound.play(word, accent).catch(() => speak(word, accent))
    } catch { setFailed(true) } finally { setPlaying(undefined) }
  }
  return (
    <div className="mr-say" data-say={word}>
      {ipa.any && <span className="mr-say-ipa">/{ipa.any}/</span>}
      {(['uk', 'us'] as const).map((a) => (
        <button key={a} type="button" data-accent={a} disabled={playing === a} onClick={() => void play(a)} title={`听${a === 'uk' ? '英' : '美'}式发音`}>
          {a === 'uk' ? '英' : '美'}{ipa[a] && <span className="mr-say-ipa">/{ipa[a]}/</span>} <span aria-hidden>🔊</span>
        </button>
      ))}
      {failed && <span>没有找到读音</span>}
    </div>
  )
}

export const PRONUNCIATION_CSS = `
.mr-say { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; margin-bottom: 8px; font-size: 13px; line-height: 1.5; opacity: .85; user-select: text; }
.mr-say button { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border: 1px solid rgba(128, 128, 128, .35); border-radius: 7px; }
.mr-say button:hover { border-color: #2563EB; }
.mr-say button:disabled { opacity: .5; }
.mr-say-ipa { font-family: "Lucida Sans Unicode", "Segoe UI", "Noto Sans", "DejaVu Sans", sans-serif; }
`
