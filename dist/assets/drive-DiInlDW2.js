const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./bookToHtml-CfB4EliF.js","./view-BDW4FABV.js","./preload-helper-DChMlIcJ.js"])))=>i.map(i=>d[i]);
import { c as BOOK_ACCEPT, d as bookFormat, l as listPages, i as isFileEntry, g as normalizeUrl, e as editPages, B as BOOK_MIME } from "./pages-Bb27ehRx.js";
import { _ as __vitePreload } from "./preload-helper-DChMlIcJ.js";
import { b as putArticle } from "./idb-ufl7348O.js";
import { t as tagNew } from "./tagQueue-lCHsH8Ym.js";
import "./history-7GHG0gtK.js";
const escapeHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
function buildCleanHtml(a) {
  const savedAt = new Date(a.savedAt);
  const metaJson = JSON.stringify({ id: a.id, title: a.title, url: a.url, siteName: a.siteName, byline: a.byline, savedAt: a.savedAt }).replace(/</g, "\\u003c");
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(a.title)}</title>
<meta name="source-url" content="${escapeHtml(a.url)}">
<meta name="saved-at" content="${savedAt.toISOString()}">
<meta name="generator" content="MarkRead">
<style>
*{box-sizing:border-box}
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;line-height:1.8;color:#1f2328;background:#fcfcfa;margin:0 auto;padding:48px 22px 96px;max-width:740px;font-size:17px}
h1{font-size:1.7em;line-height:1.3;margin:0 0 12px}
.meta{font-size:.82em;color:#6b7280;margin-bottom:32px;padding-bottom:16px;border-bottom:1px solid #e5e7eb;line-height:1.7}
.meta a{color:inherit;word-break:break-all}
article p{margin:.9em 0}
article h2{font-size:1.35em;margin:1.7em 0 .6em}
article h3{font-size:1.15em;margin:1.4em 0 .5em}
article img,article video{max-width:100%;height:auto;border-radius:6px}
article a{color:#2563eb}
article blockquote{margin:1em 0;padding:.4em 1em;border-left:3px solid #d1d5db;color:#4b5563;background:#f6f7f8}
article pre{background:#f3f4f6;padding:12px 16px;border-radius:8px;overflow-x:auto;font-size:.88em;line-height:1.55}
article code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.9em}
article :not(pre)>code{background:#f3f4f6;padding:1px 5px;border-radius:4px}
article table{border-collapse:collapse;display:block;overflow-x:auto;margin:1em 0}
article th,article td{border:1px solid #d1d5db;padding:6px 10px}
article figure{margin:1.2em 0}
article figcaption{font-size:.85em;color:#6b7280;text-align:center}
@media (prefers-color-scheme:dark){
body{background:#18181b;color:#e4e4e7}
.meta{color:#a1a1aa;border-color:#3f3f46}
article a{color:#60a5fa}
article blockquote{background:#232326;color:#c4c4c8;border-color:#52525b}
article pre,article :not(pre)>code{background:#27272a}
article th,article td{border-color:#3f3f46}
}
@media print{body{padding:0;max-width:none}}
</style>
</head>
<body>
<h1>${escapeHtml(a.title)}</h1>
<div class="meta">
${[a.byline, a.siteName].filter(Boolean).map(escapeHtml).join(" · ")}${a.byline || a.siteName ? "<br>" : ""}
${/^(https?|file):/i.test(a.url) ? `原文：<a href="${escapeHtml(a.url)}">${escapeHtml(a.url)}</a><br>` : ""}
保存于 ${savedAt.toLocaleString("zh-CN")}
</div>
<article id="instaexplain-content">
${a.content}
</article>
<script type="application/json" id="instaexplain-article">${metaJson}<\/script>
</body>
</html>
`;
}
function parsePageHtml(html) {
  const meta = /<script type="application\/json" id="instaexplain-article">([\s\S]*?)<\/script>/.exec(html)?.[1];
  const open = '<article id="instaexplain-content">';
  const start = html.indexOf(open);
  const end = html.lastIndexOf("</article>");
  if (!meta || start < 0 || end < start) return;
  try {
    return { ...JSON.parse(meta), content: html.slice(start + open.length, end).trim() };
  } catch {
    return;
  }
}
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();
function crc32(data) {
  let c = 4294967295;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 255] ^ c >>> 8;
  return (c ^ 4294967295) >>> 0;
}
const enc = new TextEncoder();
const dec = new TextDecoder();
function buildZip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const e of entries) {
    const nameBytes = enc.encode(e.name.replace(/^\/+/, ""));
    const data = typeof e.data === "string" ? enc.encode(e.data) : e.data;
    const crc = crc32(data);
    const size = data.length;
    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 67324752, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 2048, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    local.set(nameBytes, 30);
    locals.push(local, data);
    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 33639248, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 2048, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centrals.push(central);
    offset += local.length + data.length;
  }
  const cdStart = offset;
  let cdSize = 0;
  for (const c of centrals) cdSize += c.length;
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 101010256, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, cdStart, true);
  ev.setUint16(20, 0, true);
  const total = cdStart + cdSize + eocd.length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const part of [...locals, ...centrals, eocd]) {
    out.set(part, pos);
    pos += part.length;
  }
  return out;
}
async function inflateRaw(compressed) {
  const ds = new DecompressionStream("deflate-raw");
  const writer = ds.writable.getWriter();
  void writer.write(new Uint8Array(compressed)).then(() => writer.close());
  const res = new Response(ds.readable);
  return new Uint8Array(await res.arrayBuffer());
}
async function readZip(input) {
  const buf = input instanceof Uint8Array ? input : new Uint8Array(input);
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let eocdPos = -1;
  const minPos = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= minPos; i--) {
    if (view.getUint32(i, true) === 101010256) {
      eocdPos = i;
      break;
    }
  }
  if (eocdPos < 0) throw new Error("文件不是有效的 ZIP 压缩包");
  const totalEntries = view.getUint16(eocdPos + 10, true);
  const cdOffset = view.getUint32(eocdPos + 16, true);
  const out = /* @__PURE__ */ new Map();
  let pos = cdOffset;
  for (let i = 0; i < totalEntries; i++) {
    if (pos + 46 > buf.length || view.getUint32(pos, true) !== 33639248) throw new Error("ZIP 目录损坏");
    const method = view.getUint16(pos + 10, true);
    const compSize = view.getUint32(pos + 20, true);
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    const localOffset = view.getUint32(pos + 42, true);
    const name = dec.decode(buf.subarray(pos + 46, pos + 46 + nameLen));
    pos += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith("/")) continue;
    if (localOffset + 30 > buf.length || view.getUint32(localOffset, true) !== 67324752) throw new Error("ZIP 文件头损坏");
    const lNameLen = view.getUint16(localOffset + 26, true);
    const lExtraLen = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    const slice = buf.subarray(dataStart, dataStart + compSize);
    if (method === 0) out.set(name, slice.slice());
    else if (method === 8) out.set(name, await inflateRaw(slice));
    else throw new Error(`不支持的 ZIP 压缩方式（${method}）`);
  }
  return out;
}
async function fileExcerpt(art, format = "epub") {
  const read = async () => {
    if (art.pdf) return (await __vitePreload(async () => {
      const { pdfExcerpt } = await import("./pdfToHtml-Drmv-kbw.js");
      return { pdfExcerpt };
    }, true ? [] : void 0, import.meta.url)).pdfExcerpt(art.pdf);
    if (art.book && format !== "cbz") return (await __vitePreload(async () => {
      const { bookExcerpt } = await import("./bookToHtml-CfB4EliF.js");
      return { bookExcerpt };
    }, true ? __vite__mapDeps([0,1,2]) : void 0, import.meta.url)).bookExcerpt(art.book, format);
    return "";
  };
  return Promise.race([read().catch(() => ""), new Promise((r) => setTimeout(() => r(""), 1e4))]);
}
const escHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const MATH_SYMBOLS = {
  // Lowercase Greek
  alpha: "α",
  beta: "β",
  gamma: "γ",
  delta: "δ",
  epsilon: "ε",
  varepsilon: "ε",
  zeta: "ζ",
  eta: "η",
  theta: "θ",
  vartheta: "ϑ",
  iota: "ι",
  kappa: "κ",
  lambda: "λ",
  mu: "μ",
  nu: "ν",
  xi: "ξ",
  pi: "π",
  varpi: "ϖ",
  rho: "ρ",
  varrho: "ϱ",
  sigma: "σ",
  varsigma: "ς",
  tau: "τ",
  upsilon: "υ",
  phi: "φ",
  varphi: "ϕ",
  chi: "χ",
  psi: "ψ",
  omega: "ω",
  // Uppercase Greek
  Gamma: "Γ",
  Delta: "Δ",
  Theta: "Θ",
  Lambda: "Λ",
  Xi: "Ξ",
  Pi: "Π",
  Sigma: "Σ",
  Upsilon: "Υ",
  Phi: "Φ",
  Psi: "Ψ",
  Omega: "Ω",
  // Operators & relations
  times: "×",
  div: "÷",
  cdot: "·",
  pm: "±",
  mp: "∓",
  ast: "∗",
  star: "⋆",
  circ: "∘",
  bullet: "•",
  oplus: "⊕",
  otimes: "⊗",
  leq: "≤",
  le: "≤",
  geq: "≥",
  ge: "≥",
  neq: "≠",
  ne: "≠",
  approx: "≈",
  equiv: "≡",
  sim: "∼",
  simeq: "≃",
  cong: "≅",
  propto: "∝",
  ll: "≪",
  gg: "≫",
  subset: "⊂",
  subseteq: "⊆",
  supset: "⊃",
  supseteq: "⊇",
  in: "∈",
  notin: "∉",
  ni: "∋",
  cup: "∪",
  cap: "∩",
  setminus: "∖",
  emptyset: "∅",
  varnothing: "∅",
  forall: "∀",
  exists: "∃",
  neg: "¬",
  lnot: "¬",
  land: "∧",
  wedge: "∧",
  lor: "∨",
  vee: "∨",
  to: "→",
  rightarrow: "→",
  leftarrow: "←",
  leftrightarrow: "↔",
  mapsto: "↦",
  Rightarrow: "⇒",
  Leftarrow: "⇐",
  Leftrightarrow: "⇔",
  iff: "⇔",
  implies: "⇒",
  uparrow: "↑",
  downarrow: "↓",
  infty: "∞",
  partial: "∂",
  nabla: "∇",
  hbar: "ℏ",
  ell: "ℓ",
  Re: "ℜ",
  Im: "ℑ",
  sum: "∑",
  prod: "∏",
  int: "∫",
  iint: "∬",
  iiint: "∭",
  oint: "∮",
  bigcup: "⋃",
  bigcap: "⋂",
  bigoplus: "⨁",
  bigotimes: "⨂",
  ldots: "…",
  dots: "…",
  cdots: "⋯",
  vdots: "⋮",
  ddots: "⋱",
  angle: "∠",
  perp: "⊥",
  parallel: "∥",
  triangle: "△",
  degree: "°",
  prime: "′",
  quad: " ",
  qquad: "  ",
  ",": " ",
  ";": " ",
  ":": " ",
  "!": "",
  "%": "%",
  "{": "{",
  "}": "}",
  "|": "‖",
  "\\": " "
};
const MATH_FUNCS = /* @__PURE__ */ new Set([
  "sin",
  "cos",
  "tan",
  "cot",
  "sec",
  "csc",
  "arcsin",
  "arccos",
  "arctan",
  "sinh",
  "cosh",
  "tanh",
  "log",
  "ln",
  "exp",
  "lim",
  "limsup",
  "liminf",
  "sup",
  "inf",
  "max",
  "min",
  "arg",
  "argmax",
  "argmin",
  "det",
  "dim",
  "gcd",
  "hom",
  "ker",
  "Pr",
  "deg",
  "mod",
  "bmod",
  "pmod"
]);
const ACCENTS = {
  hat: "^",
  widehat: "^",
  bar: "¯",
  overline: "¯",
  tilde: "~",
  widetilde: "~",
  vec: "→",
  dot: "˙",
  ddot: "¨"
};
const BLACKBOARD = {
  R: "ℝ",
  N: "ℕ",
  Z: "ℤ",
  Q: "ℚ",
  C: "ℂ",
  E: "𝔼",
  P: "ℙ",
  F: "𝔽"
};
const skipWs = (c) => {
  while (c.i < c.src.length && /\s/.test(c.src[c.i])) c.i++;
};
function readGroupRaw(c) {
  skipWs(c);
  if (c.i >= c.src.length) return "";
  if (c.src[c.i] !== "{") {
    if (c.src[c.i] === "\\") {
      const start2 = c.i++;
      if (c.i < c.src.length && /[A-Za-z]/.test(c.src[c.i])) {
        while (c.i < c.src.length && /[A-Za-z]/.test(c.src[c.i])) c.i++;
      } else if (c.i < c.src.length) {
        c.i++;
      }
      return c.src.slice(start2, c.i);
    }
    return c.src[c.i++];
  }
  c.i++;
  const start = c.i;
  let depth = 1;
  while (c.i < c.src.length && depth > 0) {
    const ch = c.src[c.i];
    if (ch === "\\") {
      c.i += 2;
      continue;
    }
    if (ch === "{") depth++;
    else if (ch === "}") depth--;
    c.i++;
  }
  return c.src.slice(start, Math.max(start, c.i - 1));
}
function readOptionalBracket(c) {
  skipWs(c);
  if (c.src[c.i] !== "[") return void 0;
  c.i++;
  const start = c.i;
  let depth = 1;
  while (c.i < c.src.length && depth > 0) {
    const ch = c.src[c.i];
    if (ch === "[") depth++;
    else if (ch === "]") depth--;
    c.i++;
  }
  return c.src.slice(start, Math.max(start, c.i - 1));
}
function parseAtom(c) {
  skipWs(c);
  if (c.i >= c.src.length) return "";
  const ch = c.src[c.i];
  if (ch === "{") {
    const inner = readGroupRaw(c);
    return `<mrow>${parseMathSeq({ src: inner, i: 0 })}</mrow>`;
  }
  if (ch === "\\") {
    c.i++;
    if (c.i >= c.src.length) return "";
    let cmd = "";
    if (/[A-Za-z]/.test(c.src[c.i])) {
      while (c.i < c.src.length && /[A-Za-z]/.test(c.src[c.i])) cmd += c.src[c.i++];
    } else {
      cmd = c.src[c.i++];
    }
    if (cmd === "left" || cmd === "right" || cmd === "big" || cmd === "Big" || cmd === "bigg" || cmd === "Bigg") {
      skipWs(c);
      if (c.src[c.i] === ".") {
        c.i++;
        return "";
      }
      return parseAtom(c);
    }
    if (cmd === "frac" || cmd === "dfrac" || cmd === "tfrac") {
      const num = parseMathSeq({ src: readGroupRaw(c), i: 0 });
      const den = parseMathSeq({ src: readGroupRaw(c), i: 0 });
      return `<mfrac><mrow>${num}</mrow><mrow>${den}</mrow></mfrac>`;
    }
    if (cmd === "sqrt") {
      const idx = readOptionalBracket(c);
      const body = parseMathSeq({ src: readGroupRaw(c), i: 0 });
      return idx ? `<mroot><mrow>${body}</mrow><mrow>${parseMathSeq({ src: idx, i: 0 })}</mrow></mroot>` : `<msqrt><mrow>${body}</mrow></msqrt>`;
    }
    if (cmd === "text" || cmd === "textrm" || cmd === "mathrm" || cmd === "operatorname" || cmd === "mbox") {
      return `<mtext>${escHtml(readGroupRaw(c))}</mtext>`;
    }
    if (cmd === "mathbf" || cmd === "boldsymbol" || cmd === "bm") {
      const body = parseMathSeq({ src: readGroupRaw(c), i: 0 });
      return `<mrow mathvariant="bold">${body}</mrow>`;
    }
    if (cmd === "mathbb") {
      const raw = readGroupRaw(c).trim();
      return `<mi>${escHtml(BLACKBOARD[raw] ?? raw)}</mi>`;
    }
    if (cmd === "mathcal" || cmd === "mathit" || cmd === "mathsf" || cmd === "mathtt") {
      const body = parseMathSeq({ src: readGroupRaw(c), i: 0 });
      return `<mrow>${body}</mrow>`;
    }
    if (cmd in ACCENTS) {
      const body = parseMathSeq({ src: readGroupRaw(c), i: 0 });
      return `<mover><mrow>${body}</mrow><mo>${ACCENTS[cmd]}</mo></mover>`;
    }
    if (cmd === "underline") {
      const body = parseMathSeq({ src: readGroupRaw(c), i: 0 });
      return `<munder><mrow>${body}</mrow><mo>_</mo></munder>`;
    }
    if (cmd === "binom" || cmd === "dbinom") {
      const a = parseMathSeq({ src: readGroupRaw(c), i: 0 });
      const b = parseMathSeq({ src: readGroupRaw(c), i: 0 });
      return `<mrow><mo>(</mo><mfrac linethickness="0"><mrow>${a}</mrow><mrow>${b}</mrow></mfrac><mo>)</mo></mrow>`;
    }
    if (cmd === "begin") {
      const env = readGroupRaw(c).trim();
      const endTag = `\\end{${env}}`;
      const endIdx = c.src.indexOf(endTag, c.i);
      const body = endIdx >= 0 ? c.src.slice(c.i, endIdx) : c.src.slice(c.i);
      c.i = endIdx >= 0 ? endIdx + endTag.length : c.src.length;
      const rows = body.split(/\\\\/).map((row) => row.trim()).filter(Boolean);
      const mtr = rows.map(
        (row) => `<mtr>${row.split("&").map((cell) => `<mtd>${parseMathSeq({ src: cell.trim(), i: 0 })}</mtd>`).join("")}</mtr>`
      ).join("");
      const table = `<mtable>${mtr}</mtable>`;
      if (env === "pmatrix") return `<mrow><mo>(</mo>${table}<mo>)</mo></mrow>`;
      if (env === "bmatrix") return `<mrow><mo>[</mo>${table}<mo>]</mo></mrow>`;
      if (env === "vmatrix") return `<mrow><mo>|</mo>${table}<mo>|</mo></mrow>`;
      if (env === "cases") return `<mrow><mo>{</mo>${table}</mrow>`;
      return table;
    }
    if (cmd === "displaystyle" || cmd === "textstyle" || cmd === "limits" || cmd === "nolimits") return "";
    if (MATH_FUNCS.has(cmd)) return `<mi>${escHtml(cmd)}</mi>`;
    if (cmd in MATH_SYMBOLS) {
      const sym = MATH_SYMBOLS[cmd];
      if (!sym) return "";
      return /^[A-Za-zα-ωΑ-Ω]$/.test(sym) ? `<mi>${sym}</mi>` : `<mo>${escHtml(sym)}</mo>`;
    }
    return `<mi>${escHtml(cmd)}</mi>`;
  }
  if (/[0-9]/.test(ch)) {
    const start = c.i;
    while (c.i < c.src.length && /[0-9.]/.test(c.src[c.i])) c.i++;
    return `<mn>${escHtml(c.src.slice(start, c.i))}</mn>`;
  }
  if (/[A-Za-z]/.test(ch)) {
    c.i++;
    return `<mi>${ch}</mi>`;
  }
  c.i++;
  return `<mo>${escHtml(ch)}</mo>`;
}
function parseMathSeq(c) {
  const parts = [];
  while (c.i < c.src.length) {
    skipWs(c);
    if (c.i >= c.src.length) break;
    if (c.src[c.i] === "}") {
      c.i++;
      break;
    }
    let base = parseAtom(c);
    if (!base) continue;
    let sub;
    let sup;
    for (let k = 0; k < 2; k++) {
      skipWs(c);
      if (c.src[c.i] === "_" && sub === void 0) {
        c.i++;
        sub = parseAtom(c);
      } else if (c.src[c.i] === "^" && sup === void 0) {
        c.i++;
        sup = parseAtom(c);
      } else {
        break;
      }
    }
    if (sub !== void 0 && sup !== void 0) base = `<msubsup>${base}<mrow>${sub}</mrow><mrow>${sup}</mrow></msubsup>`;
    else if (sub !== void 0) base = `<msub>${base}<mrow>${sub}</mrow></msub>`;
    else if (sup !== void 0) base = `<msup>${base}<mrow>${sup}</mrow></msup>`;
    parts.push(base);
  }
  return parts.join("");
}
function latexToMathML(tex, display = false) {
  const trimmed = tex.trim();
  if (!trimmed) return "";
  const body = parseMathSeq({ src: trimmed, i: 0 });
  return `<math${display ? ' display="block"' : ""}>${body}</math>`;
}
function resolveOcrImage(ref, images) {
  const cleaned = ref.trim().replace(/^<|>$/g, "").replace(/^\.\//, "");
  if (!cleaned) return void 0;
  if (/^data:image\//i.test(cleaned)) return cleaned;
  const direct = images.get(cleaned) ?? images.get(cleaned.toLowerCase());
  if (direct) return direct;
  const base = cleaned.split("/").pop() ?? cleaned;
  const byBase = images.get(base) ?? images.get(base.toLowerCase());
  if (byBase) return byBase;
  const stem = base.replace(/\.[a-z0-9]+$/i, "");
  return images.get(stem) ?? images.get(stem.toLowerCase());
}
const isPlaceholderAlt = (alt, ref) => {
  const a = alt.trim().toLowerCase();
  if (!a) return true;
  const base = (ref.split("/").pop() ?? ref).toLowerCase();
  return a === base || a === ref.toLowerCase() || /^img[-_]?\d+(\.[a-z0-9]+)?$/i.test(a);
};
function renderFigure(alt, ref, images) {
  const src = resolveOcrImage(ref, images);
  if (!src && !/^https?:\/\//i.test(ref)) return "";
  const finalSrc = src ?? ref.trim();
  const cleanAlt = alt.trim();
  if (!isPlaceholderAlt(cleanAlt, ref)) {
    return `<figure><img src="${escHtml(finalSrc)}" alt="${escHtml(cleanAlt)}"><figcaption>${escHtml(cleanAlt)}</figcaption></figure>`;
  }
  return `<p><img src="${escHtml(finalSrc)}" alt=""></p>`;
}
function renderInline(raw, images) {
  const tokens = [];
  const stash = (html) => `\0${tokens.push(html) - 1}\0`;
  let s = raw.replace(/`([^`\n]+)`/g, (_m, code) => stash(`<code>${escHtml(code)}</code>`));
  s = s.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_m, alt, ref) => {
    const src = resolveOcrImage(ref, images) ?? (/^https?:\/\//i.test(ref.trim()) ? ref.trim() : "");
    return src ? stash(`<img src="${escHtml(src)}" alt="${escHtml(alt.trim())}">`) : "";
  });
  s = s.replace(/\\\((.+?)\\\)/g, (_m, tex) => stash(latexToMathML(tex, false)));
  s = s.replace(/\$(?!\s)((?:\\\$|[^$\n])+?)(?<!\s)\$/g, (full, tex) => {
    if (/^\d[\d,.]*(?:\s+[a-zA-Z]{2,}|\s*$)/.test(tex)) return full;
    return stash(latexToMathML(tex, false));
  });
  s = s.replace(/<img\b[^>]*>/gi, (tag) => {
    const ref = /\ssrc=["']([^"']+)["']/i.exec(tag)?.[1] ?? "";
    const alt = /\salt=["']([^"']*)["']/i.exec(tag)?.[1] ?? "";
    const src = resolveOcrImage(ref, images) ?? (/^https?:\/\//i.test(ref) ? ref : "");
    return src ? stash(`<img src="${escHtml(src)}" alt="${escHtml(alt)}">`) : "";
  });
  s = s.replace(/<(\/?)(sup|sub|br|em|strong|b|i)\b[^>]*>/gi, (_m, slash, tag) => stash(`<${slash}${tag.toLowerCase()}>`));
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (_m, label, url) => stash(`<a href="${escHtml(url)}" target="_blank" rel="noreferrer noopener">${escHtml(label)}</a>`));
  s = escHtml(s);
  s = s.replace(/\*\*\*([^*]+)\*\*\*/g, "<strong><em>$1</em></strong>");
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/__([^_]+)__/g, "<strong>$1</strong>");
  s = s.replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, "<em>$1</em>");
  s = s.replace(/~~([^~]+)~~/g, "<del>$1</del>");
  return s.replace(/\u0000(\d+)\u0000/g, (_m, idx) => tokens[Number(idx)] ?? "");
}
function cleanHtmlTable(rawTable, images) {
  let t = rawTable.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, "");
  t = t.replace(/<img\b[^>]*>/gi, (tag) => {
    const ref = /\ssrc=["']([^"']+)["']/i.exec(tag)?.[1] ?? "";
    const alt = /\salt=["']([^"']*)["']/i.exec(tag)?.[1] ?? "";
    const src = resolveOcrImage(ref, images) ?? (/^https?:\/\//i.test(ref) ? ref : "");
    return src ? `<img src="${escHtml(src)}" alt="${escHtml(alt)}">` : "";
  });
  t = t.replace(/\$\$([\s\S]+?)\$\$/g, (_m, tex) => latexToMathML(tex, false));
  t = t.replace(/\\\((.+?)\\\)/g, (_m, tex) => latexToMathML(tex, false));
  t = t.replace(/\$(?!\s)((?:\\\$|[^$\n])+?)(?<!\s)\$/g, (full, tex) => /^\d[\d,.]*(?:\s+[a-zA-Z]{2,}|\s*$)/.test(tex) ? full : latexToMathML(tex, false));
  return t;
}
const isGfmSeparator = (line) => /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);
const splitPipeRow = (line) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
function ocrMarkdownToHtml(markdown, images = /* @__PURE__ */ new Map()) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let detectedTitle = "";
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) {
      i++;
      continue;
    }
    const fence = /^(`{3,}|~{3,})(.*)$/.exec(trimmed);
    if (fence) {
      const marker = fence[1][0];
      const len = fence[1].length;
      const codeLines = [];
      i++;
      while (i < lines.length && !new RegExp(`^${marker}{${len},}\\s*$`).test(lines[i].trim())) {
        codeLines.push(lines[i++]);
      }
      if (i < lines.length) i++;
      out.push(`<pre><code>${escHtml(codeLines.join("\n"))}</code></pre>`);
      continue;
    }
    if (trimmed.startsWith("$$") || trimmed.startsWith("\\[")) {
      const isBracket = trimmed.startsWith("\\[");
      const openLen = 2;
      const closeTok = isBracket ? "\\]" : "$$";
      const rest = trimmed.slice(openLen);
      const sameLineEnd = rest.indexOf(closeTok);
      if (sameLineEnd >= 0) {
        out.push(`<p>${latexToMathML(rest.slice(0, sameLineEnd), true)}</p>`);
        i++;
        continue;
      }
      const mathLines = [rest];
      i++;
      while (i < lines.length) {
        const endIdx = lines[i].indexOf(closeTok);
        if (endIdx >= 0) {
          mathLines.push(lines[i].slice(0, endIdx));
          i++;
          break;
        }
        mathLines.push(lines[i++]);
      }
      out.push(`<p>${latexToMathML(mathLines.join("\n"), true)}</p>`);
      continue;
    }
    if (/^(?:<html\b[^>]*>\s*<body\b[^>]*>\s*)?<table\b/i.test(trimmed)) {
      const tblLines = [line];
      if (!/<\/table>/i.test(line)) {
        i++;
        while (i < lines.length) {
          tblLines.push(lines[i]);
          if (/<\/table>/i.test(lines[i])) {
            i++;
            break;
          }
          i++;
        }
      } else {
        i++;
      }
      const joined = tblLines.join("\n");
      const match = /<table\b[\s\S]*<\/table>/i.exec(joined);
      if (match) out.push(cleanHtmlTable(match[0], images));
      continue;
    }
    const imgLine = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(trimmed);
    if (imgLine) {
      const fig = renderFigure(imgLine[1], imgLine[2], images);
      if (fig) out.push(fig);
      i++;
      continue;
    }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      out.push("<hr>");
      i++;
      continue;
    }
    const heading = /^(#{1,6})\s+(.+?)\s*#*$/.exec(trimmed);
    if (heading) {
      const level = Math.min(4, Math.max(1, heading[1].length));
      const rawText = heading[2].trim();
      if (!detectedTitle && level === 1) {
        detectedTitle = rawText.replace(/[*_`]/g, "").trim();
      }
      out.push(`<h${level}>${renderInline(rawText, images)}</h${level}>`);
      i++;
      continue;
    }
    if (line.includes("|") && i + 1 < lines.length && isGfmSeparator(lines[i + 1])) {
      const headerCells = splitPipeRow(line);
      i += 2;
      const bodyRows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes("|")) {
        bodyRows.push(splitPipeRow(lines[i++]));
      }
      const thead = `<thead><tr>${headerCells.map((c) => `<th>${renderInline(c, images)}</th>`).join("")}</tr></thead>`;
      const tbody = bodyRows.length ? `<tbody>${bodyRows.map((r) => `<tr>${r.map((c) => `<td>${renderInline(c, images)}</td>`).join("")}</tr>`).join("")}</tbody>` : "";
      out.push(`<table>${thead}${tbody}</table>`);
      continue;
    }
    if (trimmed.startsWith(">")) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i++].trim().replace(/^>\s?/, ""));
      }
      out.push(`<blockquote><p>${renderInline(quoteLines.join(" "), images)}</p></blockquote>`);
      continue;
    }
    if (/^[-*+]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(lines[i++].trim().replace(/^[-*+]\s+/, ""));
      }
      out.push(`<ul>${items.map((it) => `<li>${renderInline(it, images)}</li>`).join("")}</ul>`);
      continue;
    }
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(lines[i++].trim().replace(/^\d+[.)]\s+/, ""));
      }
      out.push(`<ol>${items.map((it) => `<li>${renderInline(it, images)}</li>`).join("")}</ol>`);
      continue;
    }
    const para = [];
    while (i < lines.length) {
      const cur = lines[i].trim();
      if (!cur || /^(#{1,6})\s+/.test(cur) || /^(`{3,}|~{3,})/.test(cur) || cur.startsWith("$$") || cur.startsWith("\\[") || cur.startsWith(">") || /^[-*+]\s+/.test(cur) || /^\d+[.)]\s+/.test(cur) || /^!\[[^\]]*\]\([^)]+\)$/.test(cur) || /^(?:<html\b[^>]*>\s*<body\b[^>]*>\s*)?<table\b/i.test(cur) || lines[i].includes("|") && i + 1 < lines.length && isGfmSeparator(lines[i + 1])) break;
      para.push(cur);
      i++;
    }
    if (para.length) out.push(`<p>${renderInline(para.join(" "), images)}</p>`);
  }
  return { detectedTitle, html: out.join("\n") };
}
const OCR_CONFIG_KEY = "ocrConfig";
const MISTRAL_OCR_BASE = "https://api.mistral.ai";
const MISTRAL_OCR_MODEL = "mistral-ocr-latest";
const MINERU_BASE = "https://mineru.net";
const MINERU_MODELS = ["vlm", "pipeline"];
async function loadOcrConfig() {
  const raw = (await chrome.storage.local.get(OCR_CONFIG_KEY))[OCR_CONFIG_KEY];
  if (!raw?.apiKey?.trim()) return void 0;
  return {
    provider: raw.provider === "mineru" ? "mineru" : "mistral",
    apiKey: raw.apiKey.trim(),
    model: raw.model?.trim() || void 0,
    baseUrl: raw.baseUrl?.trim() || void 0
  };
}
async function saveOcrConfig(cfg) {
  if (!cfg || !cfg.apiKey.trim()) {
    await chrome.storage.local.remove(OCR_CONFIG_KEY);
    return;
  }
  await chrome.storage.local.set({
    [OCR_CONFIG_KEY]: {
      provider: cfg.provider,
      apiKey: cfg.apiKey.trim(),
      ...cfg.model?.trim() ? { model: cfg.model.trim() } : {},
      ...cfg.baseUrl?.trim() ? { baseUrl: cfg.baseUrl.trim() } : {}
    }
  });
}
const ocrProviderLabel = (p) => p === "mineru" ? "MinerU" : "Mistral OCR";
function bytesToBase64(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 32768) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
  }
  return btoa(binary);
}
function guessImageMime(name) {
  const ext = name.match(/\.([a-z0-9]+)$/i)?.[1].toLowerCase();
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  if (ext === "gif") return "image/gif";
  return "image/jpeg";
}
function indexImage(map, rawKey, dataUri) {
  const key = rawKey.replace(/^\/+/, "").replace(/^\.\//, "");
  if (!key) return;
  map.set(key, dataUri);
  map.set(key.toLowerCase(), dataUri);
  const base = key.split("/").pop() ?? key;
  map.set(base, dataUri);
  map.set(base.toLowerCase(), dataUri);
  const stem = base.replace(/\.[a-z0-9]+$/i, "");
  if (stem) {
    map.set(stem, dataUri);
    map.set(stem.toLowerCase(), dataUri);
  }
}
async function readErrorSnippet(res) {
  const text = await res.text().catch(() => "");
  try {
    const j = JSON.parse(text);
    const msg = j.message ?? j.msg ?? (typeof j.error === "string" ? j.error : j.error?.message);
    if (msg) return String(msg).slice(0, 180);
  } catch {
  }
  return text.slice(0, 180);
}
async function runMistralOcr(file, config, onProgress) {
  onProgress?.("正在编码 PDF 并发送到 Mistral OCR…");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.byteLength > 48 * 1024 * 1024) {
    throw new Error("PDF 文件超过 48 MB，超出 Mistral OCR 单次上限。");
  }
  const b64 = bytesToBase64(bytes);
  const base = (config.baseUrl || MISTRAL_OCR_BASE).replace(/\/+$/, "");
  const endpoint = /\/v1\/ocr$/i.test(base) ? base : `${base}/v1/ocr`;
  let res;
  try {
    res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`
      },
      body: JSON.stringify({
        model: config.model || MISTRAL_OCR_MODEL,
        document: {
          type: "document_url",
          document_url: `data:application/pdf;base64,${b64}`
        },
        include_image_base64: true
      })
    });
  } catch {
    throw new Error(`无法连接 Mistral OCR（${endpoint}），请检查网络或代理设置。`);
  }
  if (!res.ok) {
    const detail = await readErrorSnippet(res);
    if (res.status === 401 || res.status === 403) throw new Error("Mistral API Key 无效或无权限，请到设置页检查。");
    if (res.status === 429) throw new Error("Mistral OCR 请求过于频繁或额度不足（429），请稍后再试。");
    throw new Error(`Mistral OCR 失败（${res.status}）${detail ? `：${detail}` : ""}`);
  }
  onProgress?.("正在整理 Markdown 与高清插图…");
  const data = await res.json();
  const pages = [...data.pages ?? []].sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  const images = /* @__PURE__ */ new Map();
  const mdParts = [];
  for (const page of pages) {
    for (const img of page.images ?? []) {
      if (!img.id || !img.image_base64) continue;
      const uri = img.image_base64.startsWith("data:") ? img.image_base64 : `data:${guessImageMime(img.id)};base64,${img.image_base64}`;
      indexImage(images, img.id, uri);
    }
    if (page.markdown?.trim()) mdParts.push(page.markdown.trim());
  }
  return {
    markdown: mdParts.join("\n\n"),
    images,
    pages: data.usage_info?.pages_processed ?? pages.length
  };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function runMinerUOcr(file, filename, config, onProgress, pollIntervalMs = 3e3) {
  const base = (config.baseUrl || MINERU_BASE).replace(/\/+$/, "");
  const authHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${config.apiKey}`
  };
  const safeName = (/\.pdf$/i.test(filename) ? filename : `${filename || "document"}.pdf`).replace(/[\\/:*?"<>|]/g, "_");
  onProgress?.("正在向 MinerU 申请上传任务…");
  let initRes;
  try {
    initRes = await fetch(`${base}/api/v4/file-urls/batch`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        files: [{ name: safeName, is_ocr: true, enable_formula: true, enable_table: true }],
        model_version: config.model || "vlm"
      })
    });
  } catch {
    throw new Error(`无法连接 MinerU（${base}），请检查网络。`);
  }
  if (!initRes.ok) {
    const detail = await readErrorSnippet(initRes);
    if (initRes.status === 401 || initRes.status === 403) throw new Error("MinerU API Token 无效或已过期，请到设置页更新。");
    throw new Error(`MinerU 创建任务失败（${initRes.status}）${detail ? `：${detail}` : ""}`);
  }
  const initJson = await initRes.json();
  const batchId = initJson.data?.batch_id;
  const uploadUrl = initJson.data?.file_urls?.[0];
  if (initJson.code !== 0 || !batchId || !uploadUrl) {
    throw new Error(`MinerU 创建任务失败：${initJson.msg || "未返回上传地址"}`);
  }
  onProgress?.("正在上传 PDF 到 MinerU…");
  const bytes = await file.arrayBuffer();
  const putRes = await fetch(uploadUrl, { method: "PUT", body: bytes });
  if (!putRes.ok) {
    throw new Error(`上传 PDF 到 MinerU 失败（${putRes.status}）`);
  }
  let zipUrl = "";
  let totalPages = 0;
  const maxPolls = 120;
  for (let attempt = 0; attempt < maxPolls; attempt++) {
    if (attempt > 0) await sleep(pollIntervalMs);
    const statusRes = await fetch(`${base}/api/v4/extract-results/batch/${encodeURIComponent(batchId)}`, {
      headers: { Authorization: `Bearer ${config.apiKey}` }
    });
    if (!statusRes.ok) {
      if (statusRes.status === 401 || statusRes.status === 403) throw new Error("MinerU API Token 无效或已过期。");
      continue;
    }
    const statusJson = await statusRes.json();
    const item = statusJson.data?.extract_result?.[0];
    if (!item) continue;
    const state = (item.state ?? "").toLowerCase();
    const prog = item.extract_progress;
    if (prog?.total_pages) totalPages = prog.total_pages;
    if (state === "done") {
      zipUrl = item.full_zip_url ?? "";
      break;
    }
    if (state === "failed" || state === "error") {
      throw new Error(`MinerU 解析失败：${item.err_msg || "云端返回错误"}`);
    }
    if (prog?.extracted_pages && prog?.total_pages) {
      onProgress?.(`MinerU 正在解析（${prog.extracted_pages}/${prog.total_pages} 页）…`);
    } else if (state === "running" || state === "converting") {
      onProgress?.("MinerU 正在解析版面、公式与图片…");
    } else {
      onProgress?.("MinerU 云端排队中…");
    }
  }
  if (!zipUrl) throw new Error("MinerU 解析超时或未返回结果包。");
  onProgress?.("正在下载并解包图文结果…");
  const zipRes = await fetch(zipUrl);
  if (!zipRes.ok) throw new Error(`下载 MinerU 结果包失败（${zipRes.status}）`);
  const entries = await readZip(new Uint8Array(await zipRes.arrayBuffer()));
  const dec2 = new TextDecoder();
  const images = /* @__PURE__ */ new Map();
  let bestMd = "";
  let bestMdLen = -1;
  for (const [name, data] of entries) {
    if (/\.(png|jpe?g|webp|gif)$/i.test(name)) {
      const uri = `data:${guessImageMime(name)};base64,${bytesToBase64(data)}`;
      indexImage(images, name, uri);
    } else if (/\.md$/i.test(name)) {
      const text = dec2.decode(data);
      const isFull = /(?:^|\/)full\.md$/i.test(name);
      if (isFull || text.length > bestMdLen) {
        bestMd = text;
        bestMdLen = isFull ? Number.MAX_SAFE_INTEGER : text.length;
      }
    }
  }
  if (!bestMd.trim()) throw new Error("MinerU 结果包里没有找到 Markdown 正文。");
  return { markdown: bestMd, images, pages: totalPages || 1 };
}
async function pdfToArticleViaOcr(file, fallbackTitle, config, onProgress, opts) {
  if (!config.apiKey.trim()) {
    throw new Error("尚未配置 PDF OCR 服务，请先到设置页填写 Mistral OCR 或 MinerU 的 API Key。");
  }
  const raw = config.provider === "mineru" ? await runMinerUOcr(file, fallbackTitle, config, onProgress, opts?.pollIntervalMs) : await runMistralOcr(file, config, onProgress);
  if (!raw.markdown.trim()) throw new Error("OCR 未能从这份 PDF 中识别出正文内容。");
  const { detectedTitle, html } = ocrMarkdownToHtml(raw.markdown, raw.images);
  if (!html.trim()) throw new Error("OCR 返回的内容转换后为空。");
  return {
    title: fallbackTitle.trim() || detectedTitle || "PDF 文章",
    content: html,
    pages: raw.pages,
    provider: config.provider
  };
}
const ocr = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  MINERU_BASE,
  MINERU_MODELS,
  MISTRAL_OCR_BASE,
  MISTRAL_OCR_MODEL,
  OCR_CONFIG_KEY,
  loadOcrConfig,
  ocrProviderLabel,
  pdfToArticleViaOcr,
  saveOcrConfig
}, Symbol.toStringTag, { value: "Module" }));
class AIError extends Error {
}
async function chatCompletions(opts) {
  const stream = typeof opts.onDelta === "function";
  const url = `${opts.baseUrl.replace(/\/+$/, "")}/chat/completions`;
  let res;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${opts.apiKey}`
      },
      body: JSON.stringify({
        model: opts.model,
        messages: opts.messages,
        temperature: opts.temperature,
        stream
      }),
      signal: opts.signal
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new AIError(`网络错误：无法连接到 ${opts.baseUrl}，请检查网络或代理设置。`);
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new AIError(friendlyHttpError(res.status, body));
  }
  if (stream) return readSseStream(res, opts.onDelta);
  const data = await res.json().catch(() => null);
  const text = data?.choices?.[0]?.message?.content;
  if (typeof text !== "string" || text.length === 0) {
    throw new AIError("API 返回了无法解析的响应。");
  }
  return text;
}
async function readSseStream(res, onDelta) {
  if (!res.body) throw new AIError("API 未返回流式响应体。");
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let full = "";
  try {
    for (; ; ) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split("\n\n");
      buffer = events.pop() ?? "";
      for (const event of events) {
        for (const line of event.split("\n")) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const payload = trimmed.slice(5).trim();
          if (!payload || payload === "[DONE]") continue;
          try {
            const delta = JSON.parse(payload)?.choices?.[0]?.delta;
            const chunk = delta?.content;
            if (typeof chunk === "string" && chunk.length > 0) {
              full += chunk;
              onDelta(chunk);
            }
          } catch {
          }
        }
      }
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
    }
  }
  if (full.length === 0) throw new AIError("API 返回了空的流式响应。");
  return full;
}
function friendlyHttpError(status, body) {
  switch (status) {
    case 400:
      return `请求参数有误 (400)。${extractApiMessage(body)}`;
    case 401:
      return "API Key 无效或已过期 (401)，请到设置页检查 API Key。";
    case 403:
      return "没有访问权限 (403)，请检查 API Key 权限或账户状态。";
    case 404:
      return "接口或模型不存在 (404)，请到设置页检查模型名称。";
    case 429:
      return "请求过于频繁或额度不足 (429)，请稍后再试或检查账户余额。";
    default:
      if (status >= 500) return `服务端错误 (${status})，请稍后再试。`;
      return `请求失败 (${status})。${extractApiMessage(body)}`;
  }
}
function extractApiMessage(body) {
  try {
    const msg = JSON.parse(body)?.error?.message;
    return typeof msg === "string" ? msg.slice(0, 200) : "";
  } catch {
    return "";
  }
}
const DEEPSEEK_BASE_URL = "https://api.deepseek.com";
const DEEPSEEK_MODELS = ["deepseek-v4-flash", "deepseek-chat", "deepseek-reasoner"];
function createDeepSeekProvider(settings) {
  return {
    chat(messages, opts) {
      return chatCompletions({
        baseUrl: settings.baseUrl || DEEPSEEK_BASE_URL,
        apiKey: settings.apiKey,
        model: settings.model || "deepseek-v4-flash",
        temperature: settings.temperature,
        messages,
        signal: opts?.signal,
        onDelta: opts?.onDelta
      });
    }
  };
}
const OPENAI_BASE_URL = "https://api.openai.com/v1";
const OPENAI_MODELS = ["gpt-4.1", "gpt-4.1-mini", "gpt-4o", "gpt-5"];
function createOpenAIProvider(settings) {
  return {
    chat(messages, opts) {
      return chatCompletions({
        baseUrl: settings.baseUrl || OPENAI_BASE_URL,
        apiKey: settings.apiKey,
        model: settings.model || "gpt-4.1",
        temperature: settings.temperature,
        messages,
        signal: opts?.signal,
        onDelta: opts?.onDelta
      });
    }
  };
}
const OLLAMA_BASE_URL = "http://localhost:11434";
const OLLAMA_MODELS = ["deepseek-r1", "qwen3", "llama3.1"];
function createOllamaProvider(settings) {
  const baseUrl = (settings.baseUrl || OLLAMA_BASE_URL).replace(/\/+$/, "");
  return {
    async chat(messages, opts) {
      const stream = typeof opts?.onDelta === "function";
      let res;
      try {
        res = await fetch(`${baseUrl}/api/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: settings.model || "deepseek-r1",
            messages,
            stream,
            options: { temperature: settings.temperature }
          }),
          signal: opts?.signal
        });
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") throw e;
        throw new AIError(`无法连接 Ollama (${baseUrl})，请确认已在本地运行 ollama serve。`);
      }
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        if (res.status === 404) {
          throw new AIError(`模型不存在 (404)，请先用 ollama pull ${settings.model} 拉取模型。${body.slice(0, 120)}`);
        }
        throw new AIError(`Ollama 请求失败 (${res.status})。${body.slice(0, 120)}`);
      }
      if (stream) return readNdjsonStream(res, opts.onDelta);
      const data = await res.json().catch(() => null);
      const text = data?.message?.content;
      if (typeof text !== "string" || text.length === 0) {
        throw new AIError("Ollama 返回了无法解析的响应。");
      }
      return text;
    }
  };
}
async function readNdjsonStream(res, onDelta) {
  if (!res.body) throw new AIError("Ollama 未返回流式响应体。");
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let full = "";
  try {
    for (; ; ) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        let obj;
        try {
          obj = JSON.parse(trimmed);
        } catch {
          continue;
        }
        const rec = obj;
        if (rec?.error) throw new AIError(`Ollama 错误：${String(rec.error).slice(0, 160)}`);
        const chunk = rec?.message?.content;
        if (typeof chunk === "string" && chunk.length > 0) {
          full += chunk;
          onDelta(chunk);
        }
      }
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
    }
  }
  if (full.length === 0) throw new AIError("Ollama 返回了空的流式响应。");
  return full;
}
const IMPORT_ACCEPT = `application/pdf,.pdf,${BOOK_ACCEPT},text/html,.html,.htm`;
const HTML_URL_PREFIX = "markread://html/";
const isPdf = (f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);
const isHtml = (f) => f.type === "text/html" || /\.html?$/i.test(f.name);
const normSpace = (s) => (s ?? "").replace(/\s+/g, " ").trim();
const isHttpUrl = (u) => !!u && /^https?:\/\//i.test(u.trim());
function preserveInternalAnchors(container) {
  const referenced = /* @__PURE__ */ new Set();
  for (const a of container.querySelectorAll('a[href^="#"]')) {
    const raw = (a.getAttribute("href") ?? "").slice(1);
    if (!raw || raw.startsWith("mrb-")) continue;
    referenced.add(raw);
    try {
      referenced.add(decodeURIComponent(raw));
    } catch {
    }
  }
  if (!referenced.size) return;
  const mapped = /* @__PURE__ */ new Set();
  for (const el of container.querySelectorAll("[id]")) {
    const id = el.getAttribute("id") ?? "";
    if (!id || id.startsWith("mrb-") || !referenced.has(id)) continue;
    el.setAttribute("id", `mrb-h-${id}`);
    mapped.add(id);
  }
  if (!mapped.size) return;
  for (const a of container.querySelectorAll('a[href^="#"]')) {
    const raw = (a.getAttribute("href") ?? "").slice(1);
    if (!raw || raw.startsWith("mrb-")) continue;
    let decoded = raw;
    try {
      decoded = decodeURIComponent(raw);
    } catch {
    }
    if (mapped.has(decoded)) {
      a.setAttribute("href", "#" + encodeURIComponent(`mrb-h-${decoded}`));
    }
  }
}
function parseImportedHtml(raw, filename) {
  const fallbackTitle = filename.replace(/\.html?$/i, "").trim() || "HTML 文章";
  const mr = parsePageHtml(raw);
  if (mr && mr.content.trim()) {
    return {
      title: normSpace(mr.title) || fallbackTitle,
      byline: normSpace(mr.byline),
      siteName: normSpace(mr.siteName) || "本地 HTML",
      url: isHttpUrl(mr.url) ? mr.url.trim() : "",
      content: mr.content.trim()
    };
  }
  if (typeof DOMParser !== "undefined") {
    const doc = new DOMParser().parseFromString(raw, "text/html");
    const meta = (sel) => normSpace(doc.querySelector(sel)?.getAttribute("content"));
    const title = meta('meta[property="og:title"]') || normSpace(doc.querySelector("title")?.textContent) || normSpace(doc.querySelector("header#title-block-header h1, h1")?.textContent) || fallbackTitle;
    const byline = meta('meta[name="author"]') || normSpace(doc.querySelector("header#title-block-header .author, .author")?.textContent);
    const siteName = meta('meta[property="og:site_name"]') || meta('meta[name="application-name"]') || "本地 HTML";
    const canonical = normSpace(doc.querySelector('link[rel="canonical"]')?.getAttribute("href"));
    const srcMeta = meta('meta[name="source-url"]');
    const url = isHttpUrl(srcMeta) ? srcMeta : isHttpUrl(canonical) ? canonical : "";
    const bodyTextLen = normSpace(doc.body?.textContent).length;
    const articles = doc.querySelectorAll("article");
    const mains = doc.querySelectorAll("main");
    let source = doc.body;
    if (articles.length === 1 && normSpace(articles[0].textContent).length >= bodyTextLen * 0.5) {
      source = articles[0];
    } else if (mains.length === 1 && normSpace(mains[0].textContent).length >= bodyTextLen * 0.5) {
      source = mains[0];
    }
    const clone = source ? source.cloneNode(true) : doc.createElement("div");
    clone.querySelectorAll("script,style,link,meta,noscript,iframe,frame,object,embed,form,template").forEach((el) => el.remove());
    const titleHeader = clone.querySelector("header#title-block-header");
    if (titleHeader) {
      const abstract = titleHeader.querySelector(".abstract");
      if (abstract) titleHeader.before(abstract);
      titleHeader.remove();
    }
    const firstEl = clone.firstElementChild;
    if (firstEl?.tagName === "H1" && normSpace(firstEl.textContent).toLowerCase() === title.toLowerCase()) {
      firstEl.remove();
    }
    preserveInternalAnchors(clone);
    return { title, byline, siteName, url, content: clone.innerHTML.trim() };
  }
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(raw)?.[1];
  const authorMatch = /<meta\b[^>]*name=["']author["'][^>]*content=["']([^"']+)["']/i.exec(raw)?.[1];
  const srcMatch = /<meta\b[^>]*name=["']source-url["'][^>]*content=["']([^"']+)["']/i.exec(raw)?.[1];
  const bodyMatch = /<body\b[^>]*>([\s\S]*?)<\/body>/i.exec(raw)?.[1] ?? raw;
  const content = bodyMatch.replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, "").trim();
  return {
    title: normSpace(titleMatch) || fallbackTitle,
    byline: normSpace(authorMatch),
    siteName: "本地 HTML",
    url: isHttpUrl(srcMatch) ? srcMatch.trim() : "",
    content
  };
}
async function importFiles(files, tags, onProgress, opts) {
  const list = [...files].filter((f) => isPdf(f) || bookFormat(f.name) || isHtml(f));
  if (!list.length) return { message: "只能导入 PDF、电子书（EPUB / MOBI / AZW3 / FB2 / CBZ）和 HTML 文件。", failed: true };
  const ocrConfig = opts?.pdfOcr ? await loadOcrConfig() : void 0;
  if (opts?.pdfOcr && list.some(isPdf) && !ocrConfig) {
    return { message: "尚未配置 PDF OCR 服务：请先在设置页「PDF 高还原转网页（OCR）」填写 Mistral OCR 或 MinerU API Key。", failed: true };
  }
  const allExisting = (await listPages()).filter((p) => !p.deleted);
  const existingFiles = allExisting.filter((p) => isFileEntry(p));
  const existingArticles = allExisting.filter((p) => !isFileEntry(p));
  const skipped = [];
  const errors = [];
  const added = [];
  let lastId;
  for (const [i, f] of list.entries()) {
    onProgress?.(`正在导入 ${i + 1}/${list.length}：${f.name}`);
    if (isHtml(f)) {
      try {
        const parsed = parseImportedHtml(await f.text(), f.name);
        if (!parsed.content) {
          errors.push(`「${f.name}」正文是空的，未能导入。`);
          continue;
        }
        const size = new Blob([parsed.content]).size;
        const normSrc = parsed.url ? normalizeUrl(parsed.url) : "";
        const dup2 = existingArticles.find((p) => normSrc && p.url && normalizeUrl(p.url) === normSrc || p.title === parsed.title && p.size === size);
        if (dup2) {
          skipped.push(f.name);
          lastId = dup2.id;
          continue;
        }
        const id = crypto.randomUUID();
        const savedAt = (/* @__PURE__ */ new Date()).toISOString();
        const url = parsed.url || `${HTML_URL_PREFIX}${id}`;
        await putArticle({ id, title: parsed.title, url, siteName: parsed.siteName, byline: parsed.byline, content: parsed.content, savedAt });
        await editPages((l) => [{
          id,
          title: parsed.title,
          url,
          siteName: parsed.siteName,
          ...parsed.byline ? { byline: parsed.byline } : {},
          savedAt,
          size,
          pending: true,
          ...tags?.length ? { tags } : {},
          updatedAt: Date.now()
        }, ...l]);
        existingArticles.push({ id, title: parsed.title, size, url });
        lastId = id;
        added.push(id);
      } catch (e) {
        errors.push(`「${f.name}」没能导入：${e instanceof Error ? e.message : String(e)}`);
      }
      continue;
    }
    const format = isPdf(f) ? void 0 : bookFormat(f.name);
    const title = f.name.replace(/\.[a-z0-9]+$/i, "") || (format ? "电子书" : "PDF");
    if (isPdf(f) && opts?.pdfOcr && ocrConfig) {
      try {
        const res = await pdfToArticleViaOcr(f, title, ocrConfig, (m) => onProgress?.(`${i + 1}/${list.length} · ${f.name}：${m}`));
        const size = new Blob([res.content]).size;
        const dup2 = existingArticles.find((p) => p.title === res.title && p.size === size);
        if (dup2) {
          skipped.push(f.name);
          lastId = dup2.id;
          continue;
        }
        const id = crypto.randomUUID();
        const savedAt = (/* @__PURE__ */ new Date()).toISOString();
        const url = `${HTML_URL_PREFIX}${id}`;
        const siteName = "PDF · OCR 网页版";
        await putArticle({ id, title: res.title, url, siteName, byline: "", content: res.content, savedAt });
        await editPages((l) => [{
          id,
          title: res.title,
          url,
          siteName,
          savedAt,
          size,
          pending: true,
          ...tags?.length ? { tags } : {},
          updatedAt: Date.now()
        }, ...l]);
        existingArticles.push({ id, title: res.title, size, url });
        lastId = id;
        added.push(id);
      } catch (e) {
        errors.push(`「${f.name}」OCR 转换失败：${e instanceof Error ? e.message : String(e)}`);
      }
      continue;
    }
    const dup = existingFiles.find((p) => p.title === title && p.size === f.size);
    if (dup) {
      skipped.push(f.name);
      lastId = dup.id;
      continue;
    }
    try {
      const id = crypto.randomUUID();
      const savedAt = (/* @__PURE__ */ new Date()).toISOString();
      const siteName = format ? "电子书" : "本地 PDF";
      const file = new Blob([f], { type: format ? BOOK_MIME[format] : "application/pdf" });
      const stored = format ? { book: file } : { pdf: file };
      const excerpt = await fileExcerpt(stored, format);
      await putArticle({ id, title, url: "", siteName, byline: "", content: "", savedAt, ...stored, ...excerpt ? { excerpt } : {} });
      await editPages((l) => [{ id, title, url: "", siteName, savedAt, size: f.size, pending: true, ...format ? { kind: "ebook", format } : { kind: "pdf" }, ...tags?.length ? { tags } : {}, updatedAt: Date.now() }, ...l]);
      existingFiles.push({ id, title, size: f.size });
      lastId = id;
      added.push(id);
    } catch (e) {
      errors.push(`「${f.name}」没能导入：${e instanceof Error ? e.message : String(e)}`);
    }
  }
  await tagNew(added, { add: true });
  if (added.length) void chrome.runtime?.sendMessage?.({ type: "DRIVE_SYNC_NOW" })?.catch(() => {
  });
  const message = [
    added.length ? `已导入 ${added.length} 个文件。` : "",
    skipped.length ? `${skipped.length === 1 ? `「${skipped[0]}」` : `${skipped.length} 个文件`}之前已经导入过，没有重复添加。` : "",
    ...errors
  ].filter(Boolean).join("");
  return { message, failed: errors.length > 0, lastId };
}
const CUSTOM_CLIENT_ID_KEY = "driveClientId";
const WEBDAV_CONFIG_KEY = "webdavConfig";
const providerLabel = (p) => p === "webdav" ? "坚果云" : "Google Drive";
export {
  AIError as A,
  CUSTOM_CLIENT_ID_KEY as C,
  DEEPSEEK_MODELS as D,
  IMPORT_ACCEPT as I,
  MINERU_MODELS as M,
  OCR_CONFIG_KEY as O,
  WEBDAV_CONFIG_KEY as W,
  buildZip as a,
  buildCleanHtml as b,
  MISTRAL_OCR_MODEL as c,
  MINERU_BASE as d,
  MISTRAL_OCR_BASE as e,
  OPENAI_MODELS as f,
  OLLAMA_MODELS as g,
  OLLAMA_BASE_URL as h,
  importFiles as i,
  providerLabel as j,
  createOllamaProvider as k,
  loadOcrConfig as l,
  createOpenAIProvider as m,
  createDeepSeekProvider as n,
  ocrProviderLabel as o,
  parsePageHtml as p,
  fileExcerpt as q,
  readZip as r,
  saveOcrConfig as s,
  ocr as t
};
