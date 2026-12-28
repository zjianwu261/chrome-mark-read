/**
 * Minimal zero-dependency ZIP writer (STORE, UTF-8) and reader (STORE + DEFLATE via DecompressionStream).
 * Works in browser pages, service workers, and Node.js.
 */

const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1)
    t[i] = c >>> 0
  }
  return t
})()

function crc32(data: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

const enc = new TextEncoder()
const dec = new TextDecoder()

export interface ZipEntryInput {
  name: string
  data: Uint8Array | string
}

/** Pack entries into a standard PKZIP archive (UTF-8 filenames, STORE method). */
export function buildZip(entries: ZipEntryInput[]): Uint8Array {
  const locals: Uint8Array[] = []
  const centrals: Uint8Array[] = []
  let offset = 0

  for (const e of entries) {
    const nameBytes = enc.encode(e.name.replace(/^\/+/, ''))
    const data = typeof e.data === 'string' ? enc.encode(e.data) : e.data
    const crc = crc32(data)
    const size = data.length

    // Local file header (30 bytes + name)
    const local = new Uint8Array(30 + nameBytes.length)
    const lv = new DataView(local.buffer)
    lv.setUint32(0, 0x04034b50, true) // signature
    lv.setUint16(4, 20, true)         // version needed
    lv.setUint16(6, 0x0800, true)     // UTF-8 filename flag
    lv.setUint16(8, 0, true)          // compression: STORE
    lv.setUint16(10, 0, true)         // mod time
    lv.setUint16(12, 0, true)         // mod date
    lv.setUint32(14, crc, true)
    lv.setUint32(18, size, true)      // compressed size
    lv.setUint32(22, size, true)      // uncompressed size
    lv.setUint16(26, nameBytes.length, true)
    lv.setUint16(28, 0, true)         // extra length
    local.set(nameBytes, 30)
    locals.push(local, data)

    // Central directory header (46 bytes + name)
    const central = new Uint8Array(46 + nameBytes.length)
    const cv = new DataView(central.buffer)
    cv.setUint32(0, 0x02014b50, true) // signature
    cv.setUint16(4, 20, true)         // version made by
    cv.setUint16(6, 20, true)         // version needed
    cv.setUint16(8, 0x0800, true)     // UTF-8 filename flag
    cv.setUint16(10, 0, true)         // compression: STORE
    cv.setUint16(12, 0, true)         // mod time
    cv.setUint16(14, 0, true)         // mod date
    cv.setUint32(16, crc, true)
    cv.setUint32(20, size, true)
    cv.setUint32(24, size, true)
    cv.setUint16(28, nameBytes.length, true)
    cv.setUint16(30, 0, true)         // extra len
    cv.setUint16(32, 0, true)         // comment len
    cv.setUint16(34, 0, true)         // disk start
    cv.setUint16(36, 0, true)         // internal attrs
    cv.setUint32(38, 0, true)         // external attrs
    cv.setUint32(42, offset, true)    // local header offset
    central.set(nameBytes, 46)
    centrals.push(central)

    offset += local.length + data.length
  }

  const cdStart = offset
  let cdSize = 0
  for (const c of centrals) cdSize += c.length

  // End of central directory (22 bytes)
  const eocd = new Uint8Array(22)
  const ev = new DataView(eocd.buffer)
  ev.setUint32(0, 0x06054b50, true)
  ev.setUint16(4, 0, true)
  ev.setUint16(6, 0, true)
  ev.setUint16(8, entries.length, true)
  ev.setUint16(10, entries.length, true)
  ev.setUint32(12, cdSize, true)
  ev.setUint32(16, cdStart, true)
  ev.setUint16(20, 0, true)

  const total = cdStart + cdSize + eocd.length
  const out = new Uint8Array(total)
  let pos = 0
  for (const part of [...locals, ...centrals, eocd]) { out.set(part, pos); pos += part.length }
  return out
}

async function inflateRaw(compressed: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream('deflate-raw')
  const writer = ds.writable.getWriter()
  void writer.write(new Uint8Array(compressed)).then(() => writer.close())
  const res = new Response(ds.readable)
  return new Uint8Array(await res.arrayBuffer())
}

/** Read a ZIP archive (STORE or DEFLATE) into a map of path -> raw bytes. */
export async function readZip(input: ArrayBuffer | Uint8Array): Promise<Map<string, Uint8Array>> {
  const buf = input instanceof Uint8Array ? input : new Uint8Array(input)
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)

  // Locate End of Central Directory (search backwards up to 65 KB + 22 bytes)
  let eocdPos = -1
  const minPos = Math.max(0, buf.length - 65557)
  for (let i = buf.length - 22; i >= minPos; i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocdPos = i; break }
  }
  if (eocdPos < 0) throw new Error('文件不是有效的 ZIP 压缩包')

  const totalEntries = view.getUint16(eocdPos + 10, true)
  const cdOffset = view.getUint32(eocdPos + 16, true)
  const out = new Map<string, Uint8Array>()
  let pos = cdOffset

  for (let i = 0; i < totalEntries; i++) {
    if (pos + 46 > buf.length || view.getUint32(pos, true) !== 0x02014b50) throw new Error('ZIP 目录损坏')
    const method = view.getUint16(pos + 10, true)
    const compSize = view.getUint32(pos + 20, true)
    const nameLen = view.getUint16(pos + 28, true)
    const extraLen = view.getUint16(pos + 30, true)
    const commentLen = view.getUint16(pos + 32, true)
    const localOffset = view.getUint32(pos + 42, true)
    const name = dec.decode(buf.subarray(pos + 46, pos + 46 + nameLen))
    pos += 46 + nameLen + extraLen + commentLen

    if (name.endsWith('/')) continue
    if (localOffset + 30 > buf.length || view.getUint32(localOffset, true) !== 0x04034b50) throw new Error('ZIP 文件头损坏')
    const lNameLen = view.getUint16(localOffset + 26, true)
    const lExtraLen = view.getUint16(localOffset + 28, true)
    const dataStart = localOffset + 30 + lNameLen + lExtraLen
    const slice = buf.subarray(dataStart, dataStart + compSize)
    if (method === 0) out.set(name, slice.slice())
    else if (method === 8) out.set(name, await inflateRaw(slice))
    else throw new Error(`不支持的 ZIP 压缩方式（${method}）`)
  }
  return out
}
