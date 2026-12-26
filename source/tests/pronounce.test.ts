import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { freePhonetics, phonetics, singleWord } from '../src/ai/pronounce'

const real = globalThis.fetch
afterEach(() => { globalThis.fetch = real })
const reply = (map: Record<string, unknown>) => {
  globalThis.fetch = (async (u: string) => {
    const hit = Object.entries(map).find(([k]) => String(u).includes(k))
    return hit ? Response.json(hit[1]) : new Response('', { status: 403 })
  }) as typeof fetch
}

test('only a single English word has a pronunciation', () => {
  for (const [text, word] of [['epistemic', 'epistemic'], [' “Kant,” ', 'Kant'], ['don’t', "don't"], ['mother-in-law.', 'mother-in-law']]) assert.equal(singleWord(text), word)
  for (const text of ['two words', '单词', 'word 单词', '3rd', 'a', '', '…', 'café']) assert.equal(singleWord(text), undefined, text)
})

test('IPA: Youdao first, the free dictionary when it does not answer', async () => {
  const free = [{ phonetic: '/ˌɛpəˈstimɪk/', phonetics: [{ text: '/ˌɛpəˈstimɪk/', audio: '' }] }]
  reply({ youdao: { ec: { word: [{ ukphone: 'ˌepɪˈstiːmɪk; ˌepɪˈstemɪk', usphone: 'ˌepɪˈstiːmɪk' }] } }, dictionaryapi: free })
  assert.deepEqual(await phonetics('epistemic'), { uk: 'ˌepɪˈstiːmɪk', us: 'ˌepɪˈstiːmɪk' })
  reply({ dictionaryapi: free })
  assert.deepEqual(await phonetics('epistemic'), { any: 'ˌɛpəˈstimɪk' })
  reply({ dictionaryapi: [{ phonetics: [{ text: '/a/', audio: 'https://x/w-uk.mp3' }, { text: '/b/', audio: 'https://x/w-us.mp3' }] }] })
  assert.deepEqual(await freePhonetics('w'), { uk: 'a', us: 'b' })
  reply({})
  assert.equal((await phonetics('zzz')).any, undefined)
})
