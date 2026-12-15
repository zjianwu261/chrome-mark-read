// Generate simple PNG icons (16/32/48/128): blue (#2563EB) square with a white "I".
// Pure Node: zlib is built-in, no native deps needed.
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const OUT = fileURLToPath(new URL('../public/icons', import.meta.url))

const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

function encodePNG(size, pixels) {
  // pixels: Uint8Array RGBA, row-major
  const raw = Buffer.alloc(size * (size * 4 + 1))
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0 // filter: none
    pixels.copy
      ? pixels.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4)
      : raw.set(pixels.subarray(y * size * 4, (y + 1) * size * 4), y * (size * 4 + 1) + 1)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // color type RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

function drawIcon(size, rounded = true) {
  const px = Buffer.alloc(size * size * 4)
  const blue = [0x25, 0x63, 0xeb]
  const white = [0xff, 0xff, 0xff]
  const radius = Math.round(size * 0.22) // rounded corners
  const set = (x, y, rgb) => {
    const i = (y * size + x) * 4
    px[i] = rgb[0]; px[i + 1] = rgb[1]; px[i + 2] = rgb[2]; px[i + 3] = 255
  }
  const inRounded = (x, y) => {
    const r = radius
    if (x >= r && x < size - r) return true
    if (y >= r && y < size - r) return true
    const cx = x < r ? r : size - r - 1
    const cy = y < r ? r : size - r - 1
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r
  }
  // white bold "I" glyph geometry (relative)
  const barW = Math.max(2, Math.round(size * 0.16))
  const serifW = Math.round(size * 0.44)
  const serifH = Math.max(1, Math.round(size * 0.1))
  const margin = Math.round(size * 0.18)
  const cx0 = Math.round((size - barW) / 2)
  const sx0 = Math.round((size - serifW) / 2)
  const isGlyph = (x, y) => {
    const inTopSerif = y >= margin && y < margin + serifH && x >= sx0 && x < sx0 + serifW
    const inBottomSerif = y >= size - margin - serifH && y < size - margin && x >= sx0 && x < sx0 + serifW
    const inBar = x >= cx0 && x < cx0 + barW && y >= margin && y < size - margin
    return inTopSerif || inBottomSerif || inBar
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (rounded && !inRounded(x, y)) continue // transparent outside
      set(x, y, isGlyph(x, y) ? white : blue)
    }
  }
  return px
}

mkdirSync(OUT, { recursive: true })
for (const size of [16, 32, 48, 128]) {
  writeFileSync(`${OUT}/icon${size}.png`, encodePNG(size, drawIcon(size)))
  console.log(`icons/icon${size}.png written`)
}

// Phone app (PWA) icons: full squares, iOS / Android round the corners themselves.
const PWA_OUT = fileURLToPath(new URL('../src/pwa/public/icons', import.meta.url))
mkdirSync(PWA_OUT, { recursive: true })
for (const size of [180, 192, 512]) {
  writeFileSync(`${PWA_OUT}/icon${size}.png`, encodePNG(size, drawIcon(size, false)))
  console.log(`pwa icons/icon${size}.png written`)
}
