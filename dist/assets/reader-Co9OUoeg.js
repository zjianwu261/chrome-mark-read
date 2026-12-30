import "./modulepreload-polyfill-DaKOjhqt.js";
import { g as getArticle, b as putArticle, r as reactExports, j as jsxRuntimeExports, L as LOCAL_HL_PREFIX, e as editHighlights, d as dropExplain, p as pushExplain, s as streamAiChat, N as NOTE_MAX, c as clientExports } from "./idb-ufl7348O.js";
import { s as squash, T as TextIndex, r as rangeAtPoint, m as mountToolbar, R as ReadingControls } from "./ReadingControls-fj1d-2ZB.js";
import { t as tagsOf, u as useDismiss, o as onPlainKey, R as REFETCH_EDITED } from "./useDismiss-DQ8N-FhR.js";
import { o as openSavedPages } from "./openSaved-3uJ6kg7k.js";
import { M as MARKDOWN_CSS, a as Markdown } from "./Markdown-BhKcp7lp.js";
import { p as posKey, a as READ_DONE } from "./shelves-DWDCygS9.js";
import { l as listPages, f as findSamePage, e as editPages } from "./pages-Bb27ehRx.js";
import { u as useSavedPage, P as PageActions, N as NewNoteButton } from "./PageActions-DjYF67A9.js";
import { N as NOTE_SITE_NAME, c as createNote, i as isNoteEntry } from "./notes-DPJVsHj4.js";
import { D as DEFAULT_PREFS, l as loadPrefs, o as onPrefsChanged, W as WIDTHS, R as ResizeHandle, N as NOTES_WIDTH, s as savePrefs } from "./ResizeHandle-OKOPF5f7.js";
import { t as tagNew } from "./tagQueue-lCHsH8Ym.js";
import { D as DEFAULT_ACTIONS, P as PLACEHOLDER_TEXT, b as PLACEHOLDER_CONTEXT, c as renderPrompt, g as getSettings } from "./history-7GHG0gtK.js";
import "./InlineExplanation-Cb4KkrMJ.js";
const X_HOST = /^(?:www\.|mobile\.|m\.)?(?:x|twitter)\.com$/i;
function isXUrl(raw) {
  try {
    return X_HOST.test(new URL(raw).hostname);
  } catch {
    return false;
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const textLength = (html) => html.replace(/<[^>]*>/g, "").replace(/\s+/g, "").length;
const hasImage = (html) => /<img\b/i.test(html);
const MIN_TEXT = 300;
const needsVisibleWindow = (url) => isXUrl(url) || /^https?:\/\/t\.co\//i.test(url);
const remoteKey = (url) => `url:${url}`;
function waitComplete(tabId, timeout) {
  return new Promise((resolve) => {
    const done = () => {
      chrome.tabs.onUpdated.removeListener(listener);
      clearTimeout(timer);
      resolve();
    };
    const listener = (id, change) => {
      if (id === tabId && change.status === "complete") done();
    };
    const timer = setTimeout(done, timeout);
    chrome.tabs.onUpdated.addListener(listener);
    void chrome.tabs.get(tabId).then((t) => {
      if (t.status === "complete") done();
    }, done);
  });
}
async function openHelper(url, visible) {
  if (visible && typeof chrome.windows?.create === "function") {
    const win = await chrome.windows.create({ url, type: "popup", focused: false, width: 1e3, height: 800 });
    const tabId = win?.tabs?.[0]?.id;
    const winId = win?.id;
    if (tabId != null) {
      return {
        tabId,
        close: async () => {
          if (winId != null) await chrome.windows.remove(winId).catch(() => {
          });
          else await chrome.tabs.remove(tabId).catch(() => {
          });
        }
      };
    }
    if (winId != null) await chrome.windows.remove(winId).catch(() => {
    });
  }
  const tab = await chrome.tabs.create({ url, active: false });
  if (tab.id == null) throw new Error("无法打开原网页。");
  return { tabId: tab.id, close: async () => {
    await chrome.tabs.remove(tab.id).catch(() => {
    });
  } };
}
async function extractFromHelper(url, visible) {
  const helper = await openHelper(url, visible);
  try {
    await waitComplete(helper.tabId, 3e4);
    await sleep(1500);
    const finalUrl = (await chrome.tabs.get(helper.tabId).catch(() => void 0))?.url || url;
    const isX = isXUrl(finalUrl) || isXUrl(url);
    const maxWait = isX ? 18e3 : 8e3;
    const started = Date.now();
    let best;
    let lastError = "";
    let prevSize = -1;
    let settled = 0;
    let injected = false;
    for (; ; ) {
      try {
        const res = await chrome.tabs.sendMessage(helper.tabId, { type: "EXTRACT_ARTICLE", expand: true }, { frameId: 0 });
        if (res?.ok && res.content) {
          const len = textLength(res.content);
          const size = res.content.length;
          if (!best || len > textLength(best.content ?? "") || len === textLength(best.content ?? "") && size > (best.content?.length ?? 0)) best = res;
          if (!isX && len >= MIN_TEXT) break;
          if (size > 0 && size === prevSize) {
            if (++settled >= 1) break;
          } else {
            prevSize = size;
            settled = 0;
          }
        } else lastError = res?.error ?? "";
      } catch (e) {
        lastError = e instanceof Error ? e.message : String(e);
        if (!injected && /Receiving end|Could not establish/i.test(lastError) && typeof chrome.scripting?.executeScript === "function") {
          injected = true;
          await chrome.scripting.executeScript({ target: { tabId: helper.tabId }, files: ["content.js"] }).catch(() => {
          });
          await sleep(500);
          continue;
        }
      }
      if (Date.now() - started > maxWait) break;
      await sleep(1500);
    }
    return { best, lastError, finalUrl };
  } finally {
    await helper.close();
  }
}
async function fetchRemoteArticle(url, titleHint, opts = {}) {
  const cached = opts.fresh ? void 0 : await getArticle(remoteKey(url)).catch(() => void 0);
  if (cached) return cached;
  const startVisible = needsVisibleWindow(url);
  let { best, lastError, finalUrl } = await extractFromHelper(url, startVisible);
  const isOk = (b, u = finalUrl) => !!b?.content && (textLength(b.content) >= 20 || hasImage(b.content) || isXUrl(u) && textLength(b.content) > 0);
  if (!isOk(best) && !startVisible && typeof chrome.windows?.create === "function") {
    ({ best, lastError, finalUrl } = await extractFromHelper(url, true));
  }
  if (!isOk(best) || !best?.content) {
    const unreachable = !lastError || /Receiving end|Could not establish|Cannot access|connection/i.test(lastError);
    throw new Error(unreachable ? "无法读取原网页（页面没有加载成功，或浏览器不允许扩展访问它）。" : lastError);
  }
  const article = {
    id: remoteKey(url),
    title: best.title || titleHint || url,
    url,
    siteName: best.siteName || new URL(finalUrl || url).hostname,
    byline: best.byline || "",
    content: best.content,
    savedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  await putArticle(article).catch(() => {
  });
  return article;
}
const DROP = "script,style,link,meta,iframe,frame,object,embed,form,input,button,textarea,select,noscript,template,svg";
function sanitize(html) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll(DROP).forEach((el) => el.remove());
  for (const el of doc.body.querySelectorAll("*")) {
    for (const attr of [...el.attributes]) {
      const name = attr.name.toLowerCase();
      const value = attr.value.trim().toLowerCase();
      if (name === "id" && /^mrb-\S*$/.test(attr.value)) continue;
      if (name.startsWith("on") || name === "style" || name === "class" || name === "id" || (name === "href" || name === "src" || name === "xlink:href") && /^(javascript|vbscript|data:text)/.test(value)) {
        el.removeAttribute(attr.name);
      }
    }
    if (el.tagName === "IMG") fixLazyImage(el);
    if (el.tagName === "A" && /^#mrb-/i.test(el.getAttribute("href") ?? "")) continue;
    if (el.tagName === "A") {
      el.setAttribute("target", "_blank");
      el.setAttribute("rel", "noreferrer noopener");
    }
  }
  return doc.body.innerHTML;
}
const LAZY_ATTRS = ["data-src", "data-original", "data-lazy-src", "data-actualsrc", "data-url"];
function fixLazyImage(img) {
  const src = img.getAttribute("src") ?? "";
  const real = LAZY_ATTRS.map((a) => img.getAttribute(a)?.trim()).find((v) => v && /^(https?:)?\/\//i.test(v));
  if (real && (!src || src.startsWith("data:") || /placeholder|blank|loading|spacer/i.test(src))) img.setAttribute("src", real);
  img.setAttribute("referrerpolicy", "no-referrer");
  img.setAttribute("loading", "lazy");
}
function bookAnchor(href) {
  const id = href.slice(1);
  let plain2 = id;
  try {
    plain2 = decodeURIComponent(id);
  } catch {
  }
  return document.getElementById(id) ?? document.getElementById(plain2);
}
function jumpToBookAnchor(e, offset = 0) {
  const a = e.target?.closest?.('a[href^="#mrb-"]');
  if (!a) return false;
  e.preventDefault();
  const el = bookAnchor(a.getAttribute("href"));
  if (el) scrollTo(0, Math.max(0, el.getBoundingClientRect().top + scrollY - offset - 8));
  return true;
}
function ReadingProgress({ content, minScreens = 3, offsetTop = 0 }) {
  const [pct, setPct] = reactExports.useState(0);
  const [long, setLong] = reactExports.useState(false);
  const [ticks, setTicks] = reactExports.useState([]);
  const [hover, setHover] = reactExports.useState(null);
  const track = reactExports.useRef(null);
  const dragging = reactExports.useRef(false);
  reactExports.useEffect(() => {
    let raf = 0;
    const measure2 = () => {
      raf = 0;
      const root = document.documentElement;
      const max = root.scrollHeight - innerHeight;
      setLong(root.scrollHeight > innerHeight * minScreens);
      setPct(max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0);
    };
    const chapters = () => {
      const el = content.current;
      const max = document.documentElement.scrollHeight - innerHeight;
      if (!el || max <= 0) return setTicks([]);
      const hs = [...el.querySelectorAll("h1, h2, h3")].filter((h) => !h.closest("#mrb-toc"));
      setTicks(hs.slice(0, 400).map((h) => ({
        at: Math.min(1, Math.max(0, (h.getBoundingClientRect().top + scrollY - offsetTop - 8) / max)),
        text: (h.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 60),
        level: Number(h.tagName[1])
      })).filter((t) => t.text));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure2);
    };
    const onSize = () => {
      onScroll();
      chapters();
    };
    measure2();
    chapters();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onSize);
    const ro = new ResizeObserver(onSize);
    if (content.current) ro.observe(content.current);
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onSize);
      ro.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [content, minScreens, offsetTop]);
  const ratioAt = (clientX) => {
    const r = track.current.getBoundingClientRect();
    return Math.min(1, Math.max(0, (clientX - r.left) / r.width));
  };
  const jump = (at) => scrollTo(0, at * (document.documentElement.scrollHeight - innerHeight));
  const chapterAt = (at) => {
    let t;
    for (const k of ticks) {
      if (k.at <= at + 5e-4) t = k;
      else break;
    }
    return t;
  };
  if (!long) return null;
  const shown = hover ?? (dragging.current ? { at: pct } : null);
  const label = shown ? chapterAt(shown.at)?.text : void 0;
  return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "mr-progress", style: { position: "sticky", bottom: 0, zIndex: 15, padding: "6px 0 8px", background: "var(--bg)", borderTop: "1px solid var(--line)", marginTop: 24 }, children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 10, fontSize: 12 }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs(
      "div",
      {
        ref: track,
        role: "slider",
        "aria-label": "阅读位置",
        "aria-valuemin": 0,
        "aria-valuemax": 100,
        "aria-valuenow": Math.round(pct * 100),
        tabIndex: 0,
        style: { position: "relative", flex: 1, height: 18, cursor: "pointer", touchAction: "none" },
        onPointerDown: (e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          dragging.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          const at = ratioAt(e.clientX);
          setHover({ x: e.clientX, at });
          jump(at);
        },
        onPointerMove: (e) => {
          const at = ratioAt(e.clientX);
          setHover({ x: e.clientX, at });
          if (dragging.current) jump(at);
        },
        onPointerUp: () => {
          dragging.current = false;
        },
        onPointerCancel: () => {
          dragging.current = false;
        },
        onPointerLeave: () => {
          if (!dragging.current) setHover(null);
        },
        onKeyDown: (e) => {
          const step = e.key === "ArrowRight" ? 0.01 : e.key === "ArrowLeft" ? -0.01 : e.key === "Home" ? -1 : e.key === "End" ? 1 : 0;
          if (!step) return;
          e.preventDefault();
          jump(Math.min(1, Math.max(0, pct + step)));
        },
        children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "absolute", left: 0, right: 0, top: 7, height: 4, borderRadius: 2, background: "var(--line)" } }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "absolute", left: 0, top: 7, height: 4, borderRadius: 2, width: `${pct * 100}%`, background: "var(--link)", opacity: 0.55 } }),
          ticks.map((t, i) => /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "absolute", left: `${t.at * 100}%`, top: t.level <= 2 ? 3 : 5, width: 1.5, height: t.level <= 2 ? 12 : 8, background: "var(--muted, #888)", opacity: 0.7 } }, i)),
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "absolute", left: `calc(${pct * 100}% - 6px)`, top: 3, width: 12, height: 12, borderRadius: 6, background: "var(--link)", boxShadow: "0 0 0 2px var(--bg)" } }),
          hover && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
            position: "absolute",
            bottom: 22,
            left: `${hover.at * 100}%`,
            transform: `translateX(${hover.at < 0.15 ? "0" : hover.at > 0.85 ? "-100%" : "-50%"})`,
            whiteSpace: "nowrap",
            maxWidth: 360,
            overflow: "hidden",
            textOverflow: "ellipsis",
            padding: "3px 8px",
            borderRadius: 6,
            background: "var(--fg, #222)",
            color: "var(--bg, #fff)",
            fontSize: 12,
            pointerEvents: "none"
          }, children: [
            Math.round(hover.at * 100),
            "%",
            label ? ` · ${label}` : ""
          ] })
        ]
      }
    ),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { minWidth: 36, textAlign: "right", fontVariantNumeric: "tabular-nums", color: "var(--muted, #888)" }, children: [
      Math.round(pct * 100),
      "%"
    ] })
  ] }) });
}
function useArticleToc(content, key) {
  const [toc, setToc] = reactExports.useState({ entries: [], fromBook: false });
  reactExports.useEffect(() => {
    const root = content.current;
    if (!root) {
      setToc({ entries: [], fromBook: false });
      return;
    }
    const nav = root.querySelector("#mrb-toc");
    if (nav) {
      const entries2 = [];
      for (const a of nav.querySelectorAll('a[href^="#mrb-"]')) {
        const el = bookAnchor(a.getAttribute("href"));
        let depth = 0;
        for (let p = a.parentElement; p && p !== nav; p = p.parentElement) if (p.tagName === "UL" || p.tagName === "OL") depth++;
        const label = (a.textContent ?? "").replace(/\s+/g, " ").trim();
        if (el && label) entries2.push({ label, depth: Math.max(0, depth - 1), el });
      }
      setToc({ entries: entries2, fromBook: true });
      return;
    }
    const hs = [...root.querySelectorAll("h1, h2, h3")];
    const top = Math.min(...hs.map((h) => Number(h.tagName[1])));
    const entries = hs.map((h) => ({ label: (h.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 80), depth: Number(h.tagName[1]) - top, el: h })).filter((e) => e.label);
    setToc({ entries: entries.length >= 3 ? entries : [], fromBook: false });
  }, [content, key]);
  return toc;
}
function ArticleTocList({ entries, offsetTop = 0, pick }) {
  const [current, setCurrent] = reactExports.useState(-1);
  reactExports.useEffect(() => {
    let raf = 0;
    const look = () => {
      raf = 0;
      const line = offsetTop + 24;
      let i = -1;
      for (const [k, e] of entries.entries()) {
        if (e.el.getBoundingClientRect().top <= line) i = k;
        else if (i >= 0) break;
      }
      setCurrent(i);
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(look);
    };
    look();
    addEventListener("scroll", on, { passive: true });
    addEventListener("resize", on);
    return () => {
      removeEventListener("scroll", on);
      removeEventListener("resize", on);
      cancelAnimationFrame(raf);
    };
  }, [entries, offsetTop]);
  reactExports.useEffect(() => {
    document.querySelector('[data-toc-current="true"]')?.scrollIntoView({ block: "nearest" });
  }, [current]);
  if (pick) return /* @__PURE__ */ jsxRuntimeExports.jsx("ul", { className: "text-[13px] leading-snug", "data-toc-pick": true, children: entries.map((e, i) => {
    const state = pick.state(i);
    const below = pick.below(i);
    return /* @__PURE__ */ jsxRuntimeExports.jsxs("li", { className: "flex items-start gap-1.5 py-1 pr-1", style: { paddingLeft: 4 + e.depth * 14 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs(
        "label",
        {
          className: `flex min-w-0 flex-1 items-start gap-1.5 ${state === "empty" ? "opacity-50" : "cursor-pointer"}`,
          title: state === "empty" ? "这一条没有正文" : state === "inside" ? "已经包含在上面勾选的那一篇里；勾上就单独存成一篇" : e.label,
          children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx(
              "input",
              {
                type: "checkbox",
                className: "mt-0.5 flex-none",
                checked: state === "on",
                disabled: state === "empty",
                onChange: () => pick.toggle(i),
                ref: (el) => {
                  if (el) el.indeterminate = state === "inside";
                }
              }
            ),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "min-w-0 break-words", style: { color: i === current ? "var(--link)" : void 0, fontWeight: state === "on" ? 600 : void 0 }, children: e.label })
          ]
        }
      ),
      below && /* @__PURE__ */ jsxRuntimeExports.jsxs(
        "button",
        {
          className: "flex-none text-[12px] hover:underline",
          style: { color: "var(--link)" },
          title: below.on ? "取消下面各条" : "把下面各条都勾上，每条一篇",
          onClick: below.toggle,
          children: [
            below.on ? "取消" : "选",
            "下面 ",
            below.count,
            " 篇"
          ]
        }
      )
    ] }, i);
  }) });
  return /* @__PURE__ */ jsxRuntimeExports.jsx("ul", { className: "text-[13px] leading-snug", children: entries.map((e, i) => /* @__PURE__ */ jsxRuntimeExports.jsx("li", { children: /* @__PURE__ */ jsxRuntimeExports.jsx(
    "button",
    {
      "data-toc-current": i === current,
      title: e.label,
      onClick: () => scrollTo(0, Math.max(0, e.el.getBoundingClientRect().top + scrollY - offsetTop - 8)),
      className: "block w-full truncate rounded py-1 pr-2 text-left hover:opacity-80",
      style: {
        paddingLeft: 8 + e.depth * 14,
        color: i === current ? "var(--link)" : e.depth ? "var(--muted)" : void 0,
        fontWeight: i === current ? 600 : void 0,
        background: i === current ? "color-mix(in srgb, var(--link) 12%, transparent)" : void 0,
        borderLeft: `3px solid ${i === current ? "var(--link)" : "transparent"}`
      },
      children: e.label
    }
  ) }, i)) });
}
function bookPieces(root, entries) {
  const starts = entries.map((e) => e.el.closest("h1, h2, h3, h4, h5, h6") ?? e.el);
  const isAfter = (a, b) => !!(b.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING);
  const order = entries.map((_, i) => i).sort((a, b) => starts[a] === starts[b] ? a - b : isAfter(starts[a], starts[b]) ? 1 : -1);
  const rank = [];
  order.forEach((i, r) => {
    rank[i] = r;
  });
  const lastUnder = entries.map((e, i) => {
    let k = i;
    while (k + 1 < entries.length && entries[k + 1].depth > e.depth) k++;
    return k;
  });
  const isUnder = (j, i) => j > i && j <= lastUnder[i];
  const rangeTo = (i, end) => {
    const r = document.createRange();
    r.setStartBefore(starts[i]);
    if (end === void 0) r.setEnd(root, root.childNodes.length);
    else r.setEndBefore(starts[end]);
    return r;
  };
  const next = (i, stop) => order.slice(rank[i] + 1).find((j) => starts[j] !== starts[i] && stop(j));
  const images = [...root.querySelectorAll("img")];
  const own = entries.map((e, i) => {
    const r = rangeTo(i, next(i, () => true));
    const words = squash(r.toString());
    return !!words && words !== squash(e.label) || images.some((img) => r.intersectsNode(img));
  });
  return {
    own,
    under: (i) => entries.map((_, j) => j).slice(i + 1, lastUnder[i] + 1),
    cut(picked) {
      const out = [];
      for (const i of order) {
        if (!picked.has(i)) continue;
        if (order.slice(rank[i] + 1).some((j) => starts[j] === starts[i] && picked.has(j))) continue;
        const end = next(i, (j) => picked.has(j) || !isUnder(j, i));
        const inside = order.slice(rank[i], end === void 0 ? void 0 : rank[end]);
        if (inside.some((k) => own[k])) out.push({ index: i, range: rangeTo(i, end) });
      }
      return out;
    }
  };
}
const isBlank = (n) => n.nodeType !== Node.ELEMENT_NODE ? n.nodeType !== Node.TEXT_NODE || !n.textContent?.trim() : n.tagName === "HR" || !n.textContent?.trim() && !n.matches("img, video, audio") && !n.querySelector("img, video, audio");
function trim(el, side) {
  for (let at = el; ; ) {
    const n = at[side];
    if (!n) return;
    if (isBlank(n)) n.remove();
    else if (n.nodeType === Node.ELEMENT_NODE) at = n;
    else return;
  }
}
function pieceHtml(range, title) {
  const box = new DOMParser().parseFromString("", "text/html").body;
  box.append(box.ownerDocument.importNode(range.cloneContents(), true));
  trim(box, "firstChild");
  trim(box, "lastChild");
  let first = box.firstElementChild;
  while (first && !first.previousSibling) {
    if (squash(first.textContent ?? "") === squash(title) && !first.querySelector("img")) {
      first.remove();
      trim(box, "firstChild");
      break;
    }
    first = first.firstElementChild;
  }
  const ids = new Set([...box.querySelectorAll("[id]")].map((x) => x.id));
  for (const a of box.querySelectorAll('a[href^="#"]')) {
    const id = a.getAttribute("href").slice(1);
    let plain2 = id;
    try {
      plain2 = decodeURIComponent(id);
    } catch {
    }
    if (!ids.has(id) && !ids.has(plain2)) a.replaceWith(...a.childNodes);
  }
  return box.innerHTML.trim();
}
function BookToc({ entries, offsetTop, content, onSave }) {
  const [picked, setPicked] = reactExports.useState();
  const [busy, setBusy] = reactExports.useState(false);
  const [said, setSaid] = reactExports.useState();
  const picking = !!picked;
  const pieces = reactExports.useMemo(() => picking && content.current ? bookPieces(content.current, entries) : void 0, [picking, entries, content]);
  const cut = reactExports.useMemo(() => pieces && picked ? pieces.cut(picked) : [], [pieces, picked]);
  const btn = "chip flex-none rounded-md px-2 py-0.5 disabled:opacity-50";
  if (!picked || !pieces) return /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mb-2 flex flex-wrap items-center gap-2 text-[12.5px]", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { "data-pick-start": true, className: btn, title: "把书里的文章挑出来，每篇单独存进稍后阅读", onClick: () => {
        setSaid(void 0);
        setPicked(/* @__PURE__ */ new Set());
      }, children: "☑ 选文章另存" }),
      said && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { "data-pick-said": true, role: "status", className: "muted min-w-0", children: [
        said.text,
        said.open && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "ml-1.5 underline", style: { color: "var(--link)" }, onClick: said.open, children: "打开" })
      ] })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx(ArticleTocList, { entries, offsetTop })
  ] });
  const toggle = (which, on) => setPicked((old) => {
    const s = new Set(old);
    for (const i of which) {
      if (on) s.add(i);
      else s.delete(i);
    }
    return s;
  });
  const withText = entries.map((_, i) => i).filter((i) => pieces.own[i]);
  const all = withText.length > 0 && withText.every((i) => picked.has(i));
  const inside = new Set([...picked].flatMap((i) => pieces.under(i)));
  const save = async () => {
    setBusy(true);
    try {
      const articles = cut.map(({ index, range }) => ({
        title: entries[index].label,
        content: pieceHtml(range, entries[index].label),
        anchor: entries[index].el.id,
        range
      }));
      setSaid(await onSave(articles));
      setPicked(void 0);
    } catch (e) {
      setSaid({ text: `没有存成：${e instanceof Error ? e.message : String(e)}` });
    } finally {
      setBusy(false);
    }
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "bar sticky -top-4 z-10 -mx-1 mb-2 px-1 py-2 text-[12.5px]", "data-pick-bar": true, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex flex-wrap items-center gap-2", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "button",
          {
            "data-pick-save": true,
            className: "flex-none rounded-md px-2.5 py-0.5 font-medium text-white disabled:opacity-50",
            style: { background: "var(--link)" },
            disabled: busy || !cut.length,
            onClick: () => void save(),
            children: busy ? "正在保存…" : cut.length ? `另存为 ${cut.length} 篇` : "另存"
          }
        ),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { "data-pick-all": true, className: btn, disabled: busy, onClick: () => setPicked(new Set(all ? [] : withText)), children: all ? "全不选" : "全选" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: btn, disabled: busy, onClick: () => {
          setPicked(void 0);
          setSaid(void 0);
        }, children: "取消" })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "muted mt-1.5 leading-snug", children: said?.text ?? "勾选的每一条单独存成一篇；勾上级会连同下面的小节存成一篇，小节也勾上就分开存。" })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx(ArticleTocList, { entries, offsetTop, pick: {
      state: (i) => picked.has(i) ? "on" : inside.has(i) ? "inside" : pieces.own[i] || pieces.under(i).some((k) => pieces.own[k]) ? "off" : "empty",
      toggle: (i) => {
        if (!busy) toggle([i], !picked.has(i));
      },
      below: (i) => {
        const ks = pieces.under(i).filter((k) => pieces.own[k]);
        if (!ks.length) return void 0;
        const on = ks.every((k) => picked.has(k));
        return { count: ks.length, on, toggle: () => {
          if (!busy) toggle(ks, !on);
        } };
      }
    } })
  ] });
}
async function savePieces(bookId, book, articles) {
  const list = await listPages();
  const parent = list.find((p) => p.id === bookId);
  const tags = parent ? tagsOf(parent) : [];
  const key = LOCAL_HL_PREFIX + book.url.split("#")[0];
  const marks = (await chrome.storage.local.get(key))[key] ?? {};
  const now = Date.now();
  const ids = [];
  const recs = [];
  let updated = 0;
  let kept = 0;
  for (const [i, a] of articles.entries()) {
    const url = `markread://chapter/${encodeURIComponent(bookId)}/${encodeURIComponent(a.anchor)}`;
    const same = findSamePage(list, url);
    if (same?.edited) {
      kept++;
      ids.push(same.id);
      continue;
    }
    if (same) updated++;
    const id = same?.id ?? crypto.randomUUID();
    const savedAt = same?.savedAt ?? new Date(now - i).toISOString();
    await putArticle({ id, title: a.title, url, siteName: book.title, byline: book.byline, content: a.content, savedAt });
    if (a.marks.length) await editHighlights(url, (saved) => {
      for (const m of a.marks) if (marks[m]) saved[m] ??= { ...marks[m] };
    });
    ids.push(id);
    recs.push({
      ...same ?? (tags.length ? { tags } : {}),
      id,
      title: a.title,
      url,
      siteName: book.title,
      byline: book.byline || void 0,
      savedAt,
      size: new Blob([a.content]).size,
      pending: true,
      uploadError: void 0,
      archived: void 0,
      ...same?.done ? { done: false } : {},
      updatedAt: now
    });
  }
  const byId = new Map(recs.map((r) => [r.id, r]));
  await editPages((l) => [...recs.filter((r) => !l.some((p) => p.id === r.id)), ...l.map((p) => byId.get(p.id) ?? p)]);
  await tagNew(recs.map((r) => r.id).filter((id) => !list.some((p) => p.id === id)), { add: true });
  void chrome.runtime.sendMessage({ type: "DRIVE_SYNC_NOW" }).catch(() => {
  });
  return { ids, updated, kept };
}
const BLOCK = "p,li,h1,h2,h3,h4,h5,h6,blockquote,pre,figure,table,dl,hr,img,video";
const MEDIA = "img,video,audio,picture,table,hr";
function blockAt(node, root) {
  const el = node instanceof Element ? node : node.parentElement;
  if (!el || el === root) return node;
  const hit = el.closest(BLOCK);
  if (hit && root.contains(hit) && hit !== root) return hit.matches(MEDIA) ? hit.closest("figure") ?? hit : hit;
  return el.querySelector(BLOCK) ? node : el;
}
function removeBlocks(root) {
  const sel = getSelection();
  if (!sel?.rangeCount) return false;
  const r = sel.getRangeAt(0);
  if (!root.contains(r.commonAncestorContainer) || r.commonAncestorContainer === root && r.collapsed) return false;
  const start = r.startContainer.childNodes[r.startOffset] ?? r.startContainer;
  const first = blockAt(start, root);
  let last = r.collapsed ? first : blockAt(r.endContainer.childNodes[r.endOffset - 1] ?? r.endContainer, root);
  if (last !== first && last instanceof Element) {
    const into = document.createRange();
    into.setStart(last, 0);
    if (into.comparePoint(r.endContainer, r.endOffset) >= 0) into.setEnd(r.endContainer, r.endOffset);
    if (!into.toString().trim() && !into.cloneContents().querySelector(MEDIA) && !last.matches(MEDIA)) {
      const all = [...root.querySelectorAll(BLOCK)];
      const prev = all[all.indexOf(last) - 1];
      last = prev && first.compareDocumentPosition(prev) & Node.DOCUMENT_POSITION_FOLLOWING ? prev : first;
    }
  }
  const range = document.createRange();
  range.setStartBefore(first);
  range.setEndAfter(last);
  if (range.collapsed || root === first) return false;
  sel.removeAllRanges();
  sel.addRange(range);
  return document.execCommand("delete");
}
function editedHtml(root) {
  const doc = new DOMParser().parseFromString(sanitize(root.innerHTML), "text/html");
  for (const el of doc.body.querySelectorAll("span,font")) if (!el.id && !el.getAttribute("lang")) el.replaceWith(...el.childNodes);
  for (const t of texts(doc.body)) if (t.data.includes(" ") && !t.parentElement?.closest("pre")) t.data = t.data.replace(/(^|\S)\u00a0(?=\S|$)/g, "$1 ");
  for (const el of [...doc.body.querySelectorAll("p,h1,h2,h3,h4,h5,h6,li,blockquote,figcaption,figure,ul,ol,a,b,i,strong,em")].reverse()) {
    if (!el.textContent?.trim() && !el.id && !el.querySelector(MEDIA + ",[id]")) {
      if (el.textContent && /^(A|B|I|STRONG|EM)$/.test(el.tagName)) el.replaceWith(el.textContent);
      else el.remove();
    }
  }
  doc.body.normalize();
  return doc.body.innerHTML.trim();
}
const isEmptyHtml = (html) => {
  const b = new DOMParser().parseFromString(html, "text/html").body;
  return !b.textContent?.trim() && !b.querySelector(MEDIA);
};
function toggleBlock(tag) {
  const node = getSelection()?.anchorNode;
  const el = node instanceof Element ? node : node?.parentElement;
  if (tag === "blockquote" && el?.closest("blockquote")) {
    document.execCommand("outdent");
    const now = getSelection()?.anchorNode;
    if (!(now instanceof Element ? now : now?.parentElement)?.closest("p,li,h1,h2,h3,h4,h5,h6,pre,td")) document.execCommand("formatBlock", false, "p");
  } else document.execCommand("formatBlock", false, tag === "h2" && el?.closest("h1,h2,h3,h4,h5,h6") ? "p" : tag);
}
const texts = (root) => {
  const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const out = [];
  while (it.nextNode()) out.push(it.currentNode);
  return out;
};
const solid = (s) => s.replace(/\s+/g, "").length;
function measure(root, r) {
  const upTo = (node, offset) => {
    const x = document.createRange();
    x.setStart(root, 0);
    x.setEnd(node, offset);
    return solid(x.toString());
  };
  return [upTo(r.startContainer, r.startOffset), upTo(r.endContainer, r.endOffset)];
}
function rangeOf(root, [from, to]) {
  const r = document.createRange();
  let n = 0;
  for (const t of texts(root)) for (let i = 0; i < t.length; i++) {
    if (/\s/.test(t.data[i])) continue;
    if (n === from) r.setStart(t, i);
    if (++n === to) {
      r.setEnd(t, i + 1);
      return r;
    }
  }
  return r;
}
function clearFormat(root) {
  const before = root.innerHTML;
  let steps = 0;
  const count = () => {
    steps++;
  };
  root.addEventListener("input", count);
  try {
    return plain(root);
  } finally {
    root.removeEventListener("input", count);
    cleared = { before, after: root.innerHTML, steps };
  }
}
let cleared;
function undo(root) {
  const c = cleared;
  cleared = void 0;
  if (!c || root.innerHTML !== c.after) {
    document.execCommand("undo");
    return;
  }
  for (let i = 0; i < c.steps && root.innerHTML !== c.before; i++) document.execCommand("undo");
}
function plain(root) {
  const sel = getSelection();
  if (!sel?.rangeCount || !root.contains(sel.getRangeAt(0).commonAncestorContainer)) return false;
  let r = sel.getRangeAt(0);
  if (r.collapsed) {
    const block = blockAt(r.startContainer, root);
    r = document.createRange();
    r.selectNodeContents(block);
  }
  const span = measure(root, r);
  if (span[0] === span[1]) return false;
  const select = (x) => {
    sel.removeAllRanges();
    sel.addRange(x);
  };
  const at = (el) => {
    const x = document.createRange();
    x.selectNodeContents(el);
    return measure(root, x);
  };
  const each = (css, change) => {
    const tried = /* @__PURE__ */ new Set();
    for (; ; ) {
      const now = rangeOf(root, span);
      const next = [...root.querySelectorAll(css)].filter((el) => now.intersectsNode(el)).map((el) => ({ el, pos: at(el) })).find(({ el, pos }) => pos[1] > pos[0] && pos[0] < span[1] && pos[1] > span[0] && !tried.has(el.tagName + pos));
      if (!next) return;
      tried.add(next.el.tagName + next.pos);
      change(next.el, next.pos);
    }
  };
  each("h1,h2,h3,h4,h5,h6,pre", (_el, pos) => {
    select(rangeOf(root, pos));
    document.execCommand("formatBlock", false, "p");
  });
  each("blockquote", (el, pos) => {
    if (el.querySelector("li,table")) return;
    select(rangeOf(root, pos));
    document.execCommand("outdent");
    if (!sel.anchorNode?.parentElement?.closest("p,li,h1,h2,h3,h4,h5,h6,pre,td")) document.execCommand("formatBlock", false, "p");
  });
  select(rangeOf(root, span));
  document.execCommand("removeFormat");
  each("mark,del", (el, pos) => {
    const html = el.innerHTML;
    select(rangeOf(root, pos));
    document.execCommand("delete");
    document.execCommand("insertHTML", false, html);
  });
  select(rangeOf(root, span));
  return true;
}
const MAX_IMAGE_DIM = 1600;
const SMALL_IMAGE_BYTES = 200 * 1024;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const IMAGE_EXT = /\.(?:png|jpe?g|gif|webp|bmp|avif|heic|svg)$/i;
const isImageFile = (f) => f.type.startsWith("image/") || f instanceof File && !f.type && IMAGE_EXT.test(f.name);
function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => typeof r.result === "string" ? resolve(r.result) : reject(new Error("无法读取图片"));
    r.onerror = () => reject(new Error("无法读取图片"));
    r.readAsDataURL(file);
  });
}
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("图片格式不支持或已损坏"));
    img.src = src;
  });
}
async function fileToImageDataUrl(file) {
  if (file.type === "image/gif") {
    if (file.size > MAX_IMAGE_BYTES) throw new Error("GIF 图片超过 8 MB，无法插入");
    return readAsDataUrl(file);
  }
  const raw = await readAsDataUrl(file);
  const img = await loadImage(raw);
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (!w || !h) throw new Error("图片格式不支持或已损坏");
  const isSvg = file.type === "image/svg+xml" || raw.startsWith("data:image/svg+xml");
  const needsResize = w > MAX_IMAGE_DIM || h > MAX_IMAGE_DIM;
  if (!isSvg && !needsResize && file.size <= SMALL_IMAGE_BYTES) return raw;
  const scale = needsResize ? Math.min(MAX_IMAGE_DIM / w, MAX_IMAGE_DIM / h) : 1;
  const cw = Math.max(1, Math.round(w * scale));
  const ch = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d");
  if (!ctx) return raw;
  ctx.drawImage(img, 0, 0, cw, ch);
  let out = canvas.toDataURL("image/webp", 0.85);
  if (!out.startsWith("data:image/webp")) out = canvas.toDataURL("image/jpeg", 0.85);
  if (!isSvg && !needsResize && raw.length < out.length) out = raw;
  if (out.length > Math.ceil(MAX_IMAGE_BYTES * 1.4)) throw new Error("图片太大（超过 8 MB），无法插入");
  return out;
}
function clipboardImages(dt) {
  if (!dt) return [];
  const out = [];
  for (const it of [...dt.items ?? []]) {
    if (it.kind === "file" && it.type.startsWith("image/")) {
      const f = it.getAsFile();
      if (f) out.push(f);
    }
  }
  if (!out.length) {
    for (const f of [...dt.files ?? []]) if (isImageFile(f)) out.push(f);
  }
  return out;
}
function caretAtPoint(x, y, root) {
  const doc = document;
  let r;
  if (typeof doc.caretRangeFromPoint === "function") {
    r = doc.caretRangeFromPoint(x, y) ?? void 0;
  } else if (typeof doc.caretPositionFromPoint === "function") {
    const pos = doc.caretPositionFromPoint(x, y);
    if (pos) {
      r = document.createRange();
      r.setStart(pos.offsetNode, pos.offset);
      r.collapse(true);
    }
  }
  return r && root.contains(r.commonAncestorContainer) ? r : void 0;
}
async function insertImageFiles(root, files, opts) {
  const imgs = [...files].filter(isImageFile);
  if (!imgs.length) return 0;
  const urls = [];
  for (const f of imgs) {
    try {
      urls.push(await fileToImageDataUrl(f));
    } catch (e) {
      opts?.onError?.(e instanceof Error ? e.message : String(e));
    }
  }
  if (!urls.length) return 0;
  root.focus({ preventScroll: true });
  const sel = getSelection();
  if (sel) {
    if (opts?.range && root.contains(opts.range.commonAncestorContainer)) {
      sel.removeAllRanges();
      sel.addRange(opts.range);
    } else if (!sel.rangeCount || !root.contains(sel.getRangeAt(0).commonAncestorContainer)) {
      const end = document.createRange();
      end.selectNodeContents(root);
      end.collapse(false);
      sel.removeAllRanges();
      sel.addRange(end);
    }
  }
  const beforeCount = root.querySelectorAll("img").length;
  const html = urls.map((u) => `<p><img src="${u}"></p>`).join("") + "<p><br></p>";
  document.execCommand("insertHTML", false, html);
  if (root.querySelectorAll("img").length === beforeCount) {
    for (const u of urls) {
      const p = document.createElement("p");
      const im = document.createElement("img");
      im.src = u;
      p.appendChild(im);
      root.appendChild(p);
    }
    const tail = document.createElement("p");
    tail.appendChild(document.createElement("br"));
    root.appendChild(tail);
    const r = document.createRange();
    r.setStart(tail, 0);
    r.collapse(true);
    sel?.removeAllRanges();
    sel?.addRange(r);
  }
  const inserted = root.querySelectorAll("img");
  inserted[inserted.length - 1]?.scrollIntoView({ block: "nearest" });
  root.dispatchEvent(new Event("input", { bubbles: true }));
  opts?.onChange?.();
  return urls.length;
}
function syncEmptyAttr(root, title) {
  const set = (el, empty) => {
    if (empty) el.setAttribute("data-empty", "true");
    else el.removeAttribute("data-empty");
  };
  set(title, !title.textContent?.trim());
  set(root, !root.textContent?.trim() && !root.querySelector(MEDIA));
}
function startEditing(root, title, onChange, onSave, focus = true, onError) {
  document.execCommand("styleWithCSS", false, "false");
  document.execCommand("defaultParagraphSeparator", false, "p");
  const mark = () => {
    syncEmptyAttr(root, title);
    onChange();
  };
  syncEmptyAttr(root, title);
  const paste = (e) => {
    const imgs = clipboardImages(e.clipboardData);
    const text = e.clipboardData?.getData("text/plain") ?? "";
    if (imgs.length && (e.currentTarget === root || !text.trim())) {
      e.preventDefault();
      void insertImageFiles(root, imgs, { onChange: mark, onError });
      return;
    }
    e.preventDefault();
    if (text) {
      document.execCommand("insertText", false, e.currentTarget === title ? text.replace(/\s+/g, " ") : text.replace(/\r/g, "").replace(/\n{2,}/g, "\n"));
      syncEmptyAttr(root, title);
    }
  };
  const dragOver = (e) => {
    if (!e.dataTransfer?.types.includes("Files")) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    root.setAttribute("data-drop-active", "true");
  };
  const dragLeave = (e) => {
    if (e.relatedTarget == null) root.removeAttribute("data-drop-active");
  };
  const drop = (e) => {
    root.removeAttribute("data-drop-active");
    if (!e.dataTransfer?.types.includes("Files")) return;
    e.preventDefault();
    const imgs = [...e.dataTransfer.files ?? []].filter(isImageFile);
    if (!imgs.length) return;
    const range = caretAtPoint(e.clientX, e.clientY, root);
    void insertImageFiles(root, imgs, { range, onChange: mark, onError });
  };
  const click = (e) => {
    const img = e.target.closest("img,video");
    if (!img) return;
    const r = document.createRange();
    r.selectNode(img);
    getSelection()?.removeAllRanges();
    getSelection()?.addRange(r);
  };
  const key = (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "s") {
      e.preventDefault();
      onSave();
    } else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "z") {
      e.preventDefault();
      undo(root);
      syncEmptyAttr(root, title);
    } else if (e.key === "Enter" && e.target === title) {
      e.preventDefault();
      if (!e.isComposing) root.focus();
    }
  };
  for (const el of [root, title]) {
    el.addEventListener("input", mark);
    el.addEventListener("paste", paste);
  }
  document.addEventListener("dragover", dragOver);
  document.addEventListener("dragleave", dragLeave);
  document.addEventListener("drop", drop);
  root.addEventListener("click", click);
  document.addEventListener("keydown", key);
  if (focus) {
    root.focus({ preventScroll: true });
    if (!root.textContent?.trim() && !root.querySelector(MEDIA) && root.firstElementChild?.tagName === "P") {
      const r = document.createRange();
      r.setStart(root.firstElementChild, 0);
      r.collapse(true);
      getSelection()?.removeAllRanges();
      getSelection()?.addRange(r);
    }
  }
  return () => {
    for (const el of [root, title]) {
      el.removeEventListener("input", mark);
      el.removeEventListener("paste", paste);
      el.removeAttribute("data-empty");
    }
    root.removeAttribute("data-drop-active");
    document.removeEventListener("dragover", dragOver);
    document.removeEventListener("dragleave", dragLeave);
    document.removeEventListener("drop", drop);
    root.removeEventListener("click", click);
    document.removeEventListener("keydown", key);
  };
}
function EditBar({ root, dirty, busy, error, touch = false, heading = "✎ 正在编辑", hint = "直接在正文和标题里改；没有改动时，保存就是退出编辑", onImageError, onSave, onCancel, children }) {
  const fileInput = reactExports.useRef(null);
  const savedRange = reactExports.useRef();
  const pad = touch ? "min-h-[36px] min-w-[36px] px-2.5 py-1 text-[14px]" : "px-2 py-0.5";
  const tool = (label, title, run, cls = "") => /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: `chip flex-none whitespace-nowrap rounded-md ${pad} ${cls}`, title, "aria-label": title, onMouseDown: (e) => e.preventDefault(), onClick: run, children: label });
  const cmd = (name) => () => void document.execCommand(name);
  const pickImage = () => {
    const el = root();
    const sel = getSelection();
    savedRange.current = el && sel?.rangeCount && el.contains(sel.getRangeAt(0).commonAncestorContainer) ? sel.getRangeAt(0).cloneRange() : void 0;
    fileInput.current?.click();
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: `flex min-w-0 flex-1 flex-wrap items-center gap-y-1.5 ${touch ? "gap-x-1.5" : "gap-x-2"}`, "data-edit-bar": true, children: [
    !touch && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "flex-none font-medium", style: { color: "var(--link)" }, children: heading }),
    tool("↶", "撤销（Ctrl+Z）", () => {
      const el = root();
      if (el) undo(el);
    }),
    tool("↷", "重做（Ctrl+Shift+Z）", cmd("redo")),
    tool(/* @__PURE__ */ jsxRuntimeExports.jsx("b", { children: "B" }), "加粗（Ctrl+B）", cmd("bold")),
    tool(/* @__PURE__ */ jsxRuntimeExports.jsx("i", { children: "I" }), "斜体（Ctrl+I）", cmd("italic")),
    tool("标题", "变成小标题，再点一次变回正文", () => toggleBlock("h2")),
    tool("引用", "变成引用，再点一次变回正文", () => toggleBlock("blockquote")),
    tool("贴图", "插入图片（也可直接 Ctrl+V 粘贴截图或拖入图片）", pickImage),
    /* @__PURE__ */ jsxRuntimeExports.jsx(
      "input",
      {
        ref: fileInput,
        type: "file",
        accept: "image/*",
        multiple: true,
        className: "hidden",
        "aria-hidden": true,
        onChange: (e) => {
          const el = root();
          const files = e.target.files ? [...e.target.files] : [];
          e.target.value = "";
          if (el && files.length) void insertImageFiles(el, files, { range: savedRange.current, onError: onImageError });
        }
      }
    ),
    tool("去格式", "去除格式：选中的文字（没选就是光标所在的整段）变回普通正文，链接和列表保留", () => {
      const el = root();
      if (el) clearFormat(el);
    }),
    tool("删整段", "删掉光标所在（或选中的）整段、图片", () => {
      const el = root();
      if (el) removeBlocks(el);
    }, "hover:!text-red-600"),
    /* @__PURE__ */ jsxRuntimeExports.jsx("button", { "data-edit-save": true, className: `flex-none rounded-md bg-[#2563EB] font-medium ${touch ? pad + " px-4" : "ml-2 px-3 py-0.5"} text-white disabled:opacity-50`, disabled: busy, title: "保存（Ctrl+S）", onClick: onSave, children: busy ? "正在保存…" : "保存" }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("button", { "data-edit-cancel": true, className: `chip flex-none rounded-md ${touch ? pad : "px-2.5 py-0.5"}`, disabled: busy, onClick: onCancel, children: "取消" }),
    (!touch || error) && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { role: error ? "alert" : void 0, className: `min-w-0 ${touch ? "basis-full" : "flex-1 truncate"} ${error ? "text-red-600" : "muted"}`, title: error, children: error ?? (dirty ? "有改动，还没保存" : hint) }),
    children
  ] });
}
const EXPLAIN_ACTION = "解释";
const LEGACY_VOCAB_ACTION = "重点词汇";
const LEVEL_KEY = "mr-vocab-level";
const DEFAULT_EXPLAIN_PROMPT = DEFAULT_ACTIONS.find((a) => a.id === "explain").prompt;
const VOCAB_LEVELS = {
  easy: {
    id: "easy",
    label: "轻松阅读",
    short: "轻松",
    desc: "四级以上常用生词与短语（约 25–40 词）",
    targetPerChunk: "25 到 38",
    criteria: "覆盖大学英语四级（CET-4）及以上难度的生词、熟词僻义、地道短语和实用搭配；只跳过初高中最基础的高频词（如 important、however、because 等）。"
  },
  standard: {
    id: "standard",
    label: "进阶阅读",
    short: "进阶",
    desc: "六级 / 雅思托福 / 地道短语（约 15–30 词）",
    targetPerChunk: "15 到 28",
    criteria: "跳过初高中及大学英语四级常见基础词，重点挑出六级（CET-6）、雅思/托福、书面高阶词、熟词僻义、地道习语/动词短语，以及影响理解的领域关键词。"
  },
  hard: {
    id: "hard",
    label: "精简高阶",
    short: "高阶",
    desc: "仅生僻词、GRE 词汇与专业术语（约 10–15 词）",
    targetPerChunk: "10 到 16",
    criteria: "只挑出真正高阶生僻词（GRE / 专八 / 报刊高阶书面语）、少见隐喻表达、关键专业术语或极易误解的熟词僻义，跳过常见六级与一般新闻高频词。"
  }
};
const VOCAB_LEVEL_ORDER = ["easy", "standard", "hard"];
function loadVocabLevel() {
  try {
    const v = localStorage.getItem(LEVEL_KEY);
    if (v === "easy" || v === "standard" || v === "hard") return v;
  } catch {
  }
  return "standard";
}
function saveVocabLevel(level) {
  try {
    localStorage.setItem(LEVEL_KEY, level);
  } catch {
  }
}
function isEnglishArticle(text) {
  const cleaned = text.replace(/https?:\/\/\S+/g, " ");
  const latinWords = cleaned.match(/[A-Za-z]{2,}/g)?.length ?? 0;
  if (latinWords < 15) return false;
  const cjkChars = cleaned.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g)?.length ?? 0;
  return latinWords / (latinWords + cjkChars) >= 0.75;
}
const SKIP_TAGS = /* @__PURE__ */ new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "TEXTAREA"]);
const BLOCK_TAGS = /* @__PURE__ */ new Set([
  "ADDRESS",
  "ARTICLE",
  "ASIDE",
  "BLOCKQUOTE",
  "DD",
  "DIV",
  "DL",
  "DT",
  "FIGCAPTION",
  "FIGURE",
  "FOOTER",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "HEADER",
  "HR",
  "LI",
  "MAIN",
  "NAV",
  "OL",
  "P",
  "PRE",
  "SECTION",
  "TABLE",
  "TD",
  "TH",
  "TR",
  "UL"
]);
function closestBlock(node, root) {
  let el = node.nodeType === 1 ? node : node.parentElement;
  while (el && el !== root) {
    if (BLOCK_TAGS.has(el.tagName)) return el;
    el = el.parentElement;
  }
  return null;
}
function extractRootText(root) {
  const doc = root.ownerDocument ?? root;
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => SKIP_TAGS.has(n.parentElement?.tagName ?? "") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
  });
  let out = "";
  let prevBlock;
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const blk = closestBlock(n, root);
    if (prevBlock !== void 0 && blk !== prevBlock && out && !/\s$/.test(out) && !/^\s/.test(n.data)) {
      out += "\n";
    }
    out += n.data;
    prevBlock = blk;
  }
  return out;
}
function splitArticleChunks(text, maxChars = 11e3, maxChunks = 5) {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];
  if (normalized.length <= maxChars) return [normalized];
  const paras = normalized.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  const chunks = [];
  let current = "";
  for (const p of paras) {
    const piece = p.length > maxChars ? p.slice(0, maxChars) : p;
    if (current && current.length + 2 + piece.length > maxChars) {
      chunks.push(current);
      if (chunks.length >= maxChunks) return chunks;
      current = piece;
    } else {
      current = current ? `${current}

${piece}` : piece;
    }
  }
  if (current && chunks.length < maxChunks) chunks.push(current);
  return chunks;
}
function buildVocabPickMessages(chunk, opts) {
  const info = VOCAB_LEVELS[opts.level];
  const totalChunks = opts.chunkCount ?? 1;
  const perChunk = totalChunks > 1 ? opts.level === "easy" ? "15 到 22" : opts.level === "hard" ? "6 到 10" : "10 到 16" : info.targetPerChunk;
  const skipNote = opts.alreadyPicked?.length ? `
已挑过、请勿重复挑选的词汇：${opts.alreadyPicked.slice(-80).join(", ")}` : "";
  const partNote = totalChunks > 1 ? `（这是全文的第 ${(opts.chunkIndex ?? 0) + 1}/${totalChunks} 部分）` : "";
  const system = `你是擅长英文精读的词汇助教。请快速阅读给定的英文文章，按指定难度挑出最值得中文读者查词精读的重点词汇和地道短语，并严格只输出一个 JSON 数组（不要解释，不要开场白、结束语或多余文字）。

筛选标准（${info.label}）：
- ${info.criteria}
- 数量控制在 ${perChunk} 个左右（短文按实际有价值的词数酌情减少，宁缺毋滥）。
- 按文章中出现的先后顺序列出；每个词只挑首次或最具代表性的一次出现，不要重复同一词。

输出格式：严格合法的 JSON 数组，每项仅包含两个字段：
- "word": 必须逐字照抄原文中出现的准确拼写与词形（保留原文大小写、时态或复数，例如原文是 "undermined" 就写 "undermined"，不要改写成原型；短语也必须与原文连续文字完全一致）
- "quote": 原文中包含该词的 5~10 个连续英文词片段（逐字照抄，用于精确定位）`;
  const user = `${opts.title ? `文章标题：${opts.title}
` : ""}${partNote}${skipNote}

【正文】
${chunk}`;
  return [
    { role: "system", content: system },
    { role: "user", content: user.trim() }
  ];
}
function buildWordExplainMessages(text, context, explainPrompt = DEFAULT_EXPLAIN_PROMPT) {
  let template = explainPrompt || DEFAULT_EXPLAIN_PROMPT;
  if (!template.includes(PLACEHOLDER_TEXT)) template += "\n\n选中文字\n{{text}}";
  if (!template.includes(PLACEHOLDER_CONTEXT)) template += "\n\n上下文\n{{context}}";
  return [{ role: "user", content: renderPrompt(template, text, context) }];
}
function countStreamedVocab(partial) {
  return partial.match(/"word"\s*:\s*"/g)?.length ?? 0;
}
function normalizeCandidate(raw) {
  if (typeof raw === "string") {
    const word2 = raw.replace(/\s+/g, " ").trim();
    if (!word2 || word2.length > 80 || !/[A-Za-z]/.test(word2)) return void 0;
    return { word: word2 };
  }
  if (!raw || typeof raw !== "object") return void 0;
  const o = raw;
  const str = (k) => typeof o[k] === "string" ? o[k].replace(/\s+/g, " ").trim() : "";
  const word = str("word");
  if (!word || word.length > 80 || !/[A-Za-z]/.test(word)) return void 0;
  return { word, quote: str("quote") || void 0 };
}
function salvageObjects(text) {
  const out = [];
  let depth = 0;
  let inString = false;
  let escaped = false;
  let start = -1;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === "{") {
      if (depth === 0) start = i;
      depth++;
    } else if (ch === "}") {
      if (depth > 0) depth--;
      if (depth === 0 && start >= 0) {
        try {
          out.push(JSON.parse(text.slice(start, i + 1)));
        } catch {
        }
        start = -1;
      }
    }
  }
  return out;
}
function parseVocabPickResponse(raw) {
  let text = raw.trim();
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) text = fenced[1].trim();
  const firstBracket = text.indexOf("[");
  const lastBracket = text.lastIndexOf("]");
  let parsed;
  if (firstBracket >= 0 && lastBracket > firstBracket) {
    const slice = text.slice(firstBracket, lastBracket + 1);
    try {
      const v = JSON.parse(slice);
      if (Array.isArray(v)) parsed = v;
    } catch {
      try {
        const v = JSON.parse(slice.replace(/,\s*([}\]])/g, "$1"));
        if (Array.isArray(v)) parsed = v;
      } catch {
      }
    }
  }
  if (!parsed) {
    const scope = firstBracket >= 0 ? text.slice(firstBracket) : text;
    parsed = salvageObjects(scope);
  }
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const entry of parsed) {
    const item = normalizeCandidate(entry);
    if (!item) continue;
    const key = item.word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}
