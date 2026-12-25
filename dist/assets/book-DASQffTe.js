import { r as reactExports, j as jsxRuntimeExports, c as clientExports } from "./client-C0CDresp.js";
import { O as Overlayer } from "./view-CwOrNA2S.js";
import { B as BOOK_MIME, l as listPages } from "./pages-BbGoonvV.js";
import { S as SHADOW_CSS } from "./InlineExplanation-C-cYfFsf.js";
import { R as Root } from "./Root-dxyFdslk.js";
import { g as getArticle, L as LOCAL_HL_PREFIX, e as editHighlights, d as dropExplain, p as pushExplain, N as NOTE_MAX } from "./idb-DAQptKq1.js";
import { D as DEFAULT_PREFS, l as loadPrefs, o as onPrefsChanged, p as posKey, S as SIZE, T as THEMES, a as Stars, s as setRating, W as WIDTHS, R as ResizeHandle, b as savePrefs, c as setArchived } from "./ResizeHandle-eXs2qOTs.js";
import "./preload-helper-BbOs9S9B.js";
import "./Markdown-DjJw-V-8.js";
import "./storage-DVMC2nf4.js";
function fixedEnd(range, x, y) {
  const rects = Array.from(range.getClientRects()).filter((r2) => r2.width > 0.5);
  const a = rects[0], b = rects[rects.length - 1];
  const keepStart = !a || !b || Math.hypot(x - b.right, y - (b.top + b.bottom) / 2) <= Math.hypot(x - a.left, y - (a.top + a.bottom) / 2);
  const r = range.cloneRange();
  r.collapse(keepStart);
  return r;
}
function selectionHandles(rects, color) {
  if (!rects.length) return [];
  const a = rects[0], b = rects[rects.length - 1];
  const knob = 14;
  const make = (x, top, bottom, side) => {
    const h = document.createElement("div");
    h.className = "mr-sel-handle";
    h.style.cssText = `position:absolute;left:${x - 1}px;top:${top}px;width:2px;height:${bottom - top}px;background:${color};pointer-events:none`;
    const k = document.createElement("div");
    k.style.cssText = `position:absolute;top:${bottom - top}px;${side === "start" ? `right:-1px;border-radius:50% 0 50% 50%` : `left:-1px;border-radius:0 50% 50% 50%`};width:${knob}px;height:${knob}px;background:${color}`;
    h.appendChild(k);
    return h;
  };
  return [make(a.left, a.top, a.bottom, "start"), make(b.right, b.top, b.bottom, "end")];
}
const KEY = "mr-touchlog";
const touchLogOn = () => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};
const lines = [];
let status = "";
let moves = 0;
function tlog(msg2) {
  if (!touchLogOn()) return;
  if (msg2.startsWith("move")) {
    moves++;
    status = `move ×${moves}${msg2.slice(4)}${status.includes("｜") ? "｜" + status.split("｜")[1] : ""}`;
    render();
    return;
  }
  if (msg2.includes("选区")) {
    status = `${status.split("｜")[0]}｜${msg2}`;
    render();
    return;
  }
  if (moves || status) {
    lines.push(status);
    moves = 0;
    status = "";
  }
  lines.push(`${(/* @__PURE__ */ new Date()).toISOString().slice(17, 22)} ${msg2}`);
  while (lines.length > 12) lines.shift();
  render();
}
function render() {
  let el = document.getElementById("mr-touchlog");
  if (!el) {
    el = document.createElement("pre");
    el.id = "mr-touchlog";
    el.style.cssText = "position:fixed;left:4px;right:4px;top:calc(env(safe-area-inset-top) + 48px);z-index:99;margin:0;padding:6px 8px;background:#fff;color:#000;border:1px solid #000;font:11px/1.35 monospace;white-space:pre-wrap;pointer-events:none;max-height:40vh;overflow:hidden";
    document.body.appendChild(el);
  }
  el.textContent = [...lines, status].filter(Boolean).join("\n");
}
const BOOK_COLORS = {
  light: { bg: "#ffffff", fg: "#1f2328", link: "#2563eb", line: "#e5e7eb", muted: "#6b7280" },
  sepia: { bg: "#f4ecd8", fg: "#433422", link: "#8a5a1c", line: "#e0d4b8", muted: "#7a6a55" },
  dark: { bg: "#1e1f22", fg: "#e3e3e6", link: "#7ab4ff", line: "#34353a", muted: "#9a9aa2" },
  eink: { bg: "#ffffff", fg: "#000000", link: "#000000", line: "#888888", muted: "#333333" }
};
const BLOCKS = "p, li, blockquote, td, th, h1, h2, h3, h4, h5, h6, pre, figcaption, dd, dt, div";
const Segmenter = Intl.Segmenter;
const seg = Segmenter ? new Segmenter("zh", { granularity: "word" }) : void 0;
const msg = { position: "absolute", left: 0, right: 0, top: "33%", padding: "0 24px", textAlign: "center", fontSize: 14, opacity: 0.6, margin: 0 };
const FONTS = {
  sans: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
  serif: '"Songti SC", "STSong", "Noto Serif CJK SC", "Source Han Serif SC", SimSun, Georgia, serif'
};
const bookCss = ({ colors, fontSize, font, touchSelect }) => `
  ${touchSelect ? "html, body { -webkit-user-select: none !important; user-select: none !important; -webkit-touch-callout: none !important; touch-action: none !important; }" : ""}
  html { color-scheme: normal; background: ${colors.bg} !important; color: ${colors.fg} !important; }
  body { background: transparent !important; color: inherit !important; font-size: ${fontSize}px !important; font-family: ${FONTS[font]} !important; }
  p, li, blockquote, dd { line-height: 1.75; }
  a:link, a:visited { color: ${colors.link} !important; }
  pre { white-space: pre-wrap !important; }
  img, svg, video { max-width: 100%; height: auto; }
`;
const BookView = reactExports.forwardRef(function BookView2({ file, format, start, startCfi, colors, fontSize, font, eink, maxWidth = 720, onProgress, touchSelect, onSelect, marks, onMark, onToc, onChapter }, ref) {
  const box = reactExports.useRef(null);
  const viewRef = reactExports.useRef();
  const [error, setError] = reactExports.useState();
  const [loading, setLoading] = reactExports.useState(true);
  const progress = reactExports.useRef(onProgress);
  progress.current = onProgress;
  const style = reactExports.useRef({ colors, fontSize, font, touchSelect });
  style.current = { colors, fontSize, font, touchSelect };
  const cb = reactExports.useRef({ onSelect, onMark, onToc, onChapter });
  cb.current = { onSelect, onMark, onToc, onChapter };
  const marksRef = reactExports.useRef(marks);
  marksRef.current = marks;
  const markColor = reactExports.useRef(eink ? "#000000" : "#facc15");
  markColor.current = eink ? "#000000" : "#facc15";
  const selLayer = reactExports.useRef(null);
  const pending = reactExports.useRef();
  const syncMarks = reactExports.useRef(() => {
  });
  const widthAttr = reactExports.useRef("720px");
  widthAttr.current = maxWidth === "none" ? "4000px" : `${maxWidth}px`;
  const api = reactExports.useRef({ clearSelection: () => {
  }, expandToParagraph: () => false, turn: () => {
  } });
  const cfiNow = reactExports.useRef();
  reactExports.useImperativeHandle(ref, () => ({ location: () => cfiNow.current, goTo: (t) => {
    var _a;
    void ((_a = viewRef.current) == null ? void 0 : _a.goTo(t).catch(() => {
    }));
  }, clearSelection: () => api.current.clearSelection(), expandToParagraph: () => api.current.expandToParagraph(), turn: (d) => api.current.turn(d) }), []);
  reactExports.useEffect(() => {
    const host = box.current;
    if (!host) return;
    let alive = true;
    const view = document.createElement("foliate-view");
    view.style.cssText = "display:block;width:100%;height:100%";
    host.append(view);
    viewRef.current = view;
    const turn = (dir, side = true) => void (side ? dir < 0 ? view.goLeft() : view.goRight() : dir < 0 ? view.prev() : view.next());
    const onKey = (e) => {
      const t2 = e.target;
      if (t2 instanceof Element && t2.closest("input, textarea, select")) return;
      if (e.key === "ArrowLeft") turn(-1);
      else if (e.key === "ArrowRight") turn(1);
      else if (e.key === "PageUp" || e.key === "ArrowUp" || e.key === "AudioVolumeUp") turn(-1, false);
      else if (e.key === "PageDown" || e.key === "ArrowDown" || e.key === " " || e.key === "AudioVolumeDown") turn(1, false);
      else return;
      e.preventDefault();
    };
    const tapAt = (x, e) => {
      const r = host.getBoundingClientRect();
      const dir = x - r.left < r.width / 3 ? -1 : 1;
      if (e.pointerType === "mouse") turn(dir);
      else setTimeout(() => turn(dir), 150);
    };
    const draw = () => {
      var _a, _b;
      const layer = selLayer.current;
      if (!layer) return;
      const p = pending.current;
      if (!p) {
        layer.replaceChildren();
        return;
      }
      const frame = (_b = (_a = p.doc.defaultView) == null ? void 0 : _a.frameElement) == null ? void 0 : _b.getBoundingClientRect();
      const base = layer.getBoundingClientRect();
      const dx = ((frame == null ? void 0 : frame.left) ?? 0) - base.left, dy = ((frame == null ? void 0 : frame.top) ?? 0) - base.top;
      const rects = Array.from(p.range.getClientRects()).filter((r) => r.width > 0.5 && r.height > 0.5);
      const handles = selectionHandles(rects.map((r) => ({ left: r.left + dx, top: r.top + dy, right: r.right + dx, bottom: r.bottom + dy })), markColor.current === "#000000" ? "#000" : "#2563eb");
      layer.replaceChildren(...handles, ...rects.map((r) => {
        const b = document.createElement("div");
        b.style.cssText = `position:absolute;left:${r.left + dx}px;top:${r.top + dy}px;width:${r.width}px;height:${r.height}px;background:${markColor.current === "#000000" ? "rgba(0,0,0,.3)" : "rgba(37,99,235,.3)"};border-radius:2px`;
        return b;
      }));
    };
    const report = () => {
      var _a, _b, _c, _d, _e, _f, _g;
      const p = pending.current;
      if (!p) {
        (_b = (_a = cb.current).onSelect) == null ? void 0 : _b.call(_a, void 0);
        return;
      }
      const block = (_c = p.range.commonAncestorContainer.nodeType === 1 ? p.range.commonAncestorContainer : p.range.commonAncestorContainer.parentElement) == null ? void 0 : _c.closest(BLOCKS);
      try {
        (_e = (_d = cb.current).onSelect) == null ? void 0 : _e.call(_d, { cfi: view.getCFI(p.index, p.range), text: p.range.toString().trim(), context: ((block == null ? void 0 : block.textContent) ?? "").replace(/\s+/g, " ").trim().slice(0, 1500) });
      } catch {
        (_g = (_f = cb.current).onSelect) == null ? void 0 : _g.call(_f, void 0);
      }
    };
    const clear = () => {
      var _a;
      pending.current = void 0;
      draw();
      if (mouseSel) {
        (_a = mouseSel.getSelection()) == null ? void 0 : _a.removeAllRanges();
        mouseSel = void 0;
      }
    };
    const rectsIn = (doc, range) => () => {
      var _a, _b;
      const f = (_b = (_a = doc.defaultView) == null ? void 0 : _a.frameElement) == null ? void 0 : _b.getBoundingClientRect();
      const dx = (f == null ? void 0 : f.left) ?? 0, dy = (f == null ? void 0 : f.top) ?? 0;
      return Array.from(range.getClientRects()).filter((r) => r.width > 0.5 && r.height > 0.5).map((r) => new DOMRect(r.left + dx, r.top + dy, r.width, r.height));
    };
    let mouseSel;
    let markOpen = false;
    let mouseDrop = false;
    const installMouseSelect = (doc, index) => {
      doc.addEventListener("mouseup", (e) => {
        var _a, _b, _c, _d, _e;
        if (e.button !== 0) return;
        const sel = doc.getSelection();
        const text = (sel == null ? void 0 : sel.toString().trim()) ?? "";
        if (sel && sel.rangeCount && text) {
          const range = sel.getRangeAt(0).cloneRange();
          const block = (_a = range.commonAncestorContainer.nodeType === 1 ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement) == null ? void 0 : _a.closest(BLOCKS);
          try {
            const cfi = view.getCFI(index, range);
            mouseSel = doc;
            (_c = (_b = cb.current).onSelect) == null ? void 0 : _c.call(_b, { cfi, text, context: ((block == null ? void 0 : block.textContent) ?? "").replace(/\s+/g, " ").trim().slice(0, 1500), rects: rectsIn(doc, range) });
          } catch {
          }
        } else if (mouseSel || markOpen) {
          mouseSel = void 0;
          markOpen = false;
          mouseDrop = true;
          (_e = (_d = cb.current).onSelect) == null ? void 0 : _e.call(_d, void 0);
        }
      });
    };
    let swallowClick = false;
    api.current = {
      turn: (dir) => {
        var _a, _b;
        if (pending.current) {
          clear();
          (_b = (_a = cb.current).onSelect) == null ? void 0 : _b.call(_a, void 0);
        }
        turn(dir, false);
      },
      clearSelection: clear,
      expandToParagraph: () => {
        const p = pending.current;
        if (!p) return false;
        const blockOf = (n) => {
          var _a;
          return (_a = n.nodeType === 1 ? n : n.parentElement) == null ? void 0 : _a.closest(BLOCKS);
        };
        const a = blockOf(p.range.startContainer), b = blockOf(p.range.endContainer);
        if (!a || !b) return false;
        const texts = (el) => {
          const w = p.doc.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (n) => n.data.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP });
          const out = [];
          while (w.nextNode()) out.push(w.currentNode);
          return out;
        };
        const first = texts(a)[0], bt = texts(b), last = bt[bt.length - 1];
        if (!first || !last) return false;
        const r = p.doc.createRange();
        r.setStart(first, first.data.length - first.data.trimStart().length);
        r.setEnd(last, last.data.trimEnd().length);
        if (r.toString().trim() === p.range.toString().trim()) return false;
        pending.current = { ...p, range: r };
        draw();
        report();
        return true;
      }
    };
    const installTouchSelect = (doc, index) => {
      const win = doc.defaultView;
      if (!win) return;
      const caret = (x, y) => {
        var _a, _b, _c, _d, _e;
        const el = doc.documentElement;
        el.style.setProperty("-webkit-user-select", "text", "important");
        el.style.setProperty("user-select", "text", "important");
        (_a = doc.body) == null ? void 0 : _a.style.setProperty("-webkit-user-select", "text", "important");
        (_b = doc.body) == null ? void 0 : _b.style.setProperty("user-select", "text", "important");
        try {
          return ((_c = doc.caretRangeFromPoint) == null ? void 0 : _c.call(doc, x, y)) ?? null;
        } finally {
          el.style.removeProperty("-webkit-user-select");
          el.style.removeProperty("user-select");
          (_d = doc.body) == null ? void 0 : _d.style.removeProperty("-webkit-user-select");
          (_e = doc.body) == null ? void 0 : _e.style.removeProperty("user-select");
        }
      };
      const wordAt = (x, y) => {
        const c = caret(x, y);
        const node = c == null ? void 0 : c.startContainer;
        if (!node || node.nodeType !== Node.TEXT_NODE) return;
        const text = node.data;
        let off = c.startOffset;
        if (off > 0) {
          const r2 = doc.createRange();
          r2.setStart(node, off - 1);
          r2.setEnd(node, off);
          const b = r2.getBoundingClientRect();
          if (x >= b.left - 1 && x <= b.right + 1 && y >= b.top - 1 && y <= b.bottom + 1) off -= 1;
        }
        if (off >= text.length) off = text.length - 1;
        if (off < 0) return;
        let s0 = off, e0 = off + 1;
        const part = seg == null ? void 0 : seg.segment(text).containing(off);
        if (part) {
          s0 = part.index;
          e0 = part.index + part.segment.length;
        }
        if (!text.slice(s0, e0).trim()) return;
        const r = doc.createRange();
        r.setStart(node, s0);
        r.setEnd(node, e0);
        return r;
      };
      const nearWord = (x, y) => {
        const onLine = (w, yy) => {
          if (!w) return;
          const r = w.getBoundingClientRect();
          return yy >= r.top - 3 && yy <= r.bottom + 3 ? w : void 0;
        };
        const loose = wordAt(x, y);
        const hit = onLine(loose, y);
        if (hit) return hit;
        for (const d of [0, -8, -16, -26]) for (let xx = x; xx > x - 400 && xx > 0; xx -= 14) {
          const w = onLine(wordAt(xx, y + d), y + d);
          if (w) return w;
        }
        return loose;
      };
      let timer;
      let from;
      let anchor;
      let active = false;
      let resume;
      let last;
      let raf = 0;
      const cancel = () => {
        clearTimeout(timer);
        from = void 0;
        active = false;
      };
      const extend = () => {
        raf = 0;
        if (!active || !last || !anchor) return;
        const w = nearWord(last.x, last.y);
        if (!w) return;
        const r = doc.createRange();
        if (w.compareBoundaryPoints(Range.START_TO_START, anchor) < 0) {
          r.setStart(w.startContainer, w.startOffset);
          r.setEnd(anchor.endContainer, anchor.endOffset);
        } else {
          r.setStart(anchor.startContainer, anchor.startOffset);
          r.setEnd(w.endContainer, w.endOffset);
        }
        pending.current = { range: r, index, doc };
        draw();
        tlog(`书 选区 ${r.toString().length} 字`);
      };
      win.addEventListener("touchstart", (e) => {
        var _a;
        if (e.touches.length !== 1) return cancel();
        const t2 = e.touches[0];
        const p0 = { x: t2.clientX, y: t2.clientY };
        tlog(`书 start ${Math.round(p0.x)},${Math.round(p0.y)}${pending.current ? " (有选区)" : ""}`);
        from = p0;
        swallowClick = false;
        resume = ((_a = pending.current) == null ? void 0 : _a.doc) === doc ? fixedEnd(pending.current.range, p0.x, p0.y) : void 0;
        clearTimeout(timer);
        timer = setTimeout(() => {
          var _a2, _b, _c;
          const w = nearWord(p0.x, p0.y);
          if (!w) return;
          anchor = w;
          active = true;
          pending.current = { range: w, index, doc };
          draw();
          (_b = (_a2 = cb.current).onSelect) == null ? void 0 : _b.call(_a2, void 0);
          (_c = navigator.vibrate) == null ? void 0 : _c.call(navigator, 10);
          tlog(`书 长按选中「${w.toString()}」`);
        }, 400);
      }, { capture: true, passive: true });
      win.addEventListener("touchmove", (e) => {
        var _a, _b;
        const t2 = e.touches[0];
        if (!t2 || e.touches.length !== 1) return cancel();
        tlog(`move ${Math.round(t2.clientX)},${Math.round(t2.clientY)} cancelable=${e.cancelable} active=${active}`);
        if (!active && resume && from && Math.hypot(t2.clientX - from.x, t2.clientY - from.y) > 8) {
          clearTimeout(timer);
          anchor = resume;
          resume = void 0;
          active = true;
          (_b = (_a = cb.current).onSelect) == null ? void 0 : _b.call(_a, void 0);
        }
        if (!active) {
          if (resume) {
            e.preventDefault();
            e.stopPropagation();
            return;
          }
          if (from && Math.hypot(t2.clientX - from.x, t2.clientY - from.y) > 14) cancel();
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        last = { x: t2.clientX, y: t2.clientY };
        if (!raf) raf = requestAnimationFrame(extend);
      }, { capture: true, passive: false });
      const end = (e) => {
        tlog(`书 ${e.type}${active ? "（选择中）" : ""}`);
        if (raf) {
          cancelAnimationFrame(raf);
          extend();
        }
        const was = active;
        const hadSelection = !!resume;
        resume = void 0;
        cancel();
        if (hadSelection && !was) {
          e.stopPropagation();
          return;
        }
        if (!was) return;
        e.stopPropagation();
        swallowClick = true;
        report();
      };
      win.addEventListener("touchend", end, true);
      win.addEventListener("touchcancel", end, true);
      doc.addEventListener("contextmenu", (e) => {
        tlog("书 contextmenu（已拦下）");
        e.preventDefault();
      });
    };
    let markShownAt = 0;
    const onLoad = (e) => {
      const { doc, index } = e.detail;
      doc.addEventListener("keydown", onKey);
      if (style.current.touchSelect) installTouchSelect(doc, index);
      else installMouseSelect(doc, index);
      doc.addEventListener("click", (ev) => {
        var _a, _b, _c, _d, _e, _f, _g;
        if (mouseDrop) {
          mouseDrop = false;
          return;
        }
        if (ev.defaultPrevented || ((_b = (_a = ev.target) == null ? void 0 : _a.closest) == null ? void 0 : _b.call(_a, "a")) || ((_c = doc.getSelection()) == null ? void 0 : _c.toString())) return;
        if (swallowClick) {
          swallowClick = false;
          return;
        }
        if (pending.current) {
          clear();
          (_e = (_d = cb.current).onSelect) == null ? void 0 : _e.call(_d, void 0);
          return;
        }
        const frame = (_g = (_f = doc.defaultView) == null ? void 0 : _f.frameElement) == null ? void 0 : _g.getBoundingClientRect();
        const x = ((frame == null ? void 0 : frame.left) ?? 0) + ev.clientX;
        setTimeout(() => {
          if (Date.now() - markShownAt > 300) tapAt(x, ev);
        }, 0);
      });
    };
    const drawn = /* @__PURE__ */ new Set();
    const addMarks = () => {
      for (const m of marksRef.current ?? []) {
        drawn.add(m.cfi);
        void view.addAnnotation({ value: m.cfi }).catch(() => {
        });
      }
    };
    const onCreateOverlay = () => addMarks();
    const onDrawAnnotation = (e) => {
      var _a;
      const { draw: paint, annotation } = e.detail;
      const m = (_a = marksRef.current) == null ? void 0 : _a.find((x) => x.cfi === annotation.value);
      if (m == null ? void 0 : m.note) paint(Overlayer.underline, { color: markColor.current, width: 2 });
      else paint(Overlayer.highlight, { color: markColor.current });
    };
    const onShowAnnotation = (e) => {
      var _a, _b, _c, _d;
      markShownAt = Date.now();
      if (pending.current) {
        clear();
        (_b = (_a = cb.current).onSelect) == null ? void 0 : _b.call(_a, void 0);
      }
      if (!style.current.touchSelect) {
        markOpen = true;
        mouseDrop = false;
      }
      const { value, range } = e.detail;
      const doc = range == null ? void 0 : range.startContainer.ownerDocument;
      (_d = (_c = cb.current).onMark) == null ? void 0 : _d.call(_c, value, range && doc ? rectsIn(doc, range) : void 0);
    };
    syncMarks.current = () => {
      const want = new Set((marksRef.current ?? []).map((m) => m.cfi));
      for (const v of drawn) if (!want.has(v)) {
        drawn.delete(v);
        void view.deleteAnnotation({ value: v }).catch(() => {
        });
      }
      addMarks();
    };
    let t;
    const onRelocate = (e) => {
      var _a, _b, _c, _d;
      if (pending.current || mouseSel || markOpen) {
        markOpen = false;
        clear();
        (_b = (_a = cb.current).onSelect) == null ? void 0 : _b.call(_a, void 0);
      }
      const { fraction: f, cfi, tocItem } = e.detail;
      if (cfi) cfiNow.current = cfi;
      (_d = (_c = cb.current).onChapter) == null ? void 0 : _d.call(_c, tocItem == null ? void 0 : tocItem.href);
      if (typeof f !== "number") return;
      clearTimeout(t);
      t = setTimeout(() => {
        var _a2;
        return (_a2 = progress.current) == null ? void 0 : _a2.call(progress, Math.min(1, Math.max(0, f)));
      }, 400);
    };
    const onHostClick = (e) => {
      var _a, _b, _c;
      if ((_a = getSelection()) == null ? void 0 : _a.toString()) return;
      if (swallowClick) {
        swallowClick = false;
        return;
      }
      if (pending.current) {
        clear();
        (_c = (_b = cb.current).onSelect) == null ? void 0 : _c.call(_b, void 0);
        return;
      }
      tapAt(e.clientX, e);
    };
    host.addEventListener("click", onHostClick);
    document.addEventListener("keydown", onKey);
    view.addEventListener("load", onLoad);
    view.addEventListener("relocate", onRelocate);
    view.addEventListener("create-overlay", onCreateOverlay);
    view.addEventListener("draw-annotation", onDrawAnnotation);
    view.addEventListener("show-annotation", onShowAnnotation);
    void (async () => {
      var _a, _b, _c, _d;
      try {
        await view.open(new File([file], `book.${format}`, { type: BOOK_MIME[format] ?? "" }));
        if (!alive) return;
        (_c = (_b = cb.current).onToc) == null ? void 0 : _c.call(_b, ((_a = view.book) == null ? void 0 : _a.toc) ?? []);
        const r = view.renderer;
        r.setAttribute("flow", "paginated");
        r.setAttribute("margin", "40px");
        r.setAttribute("gap", "3%");
        r.setAttribute("max-column-count", "1");
        r.setAttribute("max-inline-size", widthAttr.current);
        if (!eink) r.setAttribute("animated", "");
        (_d = r.setStyles) == null ? void 0 : _d.call(r, bookCss(style.current));
        let placed = false;
        if (startCfi) placed = await view.goTo(startCfi).then(() => true, () => false);
        if (!placed) {
          if (start && start > 1e-3) await view.goToFraction(start);
          else await r.next();
        }
        if (alive) setLoading(false);
      } catch (e) {
        if (alive) {
          setError(e instanceof Error ? e.message : String(e));
          setLoading(false);
        }
      }
    })();
    return () => {
      alive = false;
      clearTimeout(t);
      document.removeEventListener("keydown", onKey);
      host.removeEventListener("click", onHostClick);
      try {
        view.close();
      } catch {
      }
      view.remove();
      viewRef.current = void 0;
      syncMarks.current = () => {
      };
      pending.current = void 0;
    };
  }, [file, format]);
  reactExports.useEffect(() => {
    var _a, _b, _c;
    (_c = (_b = (_a = viewRef.current) == null ? void 0 : _a.renderer) == null ? void 0 : _b.setStyles) == null ? void 0 : _c.call(_b, bookCss({ colors, fontSize, font, touchSelect }));
  }, [colors.bg, colors.fg, colors.link, fontSize, font, touchSelect]);
  const marksKey = (marks ?? []).map((m) => m.cfi + (m.note ? "*" : "")).join("|");
  reactExports.useEffect(() => {
    syncMarks.current();
  }, [marksKey, eink]);
  reactExports.useEffect(() => {
    var _a;
    const r = (_a = viewRef.current) == null ? void 0 : _a.renderer;
    if (r) r.toggleAttribute("animated", !eink);
  }, [eink]);
  reactExports.useEffect(() => {
    var _a, _b;
    (_b = (_a = viewRef.current) == null ? void 0 : _a.renderer) == null ? void 0 : _b.setAttribute("max-inline-size", widthAttr.current);
  }, [maxWidth]);
  return (
    // Inline styles: this component is also used by the phone app, whose Tailwind build doesn't scan shared/.
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { position: "relative", width: "100%", height: "100%", background: colors.bg, color: colors.fg }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { ref: box, style: { width: "100%", height: "100%" } }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { ref: selLayer, style: { position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" } }),
      loading && /* @__PURE__ */ jsxRuntimeExports.jsx("p", { style: msg, children: "正在打开电子书…" }),
      error && /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { style: { ...msg, color: "#dc2626", opacity: 1 }, children: [
        "打不开这本书：",
        error
      ] })
    ] })
  );
});
function BookPage() {
  var _a;
  const hash = new URLSearchParams(location.hash.slice(1));
  const id = hash.get("saved") ?? "";
  const embed = hash.get("embed") === "1";
  const [rec, setRec] = reactExports.useState();
  const [file, setFile] = reactExports.useState();
  const [start, setStart] = reactExports.useState();
  const [error, setError] = reactExports.useState();
  const [prefs, setPrefsState] = reactExports.useState(DEFAULT_PREFS);
  const [pct, setPct] = reactExports.useState();
  const view = reactExports.useRef(null);
  const [toc, setToc] = reactExports.useState();
  const [chapter, setChapter] = reactExports.useState();
  const [showToc, setShowTocState] = reactExports.useState(() => (localStorage.getItem("mr-book-toc") ?? (innerWidth >= 900 ? "1" : "0")) === "1");
  const setShowToc = (on) => {
    setShowTocState(on);
    localStorage.setItem("mr-book-toc", on ? "1" : "0");
  };
  const TOC_W = { min: 160, max: 520, def: 240 };
  const [tocW, setTocW] = reactExports.useState(() => Math.min(TOC_W.max, Math.max(TOC_W.min, Number(localStorage.getItem("mr-book-toc-w")) || TOC_W.def)));
  const tocBox = reactExports.useRef(null);
  reactExports.useEffect(() => {
    var _a2, _b;
    (_b = (_a2 = tocBox.current) == null ? void 0 : _a2.querySelector('[aria-current="true"]')) == null ? void 0 : _b.scrollIntoView({ block: "nearest" });
  }, [chapter, showToc, toc]);
  const hlUrl = "book:" + id;
  const hlKey = LOCAL_HL_PREFIX + hlUrl;
  const [saved, setSaved] = reactExports.useState({});
  const savedRef = reactExports.useRef(saved);
  savedRef.current = saved;
  reactExports.useEffect(() => {
    void chrome.storage.local.get(hlKey).then((r) => setSaved(r[hlKey] ?? {}));
    const onChange = (c2) => {
      if (c2[hlKey]) setSaved(c2[hlKey].newValue ?? {});
    };
    chrome.storage.local.onChanged.addListener(onChange);
    return () => chrome.storage.local.onChanged.removeListener(onChange);
  }, [hlKey]);
  const marks = reactExports.useMemo(() => Object.entries(saved).map(([k, m]) => {
    var _a2;
    return { cfi: m.cfi ?? k, note: !!(m.note || ((_a2 = m.explain) == null ? void 0 : _a2.length)) };
  }), [saved]);
  const actionFor = reactExports.useCallback((cfi, text) => {
    const edit = (f) => editHighlights(hlUrl, f);
    const fresh = () => ({ start: { path: [-1], offset: 0 }, end: { path: [-1], offset: 0 }, text, cfi });
    const m = savedRef.current[cfi];
    return {
      label: m ? "取消高亮" : "高亮",
      apply: async () => {
        var _a2;
        await edit((s) => {
          if (s[cfi]) delete s[cfi];
          else s[cfi] = fresh();
        });
        (_a2 = view.current) == null ? void 0 : _a2.clearSelection();
      },
      note: m == null ? void 0 : m.note,
      setNote: (note) => edit((s) => {
        const t = s[cfi] ?? (s[cfi] = fresh());
        if (note) t.note = note.slice(0, NOTE_MAX);
        else delete t.note;
      }),
      explains: m == null ? void 0 : m.explain,
      addExplain: (entry) => edit((s) => {
        const t = s[cfi] ?? (s[cfi] = fresh());
        t.explain = pushExplain(t.explain, entry);
      }),
      removeExplain: (match) => edit((s) => {
        const t = s[cfi];
        if (!t) return;
        const left = dropExplain(t.explain, match);
        if (left) t.explain = left;
        else delete t.explain;
      })
    };
  }, [hlUrl]);
  const show = reactExports.useRef(() => {
  });
  const sourceRef = reactExports.useRef({ url: "", title: "" });
  sourceRef.current = { url: (rec == null ? void 0 : rec.url) ?? "", title: (rec == null ? void 0 : rec.title) ?? "" };
  reactExports.useEffect(() => {
    const host = document.createElement("div");
    host.id = "instaexplain-host";
    document.documentElement.appendChild(host);
    const shadow = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = SHADOW_CSS;
    const container = document.createElement("div");
    shadow.append(style, container);
    const root = clientExports.createRoot(container);
    const subscribe = (f) => {
      show.current = f;
      return () => {
        show.current = () => {
        };
      };
    };
    root.render(reactExports.createElement(Root, {
      host,
      isPdf: false,
      checkContext: () => true,
      getHighlightAction: () => void 0,
      // only the book's own selections get marks
      acceptRange: () => false,
      // header text: no toolbar
      getSource: () => sourceRef.current,
      subscribe
    }));
    return () => {
      queueMicrotask(() => root.unmount());
      host.remove();
    };
  }, []);
  const onSelect = (s) => {
    if (!(s == null ? void 0 : s.rects)) {
      show.current(null);
      return;
    }
    show.current({ text: s.text, context: s.context, rects: s.rects, highlightAction: actionFor(s.cfi, s.text) });
  };
  const onMark = (cfi, rects) => {
    const m = savedRef.current[cfi];
    if (!m || !rects) return;
    show.current({ text: m.text, context: "", rects, highlightAction: actionFor(cfi, m.text), opened: true });
  };
  reactExports.useEffect(() => {
    void loadPrefs().then(setPrefsState);
    return onPrefsChanged(setPrefsState);
  }, []);
  const setPrefs = (p) => {
    setPrefsState(p);
    void savePrefs(p);
  };
  reactExports.useEffect(() => {
    const look = async () => setRec((await listPages()).find((p) => p.id === id));
    void look();
    const onChange = (c2) => {
      if (c2.savedPages) void look();
    };
    chrome.storage.local.onChanged.addListener(onChange);
    return () => chrome.storage.local.onChanged.removeListener(onChange);
  }, [id]);
  reactExports.useEffect(() => {
    if (!id) {
      setError("没有指定电子书。");
      return;
    }
    void (async () => {
      const pos = (await chrome.storage.local.get(posKey(id)))[posKey(id)];
      setStart(Number(pos == null ? void 0 : pos.ratio) || 0);
      let art = await getArticle(id).catch(() => void 0);
      if (!(art == null ? void 0 : art.book)) {
        const res = await chrome.runtime.sendMessage({ type: "PAGE_DOWNLOAD", id }).catch(() => void 0);
        if (!(res == null ? void 0 : res.ok)) {
          setError((res == null ? void 0 : res.error) ?? "这本书不在这台电脑上，也没能从 Google Drive 下载。");
          return;
        }
        art = await getArticle(id).catch(() => void 0);
      }
      if (art == null ? void 0 : art.book) setFile(art.book);
      else setError("找不到这本书的文件。");
    })();
  }, [id]);
  reactExports.useEffect(() => {
    if (rec == null ? void 0 : rec.title) document.title = `${rec.title} - MarkRead`;
  }, [rec == null ? void 0 : rec.title]);
  const onProgress = (f) => {
    setPct(Math.round(f * 100));
    void chrome.storage.local.set({ [posKey(id)]: { ratio: f, at: Date.now() } });
  };
  const archive = () => void setArchived([id], !(rec == null ? void 0 : rec.archived));
  const [pad, setPadState] = reactExports.useState(loadPad);
  const setPad = (p) => {
    setPadState(p);
    localStorage.setItem(PAD_KEY, JSON.stringify(p));
  };
  reactExports.useEffect(() => {
    const f = (e) => {
      if (e.key === PAD_KEY) setPadState(loadPad());
    };
    addEventListener("storage", f);
    return () => removeEventListener("storage", f);
  }, []);
  const [padOpen, setPadOpen] = reactExports.useState(false);
  const padPanel = reactExports.useRef(null);
  reactExports.useEffect(() => {
    if (!padOpen) return;
    const close = (e) => {
      var _a2;
      if (!((_a2 = padPanel.current) == null ? void 0 : _a2.contains(e.target))) setPadOpen(false);
    };
    const esc = (e) => {
      if (e.key === "Escape") setPadOpen(false);
    };
    const away = () => setPadOpen(false);
    setTimeout(() => addEventListener("pointerdown", close), 0);
    addEventListener("keydown", esc);
    addEventListener("blur", away);
    return () => {
      removeEventListener("pointerdown", close);
      removeEventListener("keydown", esc);
      removeEventListener("blur", away);
    };
  }, [padOpen]);
  const c = BOOK_COLORS[prefs.theme];
  const btn = "rounded px-2 py-0.5 hover:opacity-80 disabled:opacity-30";
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex h-full flex-col", style: { background: c.bg, color: c.fg }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("header", { className: "relative flex shrink-0 items-center gap-2 border-b px-3 py-1.5 text-[13px]", style: { borderColor: c.line }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "rounded px-1 text-[11px] font-medium", style: { border: `1px solid ${c.line}` }, children: ((rec == null ? void 0 : rec.format) ?? "BOOK").toUpperCase() }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "min-w-0 flex-1 truncate font-medium", children: (rec == null ? void 0 : rec.title) ?? "" }),
      pct != null && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: c.muted }, className: "tabular-nums", children: [
        pct,
        "%"
      ] }),
      !embed && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: btn, disabled: prefs.size <= SIZE.min, onClick: () => setPrefs({ ...prefs, size: prefs.size - 1 }), title: "字号减小", children: "A−" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: btn, disabled: prefs.size >= SIZE.max, onClick: () => setPrefs({ ...prefs, size: prefs.size + 1 }), title: "字号增大", children: "A+" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: btn, onClick: () => setPrefs({ ...prefs, font: prefs.font === "sans" ? "serif" : "sans" }), title: "切换黑体 / 宋体", children: prefs.font === "sans" ? "黑体" : "宋体" }),
        Object.keys(THEMES).map((t) => /* @__PURE__ */ jsxRuntimeExports.jsx(
          "button",
          {
            onClick: () => setPrefs({ ...prefs, theme: t }),
            title: THEMES[t].label,
            "aria-pressed": prefs.theme === t,
            className: "h-4 w-4 rounded-full",
            style: { background: THEMES[t].swatch, border: `1px solid ${prefs.theme === t ? c.link : c.line}`, outline: prefs.theme === t ? `1px solid ${c.link}` : void 0 }
          },
          t
        ))
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: btn, onClick: () => setPadOpen(!padOpen), "aria-pressed": padOpen, title: "调整正文上下的空白", children: "↕ 上下" }),
      padOpen && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { ref: padPanel, className: "absolute right-3 top-full z-20 mt-1 w-64 space-y-2 rounded-lg border p-3 shadow-lg", style: { background: c.bg, borderColor: c.line }, children: [
        ["top", "bottom"].map((k) => /* @__PURE__ */ jsxRuntimeExports.jsxs("label", { className: "flex items-center gap-2", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "w-8 shrink-0", children: k === "top" ? "上方" : "下方" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "input",
            {
              type: "range",
              min: 0,
              max: PAD_MAX,
              step: 10,
              value: pad[k],
              className: "min-w-0 flex-1",
              onChange: (e) => setPad({ ...pad, [k]: Number(e.target.value) })
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "w-12 shrink-0 text-right tabular-nums", style: { color: c.muted }, children: [
            pad[k],
            "px"
          ] })
        ] }, k)),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "flex justify-end", children: /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: btn, style: { color: c.muted }, disabled: pad.top === PAD_DEF.top && pad.bottom === PAD_DEF.bottom, onClick: () => setPad(PAD_DEF), children: "恢复默认" }) })
      ] }),
      rec && /* @__PURE__ */ jsxRuntimeExports.jsx(Stars, { value: rec.rating, size: 14, onChange: (v) => void setRating(id, v) }),
      rec && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: btn, onClick: archive, children: rec.archived ? "取消归档" : "🗄 归档" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: btn, onClick: () => setShowToc(!showToc), "aria-pressed": showToc, title: showToc ? "收起目录" : "显示目录", children: "☰ 目录" })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex min-h-0 flex-1", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "min-h-0 min-w-0 flex-1", style: { paddingTop: pad.top, paddingBottom: pad.bottom }, children: error ? /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "py-16 text-center text-sm text-red-600", children: error }) : file && start != null ? /* @__PURE__ */ jsxRuntimeExports.jsx(
        BookView,
        {
          file,
          format: (rec == null ? void 0 : rec.format) ?? "epub",
          start,
          colors: c,
          fontSize: prefs.size,
          font: prefs.font,
          maxWidth: ((_a = WIDTHS[prefs.width]) == null ? void 0 : _a.max) ?? 800,
          onProgress,
          ref: view,
          onSelect,
          marks,
          onMark,
          onToc: setToc,
          onChapter: setChapter
        }
      ) : /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "py-16 text-center text-sm", style: { color: c.muted }, children: "正在打开…" }) }),
      showToc && file && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "relative shrink-0 border-l", style: { width: tocW, borderColor: c.line }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("nav", { ref: tocBox, className: "h-full overflow-y-auto py-2 text-[13px] leading-snug", "aria-label": "目录", children: toc == null ? null : toc.length ? /* @__PURE__ */ jsxRuntimeExports.jsx(TocList, { items: toc, depth: 0, current: chapter, colors: c, onPick: (href) => {
          var _a2;
          return (_a2 = view.current) == null ? void 0 : _a2.goTo(href);
        } }) : /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "px-4 py-2", style: { color: c.muted }, children: "这本书没有目录。" }) }),
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          ResizeHandle,
          {
            edge: "left",
            width: tocW,
            min: TOC_W.min,
            max: TOC_W.max,
            defaultWidth: TOC_W.def,
            onChange: setTocW,
            onCommit: (w) => localStorage.setItem("mr-book-toc-w", String(w))
          }
        )
      ] })
    ] })
  ] });
}
const PAD_KEY = "mr-book-pad";
const PAD_MAX = 300;
const PAD_DEF = { top: 0, bottom: 100 };
function loadPad() {
  try {
    const v = JSON.parse(localStorage.getItem(PAD_KEY) ?? "null");
    const n = (x, d) => typeof x === "number" && x >= 0 ? Math.min(PAD_MAX, x) : d;
    return { top: n(v == null ? void 0 : v.top, PAD_DEF.top), bottom: n(v == null ? void 0 : v.bottom, PAD_DEF.bottom) };
  } catch {
    return PAD_DEF;
  }
}
function TocList({ items, depth, current, colors, onPick }) {
  const holds = (it) => {
    var _a;
    return it.href === current || !!((_a = it.subitems) == null ? void 0 : _a.some(holds));
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsx("ul", { children: items.map((it, i) => {
    var _a, _b, _c;
    const here = !!current && it.href === current;
    const inside = !here && holds(it);
    return /* @__PURE__ */ jsxRuntimeExports.jsxs("li", { children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          disabled: !it.href,
          onClick: () => it.href && onPick(it.href),
          "aria-current": here,
          className: "block w-full truncate py-1 pr-3 text-left hover:opacity-80",
          title: (_a = it.label) == null ? void 0 : _a.trim(),
          style: {
            paddingLeft: 16 + depth * 14,
            color: here ? colors.link : depth ? colors.muted : colors.fg,
            fontWeight: here || inside ? 600 : void 0,
            background: here ? `color-mix(in srgb, ${colors.link} 12%, transparent)` : void 0,
            borderLeft: `3px solid ${here ? colors.link : "transparent"}`
          },
          children: ((_b = it.label) == null ? void 0 : _b.trim()) || "（无标题）"
        }
      ),
      !!((_c = it.subitems) == null ? void 0 : _c.length) && /* @__PURE__ */ jsxRuntimeExports.jsx(TocList, { items: it.subitems, depth: depth + 1, current, colors, onPick })
    ] }, i);
  }) });
}
clientExports.createRoot(document.getElementById("root")).render(
  /* @__PURE__ */ jsxRuntimeExports.jsx(reactExports.StrictMode, { children: /* @__PURE__ */ jsxRuntimeExports.jsx(BookPage, {}) })
);
