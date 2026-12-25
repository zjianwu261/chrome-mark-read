/** Fakes for chrome.storage and Google Drive, enough to run the real sync code (src/background/drive.ts). */
import { createHash } from 'node:crypto'

type Changes = Record<string, { oldValue?: unknown; newValue?: unknown }>
type Listener = (c: Changes, area: string) => void
const copy = <T,>(v: T): T => v === undefined ? v : JSON.parse(JSON.stringify(v)) as T

export function fakeChrome(local: Record<string, unknown> = {}, sync: Record<string, unknown> = {}) {
  const listeners: Listener[] = []
  const area = (name: string, data: Record<string, unknown>) => ({
    data,
    writes: 0,
    async get(k: string | string[] | null) {
      const keys = k == null ? Object.keys(data) : [k].flat()
      return Object.fromEntries(keys.filter((x) => x in data).map((x) => [x, copy(data[x])]))
    },
    async set(items: Record<string, unknown>) {
      const c: Changes = {}
      for (const [k, v] of Object.entries(items)) {
        if (JSON.stringify(data[k]) !== JSON.stringify(v)) c[k] = { oldValue: copy(data[k]), newValue: copy(v) }
        data[k] = copy(v)
      }
      this.writes++
      if (Object.keys(c).length) for (const l of listeners) l(c, name)
    },
    async remove(k: string | string[]) {
      const c: Changes = {}
      for (const x of [k].flat()) if (x in data) { c[x] = { oldValue: copy(data[x]) }; delete data[x] }
      if (Object.keys(c).length) for (const l of listeners) l(c, name)
    },
  })
  const chrome = {
    storage: { local: area('local', local), sync: area('sync', sync), onChanged: { addListener: (l: Listener) => { listeners.push(l) } } },
    runtime: { getURL: (p: string) => p },
  }
  ;(globalThis as unknown as { chrome: unknown }).chrome = chrome
  return chrome
}

interface File { id: string; name: string; parent?: string; body: string; trashed?: boolean; marker?: string }

/** Drive's files.list / get / create / update, in memory. `fail` makes matching requests answer with that status. */
export class FakeDrive {
  files = new Map<string, File>()
  log: string[] = []
  fail?: (method: string, path: string) => number | undefined
  /** Runs before each request (to change things in the middle of a sync). */
  before?: (method: string, path: string) => void | Promise<void>
  private n = 0

  constructor() { this.add({ name: 'MarkRead', marker: 'root', id: 'root' }); this.add({ name: 'pages', marker: 'pages', id: 'pages', parent: 'root' }) }
  add(f: Partial<File> & { name: string }) { const file: File = { id: f.id ?? `f${++this.n}`, body: '', ...f }; this.files.set(file.id, file); return file }
  byName(name: string) { return [...this.files.values()].filter((f) => f.name === name && !f.trashed) }
  json<T>(name: string): T { return JSON.parse(this.byName(name)[0].body) as T }
  put(name: string, data: unknown) { const f = this.byName(name)[0]; const body = JSON.stringify(data); if (f) f.body = body; else this.add({ name, parent: 'root', body }) }
  count(re: RegExp) { return this.log.filter((l) => re.test(l)).length }

  fetch = async (input: string, init: RequestInit = {}): Promise<Response> => {
    const u = new URL(input)
    const method = init.method ?? 'GET'
    await this.before?.(method, u.pathname)
    this.log.push(`${method} ${u.pathname}`)
    const bad = this.fail?.(method, u.pathname)
    if (bad === 0) throw new TypeError('Failed to fetch')
    if (bad) return new Response('err', { status: bad })
    const body = init.body instanceof Blob ? await init.body.text() : String(init.body ?? '')
    const id = /files\/([^/?]+)$/.exec(u.pathname)?.[1]
    if (id) {
      const f = this.files.get(id)
      if (!f) return new Response('', { status: 404 })
      if (method === 'GET') return new Response(f.body)
      if (u.pathname.startsWith('/upload/')) f.body = body
      else Object.assign(f, JSON.parse(body))
      return Response.json({ id })
    }
    if (method === 'POST') {
      const [, meta, content] = /\r\n\r\n([\s\S]*?)\r\n--[^\r]+\r\n[^\r]*\r\n\r\n([\s\S]*)\r\n--[^\r]+--$/.exec(body) ?? [, body, '']
      const m = JSON.parse(meta!) as { name: string; parents?: string[] }
      return Response.json({ id: this.add({ name: m.name, parent: m.parents?.[0], body: content }).id })
    }
    const q = u.searchParams.get('q') ?? ''
    const marker = /value='(\w+)'/.exec(q)?.[1], parent = /'(\w+)' in parents/.exec(q)?.[1], name = /name='([^']+)'/.exec(q)?.[1]
    const found = [...this.files.values()].filter((f) => !f.trashed && (!marker || f.marker === marker) && (!parent || f.parent === parent) && (!name || f.name === name))
    return Response.json({ files: found.map((f) => ({ id: f.id, name: f.name, md5Checksum: createHash('md5').update(f.body).digest('hex') })) })
  }
}