const isWordChar = (ch) => !!ch && /[A-Za-z0-9]/.test(ch);
function hasWordBoundaries(text, start, end) {
  const first = text[start];
  const last = text[end - 1];
  if (isWordChar(first) && isWordChar(text[start - 1])) return false;
  if (isWordChar(last) && isWordChar(text[end])) return false;
  return true;
}
function phrasePattern(phrase) {
  const escaped = phrase.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return escaped.replace(/\s+/g, "\\s+");
}
function findBoundaryMatch(haystack, needle, from, to, ignoreCase) {
  const pat = phrasePattern(needle);
  if (!pat) return null;
  const slice = haystack.slice(from, to);
  const re = new RegExp(pat, ignoreCase ? "gi" : "g");
  for (let m = re.exec(slice); m; m = re.exec(slice)) {
    const start = from + m.index;
    const end = start + m[0].length;
    if (hasWordBoundaries(haystack, start, end)) return { start, end };
  }
  return null;
}
function findInflectionMatch(haystack, word, from, to) {
  if (!/^[A-Za-z]{4,}$/.test(word)) return null;
  const base = word.toLowerCase();
  const stem = base.endsWith("e") ? base.slice(0, -1) : base.endsWith("y") ? `${base.slice(0, -1)}(?:y|ie)` : base;
  const re = new RegExp(`${stem}(?:e?s|e?d|ing|er|est|ly)?`, "gi");
  const slice = haystack.slice(from, to);
  for (let m = re.exec(slice); m; m = re.exec(slice)) {
    const start = from + m.index;
    const end = start + m[0].length;
    if (hasWordBoundaries(haystack, start, end)) return { start, end };
  }
  return null;
}
function findQuoteWindow(articleText, quote) {
  if (!quote || quote.trim().length < 4) return null;
  const pat = phrasePattern(quote);
  const m = new RegExp(pat, "i").exec(articleText);
  if (!m) return null;
  return { from: m.index, to: m.index + m[0].length };
}
function extractParagraphContext(articleText, start, end) {
  const prevNl = articleText.lastIndexOf("\n", Math.max(0, start - 1));
  const nextNl = articleText.indexOf("\n", end);
  const paraStart = prevNl < 0 ? 0 : prevNl + 1;
  const paraEnd = nextNl < 0 ? articleText.length : nextNl;
  const raw = articleText.slice(paraStart, paraEnd).replace(/\s+/g, " ").trim();
  if (raw.length <= 1500) return raw;
  const relStart = start - paraStart;
  const relEnd = end - paraStart;
  const lo = Math.max(0, relStart - 700);
  const hi = Math.min(paraEnd - paraStart, relEnd + 700);
  const slice = articleText.slice(paraStart + lo, paraStart + hi).replace(/\s+/g, " ").trim();
  return `${lo > 0 ? "…" : ""}${slice}${hi < paraEnd - paraStart ? "…" : ""}`;
}
function locateVocabInText(articleText, items) {
  if (!articleText || !items.length) return [];
  const squashedAt = new Int32Array(articleText.length + 1);
  let sq = 0;
  for (let i = 0; i < articleText.length; i++) {
    if (!/\s/.test(articleText[i])) sq++;
    squashedAt[i + 1] = sq;
  }
  const occupied = [];
  const overlaps = (s, e) => occupied.some(([a, b]) => s < b && e > a);
  const out = [];
  for (const item of items) {
    const win = findQuoteWindow(articleText, item.quote);
    let hit = null;
    if (win) {
      hit = findBoundaryMatch(articleText, item.word, win.from, win.to, false) ?? findBoundaryMatch(articleText, item.word, win.from, win.to, true) ?? findInflectionMatch(articleText, item.word, win.from, win.to);
    }
    if (!hit) {
      hit = findBoundaryMatch(articleText, item.word, 0, articleText.length, false) ?? findBoundaryMatch(articleText, item.word, 0, articleText.length, true) ?? findInflectionMatch(articleText, item.word, 0, articleText.length);
    }
    if (!hit || overlaps(hit.start, hit.end)) continue;
    const matchedText = articleText.slice(hit.start, hit.end);
    if (!squash(matchedText)) continue;
    occupied.push([hit.start, hit.end]);
    const startOffset = squashedAt[hit.start];
    const endOffset = squashedAt[hit.end];
    const start = { path: [-1], offset: startOffset };
    const end = { path: [-1], offset: endOffset };
    const id = JSON.stringify([start, end]);
    const prefix = articleText.slice(Math.max(0, hit.start - 80), hit.start);
    const context = extractParagraphContext(articleText, hit.start, hit.end);
    out.push({
      id,
      context,
      pos: hit.start,
      mark: { start, end, text: matchedText, prefix }
    });
  }
  return out.sort((a, b) => a.pos - b.pos);
}
const isAutoVocabMark = (m) => !!m.autoVocab || !!m.explain?.some((e) => e.action === LEGACY_VOCAB_ACTION);
function countVocabMarks(marks) {
  let n = 0;
  for (const m of marks) if (isAutoVocabMark(m)) n++;
  return n;
}
function clearVocabMarks(saved) {
  let removed = 0;
  for (const [id, m] of Object.entries(saved)) {
    if (!isAutoVocabMark(m)) continue;
    removed++;
    if (m.autoVocab) {
      delete m.autoVocab;
      const kept = (m.explain ?? []).filter((e) => e.action !== EXPLAIN_ACTION && e.action !== LEGACY_VOCAB_ACTION);
      if (kept.length) m.explain = kept;
      else delete m.explain;
      if (!m.note && !m.explain?.length) delete saved[id];
    } else {
      const kept = (m.explain ?? []).filter((e) => e.action !== LEGACY_VOCAB_ACTION);
      if (kept.length) m.explain = kept;
      else delete m.explain;
      if (!m.note && !m.explain?.length) delete saved[id];
    }
  }
  return removed;
}
function applyExplainedVocab(saved, entries, opts) {
  const at = (/* @__PURE__ */ new Date()).toISOString();
  const action = EXPLAIN_ACTION;
  let added = 0;
  let updated = 0;
  for (const { loc, explanation } of entries) {
    const cleanText = explanation.trim();
    if (!cleanText) continue;
    const existing = saved[loc.id];
    const entry = { action, text: cleanText, at };
    if (existing) {
      if (!existing.autoVocab && existing.explain?.some((e) => e.action === action)) continue;
      const prevIdx = existing.explain?.findIndex((e) => e.action === action) ?? -1;
      if (prevIdx >= 0) existing.explain = dropExplain(existing.explain, prevIdx);
      existing.explain = pushExplain(existing.explain, entry);
      updated++;
    } else {
      saved[loc.id] = { ...loc.mark, autoVocab: true, explain: [entry] };
      added++;
    }
  }
  return { added, updated };
}
async function runWithConcurrency(items, limit, worker, opts) {
  let cursor = 0;
  let fatalError;
  let failedCount = 0;
  const max = Math.max(1, Math.min(limit, items.length));
  const next = async () => {
    while (!fatalError && !opts?.isAborted?.()) {
      const idx = cursor++;
      if (idx >= items.length) return;
      try {
        await worker(items[idx], idx);
      } catch (e) {
        if (opts?.isAborted?.() || e instanceof DOMException && e.name === "AbortError") return;
        if (opts?.isFatal?.(e)) {
          fatalError = e;
          return;
        }
        failedCount++;
      }
    }
  };
  await Promise.all(Array.from({ length: max }, next));
  return { fatalError, failedCount };
}
const isFatalAiError = (e) => e instanceof Error && /API Key|设置页|401|403|404|无法连接|Ollama/.test(e.message);
function streamChatPromise(messages, cancels, onDelta) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let cancelFn;
    const cleanup = () => {
      if (cancelFn) cancels.delete(cancelFn);
    };
    const stop = streamAiChat(messages, {
      onDelta: (chunk) => {
        onDelta?.(chunk);
      },
      onDone: (full) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(full);
      },
      onError: (err) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error(err));
      }
    });
    cancelFn = () => {
      if (settled) return;
      settled = true;
      cleanup();
      stop();
      reject(new DOMException("Cancelled", "AbortError"));
    };
    cancels.add(cancelFn);
  });
}
function VocabMenu({ content, pageUrl, title, vocabCount, brief = false, className = "", onStatus }) {
  const [level, setLevel] = reactExports.useState(loadVocabLevel);
  const [open, setOpen] = reactExports.useState(false);
  const [at, setAt] = reactExports.useState({ left: 0, top: 0 });
  const [busy, setBusy] = reactExports.useState();
  const box = reactExports.useRef(null);
  const cancelsRef = reactExports.useRef(/* @__PURE__ */ new Set());
  const runIdRef = reactExports.useRef(0);
  useDismiss(open, box, () => setOpen(false));
  const cancelAll = () => {
    for (const fn of [...cancelsRef.current]) fn();
    cancelsRef.current.clear();
  };
  reactExports.useEffect(() => () => {
    runIdRef.current++;
    cancelAll();
  }, [pageUrl]);
  const pickLevel = (next) => {
    setLevel(next);
    saveVocabLevel(next);
  };
  const openMenu = (e) => {
    if (open) {
      setOpen(false);
      return;
    }
    const r = e.currentTarget.getBoundingClientRect();
    setAt({ left: Math.max(8, Math.min(r.left, document.documentElement.clientWidth - 288)), top: r.bottom + 4 });
    setOpen(true);
  };
  const stop = () => {
    runIdRef.current++;
    cancelAll();
    setBusy(void 0);
  };
  const run = async (targetLevel = level) => {
    const root = content.current;
    if (!root || !pageUrl || busy) return;
    setOpen(false);
    onStatus?.(void 0);
    const articleText = extractRootText(root);
    const chunks = splitArticleChunks(articleText);
    if (!chunks.length) {
      onStatus?.({ kind: "error", text: "正文内容为空，无法提取重点词汇。" });
      return;
    }
    const myRun = ++runIdRef.current;
    const aborted = () => runIdRef.current !== myRun;
    setBusy({ phase: "pick", chunk: 1, totalChunks: chunks.length, picked: 0 });
    try {
      const settings = await getSettings();
      if (aborted()) return;
      const explainPrompt = settings.actions.find((a) => a.id === "explain")?.prompt || DEFAULT_EXPLAIN_PROMPT;
      const concurrency = settings.provider === "ollama" ? 1 : 4;
      const candidates = [];
      const seen = /* @__PURE__ */ new Set();
      for (let i = 0; i < chunks.length; i++) {
        if (aborted()) return;
        let partial = "";
        setBusy({ phase: "pick", chunk: i + 1, totalChunks: chunks.length, picked: candidates.length });
        const messages = buildVocabPickMessages(chunks[i], {
          level: targetLevel,
          title,
          alreadyPicked: [...seen],
          chunkIndex: i,
          chunkCount: chunks.length
        });
        const full = await streamChatPromise(messages, cancelsRef.current, (delta) => {
          if (aborted()) return;
          partial += delta;
          const n = countStreamedVocab(partial);
          setBusy((prev) => prev?.phase === "pick" ? { ...prev, picked: candidates.length + n } : prev);
        });
        if (aborted()) return;
        for (const item of parseVocabPickResponse(full)) {
          const key2 = item.word.toLowerCase();
          if (seen.has(key2)) continue;
          seen.add(key2);
          candidates.push(item);
        }
      }
      if (aborted()) return;
      const located = locateVocabInText(articleText, candidates);
      if (!located.length) {
        onStatus?.({ kind: "error", text: "未能从当前文章匹配到重点词汇，可以切换为「轻松阅读」重试。" });
        return;
      }
      await editHighlights(pageUrl, (saved) => {
        clearVocabMarks(saved);
      });
      if (aborted()) return;
      const key = LOCAL_HL_PREFIX + pageUrl;
      const currentMarks = (await chrome.storage.local.get(key))[key] ?? {};
      const todo = located.filter((loc) => !currentMarks[loc.id]?.explain?.some((e) => e.action === EXPLAIN_ACTION));
      if (!todo.length) {
        onStatus?.({ kind: "info", text: "这些重点词汇你都已经手动解释过了。" });
        return;
      }
      let explainedCount = 0;
      setBusy({ phase: "explain", done: 0, total: todo.length });
      const { fatalError, failedCount } = await runWithConcurrency(
        todo,
        concurrency,
        async (loc) => {
          const msgs = buildWordExplainMessages(loc.mark.text, loc.context, explainPrompt);
          const answer = await streamChatPromise(msgs, cancelsRef.current);
          if (aborted()) return;
          if (answer.trim()) {
            await editHighlights(pageUrl, (saved) => {
              applyExplainedVocab(saved, [{ loc, explanation: answer }]);
            });
            explainedCount++;
            setBusy({ phase: "explain", done: explainedCount, total: todo.length });
          }
        },
        { isAborted: aborted, isFatal: isFatalAiError }
      );
      if (aborted()) return;
      if (fatalError) throw fatalError;
      if (explainedCount > 0) {
        onStatus?.({
          kind: "info",
          text: `已用「解释」标准标注 ${explainedCount} 个重点词汇（${VOCAB_LEVELS[targetLevel].label}）${failedCount ? `，${failedCount} 个跳过` : ""}，点击黄色虚线词即可查看。`
        });
      } else {
        onStatus?.({ kind: "error", text: "重点词汇解释生成失败，请稍后重试。" });
      }
    } catch (e) {
      if (aborted()) return;
      if (e instanceof DOMException && e.name === "AbortError") return;
      const msg = e instanceof Error ? e.message : String(e);
      onStatus?.({
        kind: "error",
        text: `重点词汇标注失败：${msg}`,
        openSettings: /API Key|设置页|401|404/.test(msg)
      });
    } finally {
      if (runIdRef.current === myRun) {
        cancelAll();
        setBusy(void 0);
      }
    }
  };
  const clear = async () => {
    setOpen(false);
    if (!pageUrl) return;
    let removed = 0;
    await editHighlights(pageUrl, (saved) => {
      removed = clearVocabMarks(saved);
    });
    if (removed > 0) onStatus?.({ kind: "info", text: `已清除 ${removed} 个重点词汇标注（手动高亮与笔记已保留）。` });
  };
  if (busy) {
    const label = busy.phase === "pick" ? brief ? `挑词…${busy.picked || ""}` : `挑选重点词${busy.totalChunks > 1 ? ` ${busy.chunk}/${busy.totalChunks}` : ""}${busy.picked ? `（${busy.picked}）` : ""}…` : brief ? `解释 ${busy.done}/${busy.total}` : `正在生成解释 ${busy.done}/${busy.total}…`;
    return /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "inline-flex flex-none items-center gap-1", "data-vocab-busy": true, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: `${className} opacity-85`, style: { color: "var(--link)" }, children: label }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", "data-vocab-stop": true, className, title: "停止生成（已标黄的词汇会保留）", onClick: stop, children: "停止" })
    ] });
  }
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { ref: box, className: "inline-flex flex-none items-center", "data-vocab-menu": true, children: [
    vocabCount > 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx(
      "button",
      {
        type: "button",
        "data-vocab-trigger": true,
        "aria-expanded": open,
        className,
        style: { borderColor: "color-mix(in srgb, rgb(180 83 9) 45%, var(--line))" },
        title: "已标注重点词汇：点击切换难度、重新提取或清除",
        onClick: openMenu,
        children: brief ? `✓ 词汇 ${vocabCount} ▾` : `✓ 重点词汇 ${vocabCount} ▾`
      }
    ) : /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          type: "button",
          "data-vocab-run": true,
          className: `${className} rounded-r-none border-r-0`,
          title: `一键标注英文重点词汇（当前难度：${VOCAB_LEVELS[level].label}；调用「解释」提示词逐词生成并虚线标黄）`,
          onClick: () => void run(level),
          children: brief ? "词汇" : "重点词汇"
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          type: "button",
          "data-vocab-caret": true,
          "aria-expanded": open,
          "aria-label": "选择重点词汇难度",
          className: `${className} rounded-l-none px-1.5`,
          title: "选择词汇难度",
          onClick: openMenu,
          children: "▾"
        }
      )
    ] }),
    open && /* @__PURE__ */ jsxRuntimeExports.jsxs(
      "div",
      {
        role: "dialog",
        "aria-label": "重点词汇设置",
        className: "fixed z-[60] w-[280px] rounded-lg border p-2.5 text-[13px] shadow-xl",
        style: { left: at.left, top: at.top, background: "var(--bg)", color: "var(--fg)", borderColor: "var(--line)" },
        children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mb-2 flex items-center justify-between", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "font-semibold", children: "英文重点词汇标注" }),
            vocabCount > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "muted text-[12px]", children: [
              "已标 ",
              vocabCount,
              " 词"
            ] })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "muted mb-2 text-[12px] leading-snug", children: "先挑出重点词汇，再按「解释」提示词逐词生成完整释义与词源并虚线标黄，点击即可查看。" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "space-y-1", children: VOCAB_LEVEL_ORDER.map((id) => {
            const info = VOCAB_LEVELS[id];
            const active = level === id;
            return /* @__PURE__ */ jsxRuntimeExports.jsxs(
              "button",
              {
                type: "button",
                "data-vocab-level": id,
                "aria-pressed": active,
                onClick: () => pickLevel(id),
                className: "block w-full rounded-md border px-2.5 py-1.5 text-left",
                style: {
                  borderColor: active ? "var(--link)" : "var(--line)",
                  background: active ? "color-mix(in srgb, var(--link) 10%, transparent)" : "transparent"
                },
                children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex items-center justify-between", children: [
                    /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "font-medium", style: active ? { color: "var(--link)" } : void 0, children: info.label }),
                    active && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--link)" }, children: "✓" })
                  ] }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "muted text-[11px]", children: info.desc })
                ]
              },
              id
            );
          }) }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mt-2.5 flex items-center gap-2", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx(
              "button",
              {
                type: "button",
                "data-vocab-start": true,
                className: "flex-1 rounded-md px-3 py-1.5 font-medium text-white",
                style: { background: "var(--link)" },
                onClick: () => void run(level),
                children: vocabCount > 0 ? "重新标注" : "开始标注"
              }
            ),
            vocabCount > 0 && /* @__PURE__ */ jsxRuntimeExports.jsx(
              "button",
              {
                type: "button",
                "data-vocab-clear": true,
                className: "chip rounded-md px-2.5 py-1.5 text-red-600",
                title: "仅清除自动生成的重点词汇标注，保留手动高亮和笔记",
                onClick: () => void clear(),
                children: "清除"
              }
            )
          ] })
        ]
      }
    )
  ] });
}
const OPEN_SAVED_KEY = "readerOpenSaved";
const SIDEBAR_MIN_VIEWPORT = 1100;
const SIDEBAR_MIN_EMBED = 900;
const BAR_FULL_LABELS = 940;
const BAR_ONE_ROW = 700;
const REFETCHING = "正在重新抓取…";
const isReadable = (url) => !!url && /^(https?|file):/.test(url);
const formatDay = (iso) => new Date(iso).toLocaleDateString("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit" });
function squashedOffset(root, range) {
  const before = document.createRange();
  before.setStart(root, 0);
  before.setEnd(range.startContainer, range.startOffset);
  return squash(before.toString()).length;
}
const params = new URLSearchParams(location.search);
const PARAM_SAVED = params.get("saved") ?? "";
const PARAM_URL = params.get("url") ?? "";
const PARAM_TITLE = params.get("title") ?? "";
const PARAM_NEW = params.get("new") === "1";
const PARAM_TAG = params.get("tag") ?? "";
const TAB_MODE = !!(PARAM_SAVED || PARAM_URL || PARAM_NEW);
const EMBED = params.get("embed") === "1";
function Reader() {
  const [prefs, setPrefs] = reactExports.useState(DEFAULT_PREFS);
  const [isNewNote, setIsNewNote] = reactExports.useState(PARAM_NEW);
  const [view, setView] = reactExports.useState(() => PARAM_NEW ? { kind: "ready", title: "", html: "<p><br></p>", byline: "", siteName: NOTE_SITE_NAME, url: "" } : { kind: "loading" });
  const [savedId, setSavedId] = reactExports.useState(PARAM_SAVED || void 0);
  const [marks, setMarks] = reactExports.useState([]);
  const [editing, setEditing] = reactExports.useState();
  const content = reactExports.useRef(null);
  const loadSeq = reactExports.useRef(0);
  const tabIdRef = reactExports.useRef();
  const savedRef = reactExports.useRef();
  const refreshRef = reactExports.useRef(() => {
  });
  const painted = reactExports.useRef(/* @__PURE__ */ new Map());
  const [paintRev, setPaintRev] = reactExports.useState(0);
  const [vw, setVw] = reactExports.useState(window.innerWidth);
  const [bars, setBars] = reactExports.useState({ top: 45, bottom: 0 });
  const topBar = reactExports.useRef(null);
  const toc = useArticleToc(content, view.kind === "ready" ? view.html : "");
  const [tabPick, setTabPick] = reactExports.useState();
  const [tocOpen, setTocOpen] = reactExports.useState(false);
  const notesTab = toc.entries.length ? tabPick ?? (toc.fromBook ? "toc" : "marks") : "marks";
  reactExports.useEffect(() => {
    const f = (e) => {
      if (!editingRef.current || !content.current?.contains(e.target)) jumpToBookAnchor(e, topBar.current?.getBoundingClientRect().bottom ?? 0);
    };
    document.addEventListener("click", f);
    return () => document.removeEventListener("click", f);
  }, []);
  const marksRef = reactExports.useRef(marks);
  marksRef.current = marks;
  reactExports.useEffect(() => {
    void loadPrefs().then(setPrefs);
    return onPrefsChanged(setPrefs);
  }, []);
  const updatePrefs = (patch) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    void savePrefs(next);
  };
  const load = reactExports.useCallback(async (tab) => {
    if (savedRef.current) return;
    const seq = ++loadSeq.current;
    tabIdRef.current = tab?.id;
    if (tab?.id == null || !isReadable(tab.url)) {
      setView({ kind: "error", message: "这个页面不支持阅读模式（浏览器内置页、扩展商店等）。" });
      return;
    }
    setView({ kind: "loading" });
    let res;
    try {
      res = await chrome.tabs.sendMessage(tab.id, { type: "EXTRACT_ARTICLE" }, { frameId: 0 });
    } catch {
      res = { ok: false, error: "无法读取此页面。如果扩展是刚安装或刚更新的，请先刷新这个网页。" };
    }
    if (seq !== loadSeq.current || savedRef.current) return;
    if (!res?.ok || !res.content) {
      setView({ kind: "error", message: res?.error || "未能识别出正文。" });
      return;
    }
    setView({
      kind: "ready",
      title: res.title || tab.title || "",
      html: sanitize(res.content),
      byline: res.byline || "",
      siteName: res.siteName || "",
      url: res.url || tab.url || ""
    });
    window.scrollTo({ top: 0 });
  }, []);
  const openSaved = reactExports.useCallback(async (id) => {
    savedRef.current = id;
    setSavedId(id);
    ++loadSeq.current;
    if (!id) return refreshRef.current();
    setView({ kind: "loading" });
    const a = await getArticle(id).catch(() => void 0);
    if (savedRef.current !== id) return;
    setEditText(void 0);
    if (!a) {
      setView({ kind: "error", message: "这篇保存的正文在本机缓存里找不到了。" });
      return;
    }
    setView({ kind: "ready", title: a.title, html: sanitize(a.content), byline: a.byline, siteName: a.siteName, url: a.url, savedAt: a.savedAt });
    window.scrollTo({ top: 0 });
  }, []);
  reactExports.useEffect(() => {
    if (!TAB_MODE) return;
    if (PARAM_NEW) {
      document.title = "新建笔记 - MarkRead";
      return;
    }
    let alive = true;
    void (async () => {
      try {
        if (PARAM_SAVED) {
          setView({ kind: "loading" });
          let a = await getArticle(PARAM_SAVED);
          if (!a) {
            setView({ kind: "loading", message: "正在从 Google Drive 读取正文…" });
            const got = await chrome.runtime.sendMessage({ type: "PAGE_DOWNLOAD", id: PARAM_SAVED }).catch(() => void 0);
            if (got?.ok) a = await getArticle(PARAM_SAVED);
          }
          if (!alive) return;
          if (a) {
            document.title = a.title;
            return setView({ kind: "ready", title: a.title, html: sanitize(a.content), byline: a.byline, siteName: a.siteName, url: a.url, savedAt: a.savedAt });
          }
          const rec = (await chrome.storage.local.get("savedPages")).savedPages?.find((x) => x.id === PARAM_SAVED);
          if (!rec?.url) return setView({ kind: "error", message: "找不到这篇保存的正文。" });
          setView({ kind: "loading", message: "正在从原网页提取正文…" });
          try {
            const r = await fetchRemoteArticle(rec.url, rec.title);
            if (!alive) return;
            document.title = r.title;
            setView({ kind: "ready", title: r.title, html: sanitize(r.content), byline: r.byline, siteName: r.siteName, url: r.url, remote: true });
          } catch (e) {
            if (alive) setView({ kind: "error", message: `未能读取正文：${e instanceof Error ? e.message : String(e)}`, url: rec.url });
          }
        } else {
          setView({ kind: "loading", message: "正在从原网页提取正文…" });
          const a = await fetchRemoteArticle(PARAM_URL, PARAM_TITLE);
          if (!alive) return;
          document.title = a.title;
          setView({ kind: "ready", title: a.title, html: sanitize(a.content), byline: a.byline, siteName: a.siteName, url: a.url, remote: true });
        }
      } catch (e) {
        if (alive) setView({ kind: "error", message: `未能读取正文：${e instanceof Error ? e.message : String(e)}`, url: PARAM_URL || void 0 });
      }
    })();
    return () => {
      alive = false;
    };
  }, []);
  reactExports.useEffect(() => {
    if (TAB_MODE) return;
    void chrome.storage.session.get(OPEN_SAVED_KEY).then((d) => d[OPEN_SAVED_KEY] && void openSaved(d[OPEN_SAVED_KEY]));
    const listener = (changes, area) => {
      if (area === "session" && changes[OPEN_SAVED_KEY]) void openSaved(changes[OPEN_SAVED_KEY].newValue);
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, [openSaved]);
  const backToLive = () => {
    void chrome.storage.session.remove(OPEN_SAVED_KEY);
    void openSaved(void 0);
  };
  reactExports.useEffect(() => {
    if (TAB_MODE) return;
    let windowId;
    const refresh = async () => {
      const [tab] = await chrome.tabs.query({ active: true, windowId });
      void load(tab);
    };
    refreshRef.current = () => void refresh();
    const onActivated = (info) => {
      if (info.windowId === windowId) void refresh();
    };
    const onUpdated = (id, change, tab) => {
      if (savedRef.current) return;
      if (tab.active && tab.windowId === windowId && change.status === "complete") void load(tab);
      else if (id === tabIdRef.current && change.url) setView({ kind: "loading" });
    };
    void chrome.windows.getCurrent().then((w) => {
      windowId = w.id;
      void refresh();
    });
    chrome.tabs.onActivated.addListener(onActivated);
    chrome.tabs.onUpdated.addListener(onUpdated);
    return () => {
      chrome.tabs.onActivated.removeListener(onActivated);
      chrome.tabs.onUpdated.removeListener(onUpdated);
    };
  }, [load]);
  const pageUrl = view.kind === "ready" ? view.url.split("#")[0] : "";
  reactExports.useEffect(() => {
    if (!pageUrl) return setMarks([]);
    const key = LOCAL_HL_PREFIX + pageUrl;
    const show = (record) => setMarks(Object.entries(record ?? {}).map(([id, m]) => ({ id, text: m.text, prefix: m.prefix, note: m.note, explain: m.explain, autoVocab: m.autoVocab })));
    void chrome.storage.local.get(key).then((d) => show(d[key]));
    const listener = (changes, area) => {
      if (area === "local" && changes[key]) show(changes[key].newValue);
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, [pageUrl]);
  const html = view.kind === "ready" ? view.html : "";
  const archiveId = savedId || PARAM_SAVED || "";
  const { page, pages } = useSavedPage(archiveId);
  const [refetching, setRefetching] = reactExports.useState();
  const refetch = async () => {
    if (!archiveId || refetching === REFETCHING) return;
    if (page?.edited && !confirm(REFETCH_EDITED)) return;
    setRefetching(REFETCHING);
    const res = await chrome.runtime.sendMessage({ type: "PAGE_REFETCH", id: archiveId }).catch((e) => ({ ok: false, error: String(e) }));
    if (res?.ok) location.reload();
    else setRefetching(`重新抓取失败：${res?.error ?? "后台没有响应"}`);
  };
  const [editText, setEditText] = reactExports.useState(() => PARAM_NEW ? { dirty: false } : void 0);
  const isEditing = !!editText;
  const editingRef = reactExports.useRef(false);
  editingRef.current = isEditing;
  const titleEl = reactExports.useRef(null);
  const saveText = reactExports.useRef(() => {
  });
  const showText = async (change) => {
    if (view.kind !== "ready") return;
    const y = window.scrollY;
    setEditText(void 0);
    setView({ kind: "loading" });
    await new Promise((r) => setTimeout(r));
    setView({ ...view, ...change });
    setTimeout(() => window.scrollTo({ top: y }));
  };
  saveText.current = () => void (async () => {
    const root = content.current;
    if (!root || view.kind !== "ready" || !editText || editText.busy) return;
    if (isNewNote) {
      const html2 = editedHtml(root);
      const typedTitle = titleEl.current?.textContent?.replace(/\s+/g, " ").trim() ?? "";
      if (isEmptyHtml(html2) && !typedTitle) {
        setEditText({ dirty: editText.dirty, error: "笔记内容是空的，没有保存" });
        return;
      }
      setEditText({ dirty: true, busy: true });
      try {
        const clean = isEmptyHtml(html2) ? "" : html2;
        const entry = await createNote({ title: typedTitle, content: clean, tags: PARAM_TAG ? [PARAM_TAG] : void 0 });
        if (EMBED) {
          setEditText(void 0);
          setIsNewNote(false);
          window.parent.postMessage({ source: "markread-reader", type: "note-created", id: entry.id }, location.origin);
        } else {
          history.replaceState(null, "", `?saved=${encodeURIComponent(entry.id)}`);
          setSavedId(entry.id);
          setIsNewNote(false);
          document.title = entry.title;
          await showText({ title: entry.title, html: clean, url: entry.url, savedAt: entry.savedAt });
        }
      } catch (e) {
        setEditText({ dirty: true, error: `没有保存：${e instanceof Error ? e.message : String(e)}` });
      }
      return;
    }
    if (!archiveId) return;
    if (!editText.dirty) return setEditText(void 0);
    setEditText({ dirty: true, busy: true });
    try {
      const html2 = editedHtml(root);
      const title = titleEl.current?.textContent?.replace(/\s+/g, " ").trim() || view.title;
      if (isEmptyHtml(html2) && !(isNoteEntry(view) && title)) throw new Error("正文是空的，没有保存");
      const clean = isEmptyHtml(html2) ? "" : html2;
      const art = await getArticle(archiveId);
      if (!art) throw new Error("这台电脑上找不到这篇的正文");
      await putArticle({ ...art, title, content: clean });
      await editPages((l) => l.map((p) => p.id === archiveId ? { ...p, title, edited: true, size: new Blob([clean]).size, pending: true, uploadError: void 0, updatedAt: Date.now() } : p));
      if (TAB_MODE) document.title = title;
      await showText({ title, html: clean });
      void chrome.runtime.sendMessage({ type: "DRIVE_SYNC_NOW" }).catch(() => {
      });
    } catch (e) {
      setEditText({ dirty: true, error: `没有保存：${e instanceof Error ? e.message : String(e)}` });
    }
  })();
  const cancelEdit = () => {
    if (isNewNote) {
      if (editText?.dirty && !confirm("放弃这篇还没保存的笔记？")) return;
      setEditText(void 0);
      if (EMBED) window.parent.postMessage({ source: "markread-reader", type: "cancel-new-note" }, location.origin);
      else {
        setIsNewNote(false);
        setView({ kind: "error", message: "已取消新建笔记。" });
        window.close();
      }
      return;
    }
    if (!editText?.dirty) setEditText(void 0);
    else if (confirm("放弃这次的改动？")) void showText({});
  };
  reactExports.useEffect(() => {
    if (!isEditing || !content.current || !titleEl.current) return;
    return startEditing(
      content.current,
      titleEl.current,
      () => setEditText((e) => e && (e.dirty && !e.error ? e : { dirty: true })),
      () => saveText.current(),
      true,
      (msg) => setEditText((e) => e ? { ...e, error: msg } : e)
    );
  }, [isEditing]);
  const canEdit = !!page && view.kind === "ready" && !view.remote && !isEditing;
  reactExports.useEffect(() => {
    if (!canEdit) return;
    const start = () => setEditText({ dirty: false });
    const onMessage = (e) => {
      if (e.origin === location.origin && e.data?.source === "markread-list" && e.data.type === "edit") {
        window.focus();
        start();
      }
    };
    const off = onPlainKey("E", start);
    window.addEventListener("message", onMessage);
    return () => {
      off();
      window.removeEventListener("message", onMessage);
    };
  }, [canEdit]);
  const unsaved = !!editText?.dirty;
  reactExports.useEffect(() => {
    if (!unsaved) return;
    const tell = (on) => {
      if (EMBED) window.parent.postMessage({ source: "markread-reader", type: "unsaved", on }, location.origin);
    };
    const ask = (e) => e.preventDefault();
    tell(true);
    window.addEventListener("beforeunload", ask);
    return () => {
      tell(false);
      window.removeEventListener("beforeunload", ask);
    };
  }, [unsaved]);
  const onDeleted = () => {
    if (EMBED) return;
    if (TAB_MODE) setView({ kind: "error", message: "已删除，可以关闭这个页面了。" });
    else backToLive();
  };
  const readKey = view.kind === "ready" ? posKey(savedId || PARAM_SAVED || void 0, view.url) : "";
  const [resumed, setResumed] = reactExports.useState();
  reactExports.useEffect(() => {
    setResumed(void 0);
    if (!readKey || !html) return;
    let restoring = true;
    let userMoved = false;
    let timer;
    const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight;
    const save = () => {
      const max = maxScroll();
      if (max <= 0 || restoring) return;
      const ratio = Math.min(1, Math.max(0, window.scrollY / max));
      void chrome.storage.local.set({ [readKey]: { ratio, at: Date.now() } });
    };
    const onScroll = () => {
      if (restoring) return;
      clearTimeout(timer);
      timer = window.setTimeout(save, 400);
    };
    const onUser = () => {
      userMoved = true;
      restoring = false;
    };
    const apply = (ratio) => window.scrollTo({ top: ratio * Math.max(0, maxScroll()) });
    const timers = [];
    void chrome.storage.local.get(readKey).then((d) => {
      const p = d[readKey];
      if (p && p.ratio > 0.01 && p.ratio < READ_DONE) {
        apply(p.ratio);
        setResumed(p.ratio);
        for (const ms of [400, 1200, 2500]) timers.push(window.setTimeout(() => {
          if (!userMoved) apply(p.ratio);
        }, ms));
        timers.push(window.setTimeout(() => {
          restoring = false;
        }, 2600));
        timers.push(window.setTimeout(() => setResumed(void 0), 6e3));
      } else restoring = false;
    });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", save);
    const userEvents = ["wheel", "keydown", "pointerdown", "touchstart"];
    for (const ev of userEvents) window.addEventListener(ev, onUser, { passive: true });
    return () => {
      save();
      clearTimeout(timer);
      timers.forEach(clearTimeout);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", save);
      for (const ev of userEvents) window.removeEventListener(ev, onUser);
    };
  }, [readKey, html]);
  reactExports.useEffect(() => {
    if (typeof Highlight !== "function" || !CSS.highlights) return;
    const ink = new Highlight();
    const root = content.current;
    painted.current = /* @__PURE__ */ new Map();
    if (root && marks.length) {
      const index = new TextIndex(root);
      for (const m of marks) {
        const range = index.find(m.text, m.prefix);
        if (range) {
          ink.add(range);
          painted.current.set(m.id, range);
        }
      }
    }
    const noteInk = new Highlight();
    for (const m of marks) {
      const r = painted.current.get(m.id);
      if (r && (m.note || m.explain?.length)) noteInk.add(r);
    }
    CSS.highlights.set("reader-mark", ink);
    CSS.highlights.set("reader-mark-note", noteInk);
    setPaintRev((n) => n + 1);
    return () => {
      CSS.highlights.delete("reader-mark");
      CSS.highlights.delete("reader-mark-note");
    };
  }, [marks, html]);
  const writeMarks = (edit) => editHighlights(pageUrl, edit);
  const highlightRef = reactExports.useRef(() => void 0);
  highlightRef.current = (range) => {
    const root = content.current;
    if (!root || !pageUrl) return void 0;
    if (!root.contains(range.commonAncestorContainer)) return void 0;
    const text = range.toString();
    if (!text.trim()) return void 0;
    const inside = [...painted.current].filter(([, r]) => r.compareBoundaryPoints(Range.START_TO_START, range) <= 0 && r.compareBoundaryPoints(Range.END_TO_END, range) >= 0);
    const before = document.createRange();
    before.setStart(root, 0);
    before.setEnd(range.startContainer, range.startOffset);
    const prefix = before.toString().slice(-80);
    const live = !savedRef.current ? tabIdRef.current : void 0;
    const newMark = () => {
      const start = { path: [-1], offset: squashedOffset(root, range) };
      const end = { path: [-1], offset: start.offset + squash(text).length };
      return { id: JSON.stringify([start, end]), mark: { start, end, text, prefix } };
    };
    const flat = (s) => (s ?? "").replace(/\s+/g, " ").trim();
    const exactHit = inside.find(([id]) => flat(marksRef.current.find((m) => m.id === id)?.text) === flat(text));
    const existingId = exactHit?.[0] ?? inside[0]?.[0];
    const targetOf = (saved) => {
      let target = existingId ? saved[existingId] : void 0;
      if (!target) {
        const m = newMark();
        target = saved[m.id] ??= m.mark;
      }
      return target;
    };
    const setNote = (note) => writeMarks((saved) => {
      const target = targetOf(saved);
      if (note) target.note = note.slice(0, NOTE_MAX);
      else delete target.note;
    });
    const known = marksRef.current.find((m) => m.id === existingId);
    const exactId = exactHit?.[0];
    const explainTarget = (saved) => {
      if (exactId && saved[exactId]) return saved[exactId];
      const m = newMark();
      return saved[m.id] ??= m.mark;
    };
    const addExplain = (entry) => writeMarks((saved) => {
      const t = explainTarget(saved);
      t.explain = pushExplain(t.explain, entry);
    });
    const removeExplain = (match) => writeMarks((saved) => {
      const id = exactId ?? newMark().id;
      const target = saved[id];
      if (!target) return;
      const left = dropExplain(target.explain, match);
      if (left) target.explain = left;
      else delete target.explain;
      if (!exactId && !target.note && !target.explain) delete saved[id];
    });
    const explains = exactId ? known?.explain : marksRef.current.find((m) => m.id === newMark().id)?.explain;
    if (inside.length) {
      const toRemove = exactHit ? [exactHit] : inside;
      return {
        label: "取消高亮",
        apply: async () => {
          await writeMarks((saved) => {
            for (const [id] of toRemove) delete saved[id];
          });
        },
        note: known?.note,
        setNote,
        addExplain,
        removeExplain,
        explains
      };
    }
    return {
      label: "高亮",
      setNote,
      addExplain,
      removeExplain,
      explains,
      apply: async () => {
        if (live != null) {
          let res;
          try {
            res = await chrome.tabs.sendMessage(live, { type: "HIGHLIGHT_TEXT", text, prefix }, { frameId: 0 });
          } catch {
          }
          if (res?.ok) return;
        }
        const m = newMark();
        await writeMarks((saved) => {
          saved[m.id] = m.mark;
        });
      }
    };
  };
  const getHighlightAction = reactExports.useCallback((range) => highlightRef.current(range), []);
  const sourceRef = reactExports.useRef({ url: "", title: "" });
  sourceRef.current = view.kind === "ready" ? { url: view.url, title: view.title } : { url: "", title: "" };
  const getMarkAtPoint = reactExports.useCallback((x, y) => {
    if (editingRef.current) return;
    const hit = rangeAtPoint(painted.current, x, y);
    const act = hit && highlightRef.current(hit[1]);
    return act ? { ...act, range: hit[1] } : void 0;
  }, []);
  const acceptRange = reactExports.useCallback((range) => {
    const node = range.commonAncestorContainer;
    if (content.current?.contains(node)) return !editingRef.current;
    const el = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    return !!el?.closest("[data-notes]");
  }, []);
  reactExports.useEffect(() => mountToolbar({ getHighlightAction, acceptRange, getMarkAtPoint, getSource: () => sourceRef.current }), [getHighlightAction, acceptRange, getMarkAtPoint]);
  const unmark = async (id) => {
    if (pageUrl) await editHighlights(pageUrl, (saved) => {
      delete saved[id];
    });
  };
  const saveNote = async (id, draft) => {
    await writeMarks((saved) => {
      if (!saved[id]) return;
      if (draft.trim()) saved[id].note = draft.trim().slice(0, NOTE_MAX);
      else delete saved[id].note;
    });
    setEditing(void 0);
  };
  const showBack = !TAB_MODE && !!savedId;
  const isEnglish = reactExports.useMemo(() => html && !isNewNote ? isEnglishArticle(html.replace(/<[^>]+>/g, " ")) : false, [html, isNewNote]);
  const vocabCount = reactExports.useMemo(() => countVocabMarks(marks), [marks]);
  const [vocabNotice, setVocabNotice] = reactExports.useState();
  reactExports.useEffect(() => {
    setVocabNotice(void 0);
  }, [pageUrl]);
  reactExports.useEffect(() => {
    if (vocabNotice?.kind !== "info") return;
    const t = window.setTimeout(() => setVocabNotice(void 0), 5e3);
    return () => clearTimeout(t);
  }, [vocabNotice]);
  reactExports.useEffect(() => {
    const onResize = () => setVw(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  reactExports.useLayoutEffect(() => {
    const top = topBar.current?.offsetHeight ?? 0;
    setBars((b) => b.top === top ? b : { ...b, top });
  });
  const sidebarFits = TAB_MODE && !isNewNote && vw >= (EMBED ? SIDEBAR_MIN_EMBED : SIDEBAR_MIN_VIEWPORT) && view.kind === "ready";
  const sidebarVisible = sidebarFits && prefs.sidebar;
  const notesMax = Math.max(NOTES_WIDTH.min, Math.min(NOTES_WIDTH.max, vw - 420));
  const notesWidth = Math.min(prefs.notesWidth, notesMax);
  const flashMark = (id) => {
    const r = painted.current.get(id);
    if (!r) return;
    (r.startContainer.parentElement ?? content.current)?.scrollIntoView({ block: "center", behavior: "smooth" });
    CSS.highlights.set("reader-mark-flash", new Highlight(r));
    window.setTimeout(() => CSS.highlights.delete("reader-mark-flash"), 2500);
  };
  const orderedMarks = [...marks].sort((a, b) => {
    const ra = painted.current.get(a.id);
    const rb = painted.current.get(b.id);
    if (ra && rb) {
      try {
        return ra.compareBoundaryPoints(Range.START_TO_START, rb);
      } catch {
        return 0;
      }
    }
    return ra ? -1 : rb ? 1 : 0;
  });
  const markItem = (m, side) => /* @__PURE__ */ jsxRuntimeExports.jsxs("li", { "data-mark": m.id, className: "mb-3", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex items-start gap-1", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "div",
        {
          role: "button",
          tabIndex: 0,
          className: `min-w-0 flex-1 cursor-pointer rounded px-1 text-left ${side ? "line-clamp-3 hover:brightness-95" : ""}`,
          style: { background: "rgba(250, 204, 21, .28)" },
          title: "点击定位到这条高亮；也可以选中文字查词、解释",
          onClick: () => {
            if (window.getSelection()?.isCollapsed !== false) flashMark(m.id);
          },
          onKeyDown: (e) => {
            if (e.key === "Enter") flashMark(m.id);
          },
          children: m.text
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          className: "muted px-1 hover:text-[var(--link)]",
          title: "编辑笔记",
          "aria-label": "编辑笔记",
          onClick: () => setEditing({ id: m.id, draft: m.note ?? "" }),
          children: "✎"
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          className: "muted px-1 hover:text-red-600",
          title: "删除这条高亮",
          "aria-label": "删除这条高亮",
          onClick: () => void unmark(m.id),
          children: "✕"
        }
      )
    ] }),
    editing?.id === m.id ? /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mt-1", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "textarea",
        {
          className: "w-full rounded border p-1.5 text-[.95em]",
          rows: 3,
          maxLength: NOTE_MAX,
          autoFocus: true,
          style: { background: "var(--panel)", borderColor: "var(--line)" },
          value: editing.draft,
          onChange: (e) => setEditing({ id: m.id, draft: e.target.value }),
          onKeyDown: (e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void saveNote(m.id, editing.draft);
            else if (e.key === "Escape") setEditing(void 0);
          }
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mt-1 flex gap-2", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "chip rounded px-2 py-0.5", onClick: () => void saveNote(m.id, editing.draft), children: "保存" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "chip rounded px-2 py-0.5", onClick: () => setEditing(void 0), children: "取消" })
      ] })
    ] }) : m.note && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "note-text muted mt-0.5 whitespace-pre-wrap border-l-2 pl-2", style: { borderColor: "var(--line)" }, children: m.note }),
    m.explain?.map((e, i) => /* @__PURE__ */ jsxRuntimeExports.jsxs("details", { open: true, className: "explain-item group mt-1", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("summary", { className: "muted cursor-pointer", children: [
        e.action,
        /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "group-open:hidden", children: [
          " · ",
          (e.text ?? "").replace(/\s+/g, " ").slice(0, 40),
          "…"
        ] }),
        " ",
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "group-open:hidden", style: { color: "var(--link)" }, children: "展开" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "hidden group-open:inline", style: { color: "var(--link)" }, children: "收起" })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(Markdown, { text: e.text }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "muted text-[.9em] hover:text-red-600", onClick: () => void writeMarks((saved) => {
        saved[m.id]?.explain?.splice(i, 1);
        if (saved[m.id] && !saved[m.id].explain?.length) delete saved[m.id].explain;
      }), children: "删除这条解释" })
    ] }, i))
  ] }, m.id);
  const openOptions = () => void chrome.runtime.sendMessage({ type: "OPEN_OPTIONS" });
  const openManager = () => openSavedPages();
  const tocList = toc.fromBook && page && view.kind === "ready" ? /* @__PURE__ */ jsxRuntimeExports.jsx(BookToc, { entries: toc.entries, offsetTop: bars.top, content, onSave: async (articles) => {
    const within = (r, m) => r.compareBoundaryPoints(Range.START_TO_START, m) <= 0 && r.compareBoundaryPoints(Range.END_TO_END, m) >= 0;
    const { ids, updated, kept } = await savePieces(archiveId, { title: view.title, byline: view.byline, url: view.url }, articles.map(({ range, ...a }) => ({
      ...a,
      marks: [...painted.current].filter(([, m]) => within(range, m)).map(([id]) => id)
    })));
    return {
      text: `已存成 ${ids.length} 篇，在 Inbox 里${updated ? `（其中 ${updated} 篇以前存过，已更新）` : ""}${kept ? `（其中 ${kept} 篇你编辑过正文，保留没动）` : ""}。`,
      open: () => {
        if (EMBED) window.parent.postMessage({ source: "markread-settings", type: "open-page", id: ids[0] }, location.origin);
        else window.open(chrome.runtime.getURL(`reader/index.html?saved=${encodeURIComponent(ids[0])}`));
      }
    };
  } }) : /* @__PURE__ */ jsxRuntimeExports.jsx(ArticleTocList, { entries: toc.entries, offsetTop: bars.top });
  const brief = EMBED && vw < BAR_FULL_LABELS;
  const twoRows = EMBED && vw < BAR_ONE_ROW;
  const chip = "chip flex-none whitespace-nowrap rounded-md px-2 py-0.5";
  const when = view.kind === "ready" && view.savedAt ? formatDay(view.savedAt) : "";
  const shown = view.kind === "ready" ? view : void 0;
  const original = shown?.url || page?.url || "";
  const isWeb = /^https?:/i.test(original);
  const editButton = /* @__PURE__ */ jsxRuntimeExports.jsx("button", { "data-edit": true, className: chip, disabled: !canEdit, title: "编辑（按 E）：改正文和标题，删掉多余的段落、图片", onClick: () => setEditText({ dirty: false }), children: brief ? "编辑" : "✎ 编辑" });
  const articleActions = (page || shown && (savedId || TAB_MODE)) && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
    page ? /* @__PURE__ */ jsxRuntimeExports.jsx(
      PageActions,
      {
        page,
        pages,
        brief,
        className: chip,
        onDeleted,
        lead: editButton,
        original: isWeb ? original : void 0,
        refetch: isWeb ? { run: () => void refetch(), busy: refetching === REFETCHING } : void 0
      },
      page.id
    ) : isWeb && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { "data-original": true, className: chip, title: "打开原网页", onClick: () => void chrome.tabs.create({ url: original }), children: "打开原网页" }),
    shown && !(EMBED && vw < 560) && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { "data-saved-at": true, className: "muted flex-none whitespace-nowrap", title: shown.remote ? "已从原网页提取 · 已缓存" : `已保存${when && ` · ${when}`}`, children: shown.remote ? brief ? "已缓存" : "已从原网页提取 · 已缓存" : brief ? when.slice(5) || "已保存" : `已保存${when && ` · ${when}`}` })
  ] });
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "reader flex min-h-screen flex-col", "data-theme": prefs.theme, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { ref: topBar, className: `bar sticky top-0 z-20 flex flex-none items-center border-b py-1.5 text-[13px] ${EMBED ? `gap-2 px-4 ${twoRows ? "flex-wrap" : ""}` : "flex-wrap gap-2 px-3"}`, children: editText && view.kind === "ready" ? /* @__PURE__ */ jsxRuntimeExports.jsx(
      EditBar,
      {
        root: () => content.current,
        dirty: editText.dirty,
        busy: !!editText.busy,
        error: editText.error,
        heading: isNewNote ? "✎ 新建笔记" : void 0,
        hint: isNewNote ? "输入文字，可直接 Ctrl+V 粘贴截图或拖入图片" : void 0,
        onImageError: (msg) => setEditText((e) => e ? { ...e, error: msg } : e),
        onSave: () => saveText.current(),
        onCancel: cancelEdit
      }
    ) : /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
      EMBED && (shown || page) && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: `flex min-w-0 items-center gap-2 ${twoRows ? "basis-full" : ""}`, "data-reading-title": true, title: shown?.title ?? page?.title, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "h-3.5 w-1 flex-none rounded-full", style: { background: "var(--link)" }, "aria-hidden": true }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "min-w-0 truncate font-medium", style: { color: "var(--link)" }, children: shown?.title ?? page?.title })
        ] }),
        articleActions
      ] }),
      EMBED && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "flex-1" }),
      shown && !isNewNote && !!pageUrl && (isEnglish || vocabCount > 0) && /* @__PURE__ */ jsxRuntimeExports.jsx(
        VocabMenu,
        {
          content,
          pageUrl,
          title: shown.title,
          vocabCount,
          brief,
          className: chip,
          onStatus: setVocabNotice
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx(NewNoteButton, { brief, className: chip }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(ReadingControls, { prefs, onChange: updatePrefs, width: TAB_MODE && vw >= 560, sidebar: sidebarFits, className: chip }),
      !EMBED && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: openOptions, className: "chip rounded-lg px-2 py-1 text-[15px] leading-none", title: "设置", "aria-label": "设置", children: "⚙" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: openManager, className: "chip flex-none rounded-lg px-2.5 py-1 text-[13px]", children: "管理" })
      ] })
    ] }) }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex flex-1 items-start", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "min-w-0 flex-1 px-5 py-6", children: [
        refetching && refetching !== REFETCHING && /* @__PURE__ */ jsxRuntimeExports.jsx("p", { role: "status", className: "mb-3 text-center text-[13px] text-red-600", children: refetching }),
        vocabNotice && /* @__PURE__ */ jsxRuntimeExports.jsxs(
          "div",
          {
            role: "status",
            className: `mx-auto mb-3 flex max-w-2xl items-center justify-center gap-2 rounded-lg border px-3 py-1.5 text-[13px] ${vocabNotice.kind === "error" ? "text-red-600" : ""}`,
            style: { borderColor: "var(--line)", background: "var(--panel)" },
            children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: vocabNotice.text }),
              vocabNotice.openSettings && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", className: "underline", style: { color: "var(--link)" }, onClick: openOptions, children: "去设置" }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", className: "muted px-1", "aria-label": "关闭提示", onClick: () => setVocabNotice(void 0), children: "✕" })
            ]
          }
        ),
        view.kind === "loading" && /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "muted py-16 text-center text-sm", children: view.message ?? "正在提取正文…" }),
        view.kind === "error" && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "py-16 text-center text-sm leading-relaxed", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "muted", children: view.message }),
          /^https?:/i.test(view.url ?? "") && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "chip mt-4 rounded-lg px-3 py-2", onClick: () => void chrome.tabs.create({ url: view.url }), children: "打开原网页" })
        ] }),
        view.kind === "ready" && /* @__PURE__ */ jsxRuntimeExports.jsxs(
          "article",
          {
            className: "reader-article mx-auto",
            "data-font": prefs.font,
            style: { fontSize: prefs.size, maxWidth: TAB_MODE ? WIDTHS[prefs.width].max : 680 },
            children: [
              !EMBED && !isEditing && articleActions && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "muted mb-3 flex flex-wrap items-center gap-2 text-[.78em]", children: [
                articleActions,
                showBack && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "chip rounded-md px-2 py-0.5", onClick: backToLive, children: "返回当前网页" })
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsx(
                "h1",
                {
                  ref: titleEl,
                  contentEditable: isEditing || void 0,
                  suppressContentEditableWarning: true,
                  "data-placeholder": isEditing ? isNewNote ? "笔记标题（可选，留空自动取首行）" : "文章标题" : void 0,
                  children: view.title
                }
              ),
              /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "muted", style: { fontSize: ".8em", margin: "0 0 1.6em" }, children: [view.byline, view.siteName].filter(Boolean).join(" · ") }),
              /* @__PURE__ */ jsxRuntimeExports.jsx(
                "div",
                {
                  ref: content,
                  "data-article-text": true,
                  "data-new-note": isNewNote ? "true" : void 0,
                  "data-placeholder": isEditing ? "写点什么… 支持 Ctrl+V 粘贴截图或拖入图片" : void 0,
                  contentEditable: isEditing || void 0,
                  suppressContentEditableWarning: true,
                  spellCheck: false,
                  dangerouslySetInnerHTML: { __html: view.html }
                }
              ),
              /* @__PURE__ */ jsxRuntimeExports.jsx("style", { children: MARKDOWN_CSS }),
              marks.length > 0 && !sidebarVisible && /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "mt-10 border-t pt-4", "data-notes": true, style: { borderColor: "var(--line)", fontSize: ".88em" }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsxs("h2", { style: { marginTop: 0 }, children: [
                  "本页高亮（",
                  marks.length,
                  "）"
                ] }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("ul", { children: orderedMarks.map((m) => markItem(m, false)) })
              ] }),
              !isEditing && /* @__PURE__ */ jsxRuntimeExports.jsx(ReadingProgress, { content, offsetTop: bars.top })
            ]
          }
        )
      ] }),
      sidebarVisible && /* @__PURE__ */ jsxRuntimeExports.jsxs(
        "aside",
        {
          className: "reader-notes sticky flex-none border-l",
          "data-notes": true,
          style: { top: bars.top, height: `calc(100vh - ${bars.top + bars.bottom}px)`, width: notesWidth, borderColor: "var(--line)", fontSize: 14 },
          children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx(
              ResizeHandle,
              {
                edge: "left",
                width: notesWidth,
                min: NOTES_WIDTH.min,
                max: notesMax,
                defaultWidth: DEFAULT_PREFS.notesWidth,
                onChange: (w) => setPrefs((p) => ({ ...p, notesWidth: w })),
                onCommit: (w) => setPrefs((p) => {
                  const next = { ...p, notesWidth: w };
                  void savePrefs(next);
                  return next;
                })
              }
            ),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "h-full overflow-y-auto px-4 py-4", children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mb-3 flex items-center gap-2", children: [
                toc.entries.length > 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "flex min-w-0 flex-1 gap-1 text-[14px]", role: "tablist", children: [["toc", "目录"], ["marks", `高亮与解释（${marks.length}）`]].map(([k, label]) => /* @__PURE__ */ jsxRuntimeExports.jsx(
                  "button",
                  {
                    role: "tab",
                    "aria-selected": notesTab === k,
                    onClick: () => setTabPick(k),
                    className: "rounded-md px-2 py-0.5",
                    style: notesTab === k ? { fontWeight: 600, background: "var(--panel)" } : { color: "var(--muted)" },
                    children: label
                  },
                  k
                )) }) : /* @__PURE__ */ jsxRuntimeExports.jsxs("h2", { className: "min-w-0 flex-1 text-[15px] font-semibold", children: [
                  "本页高亮与解释（",
                  marks.length,
                  "）"
                ] }),
                /* @__PURE__ */ jsxRuntimeExports.jsx(
                  "button",
                  {
                    className: "muted flex-none rounded px-1.5 text-[15px] leading-none hover:text-[var(--link)]",
                    title: "隐藏批注栏",
                    "aria-label": "隐藏批注栏",
                    onClick: () => updatePrefs({ sidebar: false }),
                    children: "»"
                  }
                )
              ] }),
              notesTab === "toc" ? tocList : marks.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "muted text-[13px] leading-relaxed", children: "在正文里选中文字，点「高亮」或「解释」，高亮、解释和笔记会列在这里。" }) : /* @__PURE__ */ jsxRuntimeExports.jsx("ul", { children: orderedMarks.map((m) => markItem(m, true)) })
            ] })
          ]
        }
      ),
      sidebarFits && !prefs.sidebar && /* @__PURE__ */ jsxRuntimeExports.jsxs(
        "button",
        {
          className: "chip fixed right-0 z-20 rounded-l-md border-r-0 px-1 py-3 text-[12px] leading-tight shadow-sm",
          style: { top: "50%", writingMode: "vertical-rl" },
          title: "显示批注栏",
          onClick: () => updatePrefs({ sidebar: true }),
          children: [
            "« ",
            toc.entries.length ? "目录 · " : "",
            "批注",
            marks.length ? ` ${marks.length}` : ""
          ]
        }
      ),
      TAB_MODE && !sidebarFits && toc.entries.length > 0 && (tocOpen ? /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "fixed inset-0 z-20", onClick: () => setTocOpen(false) }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs(
          "nav",
          {
            "aria-label": "目录",
            className: "bar fixed right-0 z-30 w-72 max-w-[85vw] overflow-y-auto border-l px-3 py-3 shadow-xl",
            style: { top: bars.top, bottom: 0 },
            onClick: (e) => {
              if (e.target.closest("[data-toc-current]")) setTocOpen(false);
            },
            children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mb-2 flex items-center", children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { className: "flex-1 text-[14px] font-semibold", children: "目录" }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "muted px-1.5 text-[15px] leading-none", "aria-label": "收起目录", title: "收起目录", onClick: () => setTocOpen(false), children: "»" })
              ] }),
              tocList
            ]
          }
        )
      ] }) : /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          className: "chip fixed right-0 z-20 rounded-l-md border-r-0 px-1 py-3 text-[12px] leading-tight shadow-sm",
          style: { top: "50%", writingMode: "vertical-rl" },
          title: "显示目录",
          onClick: () => setTocOpen(true),
          children: "« 目录"
        }
      ))
    ] }),
    resumed !== void 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "bar fixed bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-full border px-4 py-1.5 text-[12.5px] shadow-md", role: "status", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { children: [
        "已回到上次读到的位置（",
        Math.round(resumed * 100),
        "%）"
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          className: "underline",
          style: { color: "var(--link)" },
          onClick: () => {
            setResumed(void 0);
            window.scrollTo({ top: 0, behavior: "smooth" });
          },
          children: "从头读"
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "muted", "aria-label": "关闭", onClick: () => setResumed(void 0), children: "✕" })
    ] })
  ] });
}
clientExports.createRoot(document.getElementById("root")).render(
  /* @__PURE__ */ jsxRuntimeExports.jsx(reactExports.StrictMode, { children: /* @__PURE__ */ jsxRuntimeExports.jsx(Reader, {}) })
);
