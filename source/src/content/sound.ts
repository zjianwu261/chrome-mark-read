import type { Accent, Phonetics } from '../ai/pronounce'
import type { SoundRequest, SoundResponse } from '../shared/messages'
import type { Sound } from '../shared/Pronunciation'

const ask = (msg: SoundRequest): Promise<SoundResponse | undefined> => chrome.runtime.sendMessage(msg)

let ctx: AudioContext | undefined
const decoded = new Map<string, AudioBuffer>()

/**
 * Through the background, and played with Web Audio: an <audio> element would be subject to the page's own
 * content security policy.
 */
export const extensionSound: Sound = {
  async phonetics(word): Promise<Phonetics> { return (await ask({ type: 'WORD_SOUND', word }))?.phonetics ?? {} },
  async play(word: string, accent: Accent) {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    const key = `${accent}:${word}`
    let buf = decoded.get(key)
    if (!buf) {
      const audio = (await ask({ type: 'WORD_SOUND', word, accent }))?.audio
      if (!audio) throw new Error('no recording')
      buf = await ctx.decodeAudioData(Uint8Array.from(atob(audio), (c) => c.charCodeAt(0)).buffer)
      decoded.set(key, buf)
    }
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.connect(ctx.destination)
    src.start()
  },
}
