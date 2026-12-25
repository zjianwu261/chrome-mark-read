import { r as reactExports, j as jsxRuntimeExports, c as clientExports } from "./client-C0CDresp.js";
import { f as findTextRange, r as rangeAtPoint, R as Root, s as squash } from "./Root-dxyFdslk.js";
import { o as openSavedPages } from "./openSaved-Da-QRjnv.js";
import { g as getArticle, a as putArticle, L as LOCAL_HL_PREFIX, S as SAVED_PAGES_KEY, e as editHighlights, N as NOTE_MAX, p as pushExplain, d as dropExplain } from "./idb-DAQptKq1.js";
import { S as SHADOW_CSS } from "./InlineExplanation-C-cYfFsf.js";
import { M as MARKDOWN_CSS, a as Markdown } from "./Markdown-DjJw-V-8.js";
import { D as DEFAULT_PREFS, l as loadPrefs, o as onPrefsChanged, p as posKey, d as READ_DONE, S as SIZE, W as WIDTHS, T as THEMES, c as setArchived, a as Stars, s as setRating, R as ResizeHandle, N as NOTES_WIDTH, b as savePrefs } from "./ResizeHandle-DeQkmE5P.js";
import { l as listPages } from "./pages-BU7vzBuP.js";
import "./storage-DVMC2nf4.js";
const DROP = "script,style,link,meta,iframe,frame,object,embed,form,input,button,textarea,select,noscript,template,svg";
function sanitize(html) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll(DROP).forEach((el) => el.remove());
  for (const el of doc.body.querySelectorAll("*")) {
    for (const attr of [...el.attributes]) {
      const name = attr.name.toLowerCase();
      const value = attr.value.trim().toLowerCase();
      if (name === "id" && /^mrb-[\w.:-]*$/i.test(attr.value)) continue;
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
  const real = LAZY_ATTRS.map((a) => {
    var _a;
    return (_a = img.getAttribute(a)) == null ? void 0 : _a.trim();
  }).find((v) => v && /^(https?:)?\/\//i.test(v));
  if (real && (!src || src.startsWith("data:") || /placeholder|blank|loading|spacer/i.test(src))) img.setAttribute("src", real);
  img.setAttribute("referrerpolicy", "no-referrer");
  img.setAttribute("loading", "lazy");
}
function jumpToBookAnchor(e, offset = 0) {
  var _a, _b;
  const a = (_b = (_a = e.target) == null ? void 0 : _a.closest) == null ? void 0 : _b.call(_a, 'a[href^="#mrb-"]');
  if (!a) return false;
  e.preventDefault();
  const el = document.getElementById(decodeURIComponent(a.getAttribute("href").slice(1)));
  if (el) scrollTo(0, Math.max(0, el.getBoundingClientRect().top + scrollY - offset - 8));
  return true;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const textLength = (html) => html.replace(/<[^>]*>/g, "").replace(/\s+/g, "").length;
const MIN_TEXT = 300;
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
async function fetchRemoteArticle(url, titleHint, opts = {}) {
  const cached = opts.fresh ? void 0 : await getArticle(remoteKey(url)).catch(() => void 0);
  if (cached) return cached;
  const tab = await chrome.tabs.create({ url, active: false });
  try {
    if (tab.id == null) throw new Error("无法打开原网页。");
    await waitComplete(tab.id, 3e4);
    await sleep(1500);
    const started = Date.now();
    let best;
    let lastError = "";
    for (; ; ) {
      try {
        const res = await chrome.tabs.sendMessage(tab.id, { type: "EXTRACT_ARTICLE" }, { frameId: 0 });
        if ((res == null ? void 0 : res.ok) && res.content) {
          if (!best || textLength(res.content) > textLength(best.content ?? "")) best = res;
          if (textLength(res.content) >= MIN_TEXT) break;
        } else lastError = (res == null ? void 0 : res.error) ?? "";
      } catch (e) {
        lastError = e instanceof Error ? e.message : String(e);
      }
      if (Date.now() - started > 8e3) break;
      await sleep(1500);
    }
    if (!(best == null ? void 0 : best.content) || textLength(best.content) < 20) {
      const unreachable = !lastError || /Receiving end|Could not establish|Cannot access|connection/i.test(lastError);
      throw new Error(unreachable ? "无法读取原网页（页面没有加载成功，或浏览器不允许扩展访问它）。" : lastError);
    }
    const article = {
      id: remoteKey(url),
      title: best.title || titleHint || url,
      url,
      siteName: best.siteName || new URL(url).hostname,
      byline: best.byline || "",
      content: best.content,
      savedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    await putArticle(article).catch(() => {
    });
    return article;
  } finally {
    if (tab.id != null) void chrome.tabs.remove(tab.id).catch(() => {
    });
  }
}
function ReadingProgress({ content, minScreens = 3, offsetTop = 0 }) {
  var _a;
  const [pct, setPct] = reactExports.useState(0);
  const [long, setLong] = reactExports.useState(false);
  const [ticks, setTicks] = reactExports.useState([]);
  const [hover, setHover] = reactExports.useState(null);
  const track = reactExports.useRef(null);
  const dragging = reactExports.useRef(false);
  reactExports.useEffect(() => {
    let raf = 0;
    const measure = () => {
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
      if (!raf) raf = requestAnimationFrame(measure);
    };
    const onSize = () => {
      onScroll();
      chapters();
    };
    measure();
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
  const label = shown ? (_a = chapterAt(shown.at)) == null ? void 0 : _a.text : void 0;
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
        const el = document.getElementById(decodeURIComponent(a.getAttribute("href").slice(1)));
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
function ArticleTocList({ entries, offsetTop = 0 }) {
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
    var _a;
    (_a = document.querySelector('[data-toc-current="true"]')) == null ? void 0 : _a.scrollIntoView({ block: "nearest" });
  }, [current]);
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
const OPEN_SAVED_KEY = "readerOpenSaved";
const SIDEBAR_MIN_VIEWPORT = 1100;
const SIDEBAR_MIN_EMBED = 900;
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
const PARAM_HL = params.get("hl") ?? "";
const TAB_MODE = !!(PARAM_SAVED || PARAM_URL);
const EMBED = params.get("embed") === "1";
function Reader() {
  const [prefs, setPrefs] = reactExports.useState(DEFAULT_PREFS);
  const [view, setView] = reactExports.useState({ kind: "loading" });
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
  const flashed = reactExports.useRef(false);
  const [paintRev, setPaintRev] = reactExports.useState(0);
  const [vw, setVw] = reactExports.useState(window.innerWidth);
  const [bars, setBars] = reactExports.useState({ top: 45, bottom: 0 });
  const topBar = reactExports.useRef(null);
  const toc = useArticleToc(content, view.kind === "ready" ? view.html : "");
  const [tabPick, setTabPick] = reactExports.useState();
  const notesTab = toc.entries.length ? tabPick ?? (toc.fromBook ? "toc" : "marks") : "marks";
  reactExports.useEffect(() => {
    const f = (e) => {
      var _a;
      jumpToBookAnchor(e, ((_a = topBar.current) == null ? void 0 : _a.getBoundingClientRect().bottom) ?? 0);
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
    tabIdRef.current = tab == null ? void 0 : tab.id;
    if ((tab == null ? void 0 : tab.id) == null || !isReadable(tab.url)) {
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
    if (!(res == null ? void 0 : res.ok) || !res.content) {
      setView({ kind: "error", message: (res == null ? void 0 : res.error) || "未能识别出正文。" });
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
    if (!a) {
      setView({ kind: "error", message: "这篇保存的正文在本机缓存里找不到了。" });
      return;
    }
    setView({ kind: "ready", title: a.title, html: sanitize(a.content), byline: a.byline, siteName: a.siteName, url: a.url, savedAt: a.savedAt });
    window.scrollTo({ top: 0 });
  }, []);
  reactExports.useEffect(() => {
    if (!TAB_MODE) return;
    let alive = true;
    void (async () => {
      var _a;
      try {
        if (PARAM_SAVED) {
          setView({ kind: "loading" });
          let a = await getArticle(PARAM_SAVED);
          if (!a) {
            setView({ kind: "loading", message: "正在从 Google Drive 读取正文…" });
            const got = await chrome.runtime.sendMessage({ type: "PAGE_DOWNLOAD", id: PARAM_SAVED }).catch(() => void 0);
            if (got == null ? void 0 : got.ok) a = await getArticle(PARAM_SAVED);
          }
          if (!alive) return;
          if (a) {
            document.title = a.title;
            return setView({ kind: "ready", title: a.title, html: sanitize(a.content), byline: a.byline, siteName: a.siteName, url: a.url, savedAt: a.savedAt });
          }
          const rec = (_a = (await chrome.storage.local.get("savedPages")).savedPages) == null ? void 0 : _a.find((x) => x.id === PARAM_SAVED);
          if (!(rec == null ? void 0 : rec.url)) return setView({ kind: "error", message: "找不到这篇保存的正文。" });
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
    const show = (record) => setMarks(Object.entries(record ?? {}).map(([id, m]) => ({ id, text: m.text, prefix: m.prefix, note: m.note, explain: m.explain })));
    void chrome.storage.local.get(key).then((d) => show(d[key]));
    const listener = (changes, area) => {
      if (area === "local" && changes[key]) show(changes[key].newValue);
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, [pageUrl]);
  const html = view.kind === "ready" ? view.html : "";
  const archiveId = savedId || PARAM_SAVED || "";
  const [archived, setArchivedState] = reactExports.useState();
  const [rating, setRatingState] = reactExports.useState();
  const [refetching, setRefetching] = reactExports.useState();
  const refetch = async () => {
    if (!archiveId || refetching === "正在重新抓取…") return;
    setRefetching("正在重新抓取…");
    const res = await chrome.runtime.sendMessage({ type: "PAGE_REFETCH", id: archiveId }).catch((e) => ({ ok: false, error: String(e) }));
    if (res == null ? void 0 : res.ok) location.reload();
    else setRefetching(`重新抓取失败：${(res == null ? void 0 : res.error) ?? "后台没有响应"}`);
  };
  reactExports.useEffect(() => {
    if (!archiveId) return setArchivedState(void 0);
    const look = () => void listPages().then((l) => {
      const rec = l.find((p) => p.id === archiveId);
      setArchivedState(!!(rec == null ? void 0 : rec.archived));
      setRatingState(rec == null ? void 0 : rec.rating);
    });
    look();
    const listener = (c, area) => {
      if (area === "local" && c[SAVED_PAGES_KEY]) look();
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, [archiveId]);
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
      if (max <= 0) return;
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
    if (PARAM_HL) restoring = false;
    else {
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
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", save);
    const userEvents = ["wheel", "keydown", "pointerdown", "touchstart"];
    for (const ev of userEvents) window.addEventListener(ev, onUser, { passive: true });
    return () => {
      if (!restoring) save();
      clearTimeout(timer);
      timers.forEach(clearTimeout);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", save);
      for (const ev of userEvents) window.removeEventListener(ev, onUser);
    };
  }, [readKey, html]);
  reactExports.useEffect(() => {
    var _a, _b;
    if (typeof Highlight !== "function" || !CSS.highlights) return;
    const ink = new Highlight();
    const root = content.current;
    painted.current = /* @__PURE__ */ new Map();
    if (root) {
      for (const m of marks) {
        const range = findTextRange(root, m.text, m.prefix);
        if (range) {
          ink.add(range);
          painted.current.set(m.id, range);
        }
      }
    }
    const noteInk = new Highlight();
    for (const m of marks) {
      const r = painted.current.get(m.id);
      if (r && (m.note || ((_a = m.explain) == null ? void 0 : _a.length))) noteInk.add(r);
    }
    CSS.highlights.set("reader-mark", ink);
    CSS.highlights.set("reader-mark-note", noteInk);
    let timer;
    const target = PARAM_HL ? painted.current.get(PARAM_HL) : void 0;
    if (target && !flashed.current) {
      flashed.current = true;
      (_b = target.startContainer.parentElement ?? content.current) == null ? void 0 : _b.scrollIntoView({ block: "center" });
      const flash = new Highlight(target);
      CSS.highlights.set("reader-mark-flash", flash);
      timer = window.setTimeout(() => CSS.highlights.delete("reader-mark-flash"), 2500);
    }
    setPaintRev((n) => n + 1);
    return () => {
      CSS.highlights.delete("reader-mark");
      CSS.highlights.delete("reader-mark-note");
      if (timer) clearTimeout(timer);
    };
  }, [marks, html]);
  const writeMarks = (edit) => editHighlights(pageUrl, edit);
  const highlightRef = reactExports.useRef(() => void 0);
  highlightRef.current = (range) => {
    var _a, _b;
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
    const existingId = (_a = inside[0]) == null ? void 0 : _a[0];
    const targetOf = (saved) => {
      var _a2;
      let target = existingId ? saved[existingId] : void 0;
      if (!target) {
        const m = newMark();
        target = saved[_a2 = m.id] ?? (saved[_a2] = m.mark);
      }
      return target;
    };
    const setNote = (note) => writeMarks((saved) => {
      const target = targetOf(saved);
      if (note) target.note = note.slice(0, NOTE_MAX);
      else delete target.note;
    });
    const flat = (s) => (s ?? "").replace(/\s+/g, " ").trim();
    const known = marksRef.current.find((m) => m.id === existingId);
    const exactId = existingId && flat(known == null ? void 0 : known.text) === flat(text) ? existingId : void 0;
    const explainTarget = (saved) => {
      var _a2;
      if (exactId && saved[exactId]) return saved[exactId];
      const m = newMark();
      return saved[_a2 = m.id] ?? (saved[_a2] = m.mark);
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
    const explains = exactId ? known == null ? void 0 : known.explain : (_b = marksRef.current.find((m) => m.id === newMark().id)) == null ? void 0 : _b.explain;
    if (inside.length) {
      return {
        label: "取消高亮",
        apply: async () => {
          await writeMarks((saved) => {
            for (const [id] of inside) delete saved[id];
          });
        },
        note: known == null ? void 0 : known.note,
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
          if (res == null ? void 0 : res.ok) return;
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
    const hit = rangeAtPoint(painted.current, x, y);
    const act = hit && highlightRef.current(hit[1]);
    return act ? { ...act, range: hit[1] } : void 0;
  }, []);
  const acceptRange = reactExports.useCallback((range) => {
    var _a;
    const node = range.commonAncestorContainer;
    if ((_a = content.current) == null ? void 0 : _a.contains(node)) return true;
    const el = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    return !!(el == null ? void 0 : el.closest("[data-notes]"));
  }, []);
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
    root.render(reactExports.createElement(Root, { host, isPdf: false, checkContext: () => true, getHighlightAction, acceptRange, getMarkAtPoint, getSource: () => sourceRef.current }));
    return () => {
      queueMicrotask(() => root.unmount());
      host.remove();
    };
  }, [getHighlightAction, acceptRange, getMarkAtPoint]);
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
  reactExports.useEffect(() => {
    const onResize = () => setVw(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  reactExports.useLayoutEffect(() => {
    var _a;
    const top = ((_a = topBar.current) == null ? void 0 : _a.offsetHeight) ?? 0;
    setBars((b) => b.top === top ? b : { ...b, top });
  });
  const sidebarFits = TAB_MODE && vw >= (EMBED ? SIDEBAR_MIN_EMBED : SIDEBAR_MIN_VIEWPORT) && view.kind === "ready";
  const sidebarVisible = sidebarFits && prefs.sidebar;
  const notesMax = Math.max(NOTES_WIDTH.min, Math.min(NOTES_WIDTH.max, vw - 420));
  const notesWidth = Math.min(prefs.notesWidth, notesMax);
  const flashMark = (id) => {
    var _a;
    const r = painted.current.get(id);
    if (!r) return;
    (_a = r.startContainer.parentElement ?? content.current) == null ? void 0 : _a.scrollIntoView({ block: "center", behavior: "smooth" });
    CSS.highlights.set("reader-mark-flash", new Highlight(r));
    window.setTimeout(() => CSS.highlights.delete("reader-mark-flash"), 2500);
  };
  const flashRef = reactExports.useRef(flashMark);
  flashRef.current = flashMark;
  reactExports.useEffect(() => {
    if (!EMBED || !pageUrl) return;
    const post = (msg) => window.parent.postMessage({ source: "markread-reader", url: pageUrl, ...msg }, location.origin);
    post({ type: "open" });
    const onClick = (e) => {
      const hit = rangeAtPoint(painted.current, e.clientX, e.clientY);
      if (hit) post({ type: "mark", id: hit[0] });
    };
    const onMessage = (e) => {
      if (e.origin !== location.origin || e.source !== window.parent) return;
      const d = e.data;
      if ((d == null ? void 0 : d.source) === "markread-page" && d.type === "goto" && d.id) flashRef.current(d.id);
    };
    document.addEventListener("click", onClick);
    window.addEventListener("message", onMessage);
    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener("message", onMessage);
    };
  }, [pageUrl]);
  reactExports.useEffect(() => {
    if (!EMBED || !pageUrl) return;
    let last;
    let frame = 0;
    const report = () => {
      var _a;
      frame = 0;
      const seen = [];
      for (const [id, r] of painted.current) {
        const rects = Array.from(r.getClientRects());
        if (rects.some((q) => q.bottom > 0 && q.top < window.innerHeight && q.height > 0)) seen.push([id, ((_a = rects[0]) == null ? void 0 : _a.top) ?? 0]);
      }
      const ids = seen.sort((a, b) => a[1] - b[1]).map(([id]) => id);
      const key = ids.join();
      if (key === last) return;
      last = key;
      window.parent.postMessage({ source: "markread-reader", url: pageUrl, type: "visible", ids }, location.origin);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(report);
    };
    report();
    const late = window.setTimeout(report, 800);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(late);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [pageUrl, paintRev]);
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
  const markItem = (m, side) => {
    var _a;
    return /* @__PURE__ */ jsxRuntimeExports.jsxs("li", { "data-mark": m.id, className: "mb-3", children: [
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
              var _a2;
              if (((_a2 = window.getSelection()) == null ? void 0 : _a2.isCollapsed) !== false) flashMark(m.id);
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
      (editing == null ? void 0 : editing.id) === m.id ? /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mt-1", children: [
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
      (_a = m.explain) == null ? void 0 : _a.map((e, i) => /* @__PURE__ */ jsxRuntimeExports.jsxs("details", { open: true, className: "explain-item group mt-1", children: [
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
          var _a2, _b, _c;
          (_b = (_a2 = saved[m.id]) == null ? void 0 : _a2.explain) == null ? void 0 : _b.splice(i, 1);
          if (saved[m.id] && !((_c = saved[m.id].explain) == null ? void 0 : _c.length)) delete saved[m.id].explain;
        }), children: "删除这条解释" })
      ] }, i))
    ] }, m.id);
  };
  const openOptions = () => void chrome.runtime.sendMessage({ type: "OPEN_OPTIONS" });
  const openManager = () => openSavedPages();
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "reader flex min-h-screen flex-col", "data-theme": prefs.theme, children: [
    !EMBED && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { ref: topBar, className: "bar sticky top-0 z-20 flex flex-none items-center gap-1 border-b px-3 py-2 text-[13px]", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "chip rounded-md px-2 py-1", "aria-pressed": prefs.font === "sans", onClick: () => updatePrefs({ font: "sans" }), children: "无衬线" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "chip rounded-md px-2 py-1", "aria-pressed": prefs.font === "serif", onClick: () => updatePrefs({ font: "serif" }), style: { fontFamily: "serif" }, children: "衬线" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "mx-1" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "chip h-7 w-7 rounded-md", disabled: prefs.size <= SIZE.min, onClick: () => updatePrefs({ size: prefs.size - 1 }), title: "缩小", children: "A−" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "chip h-7 w-7 rounded-md", disabled: prefs.size >= SIZE.max, onClick: () => updatePrefs({ size: prefs.size + 1 }), title: "放大", children: "A+" }),
      TAB_MODE && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "mx-1" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "flex", role: "group", "aria-label": "正文宽度", title: "正文宽度", children: Object.keys(WIDTHS).map((w, i, all) => /* @__PURE__ */ jsxRuntimeExports.jsx(
          "button",
          {
            className: `chip px-2 py-1 ${i === 0 ? "rounded-l-md" : i === all.length - 1 ? "rounded-r-md" : ""}`,
            style: i ? { marginLeft: -1 } : void 0,
            "aria-pressed": prefs.width === w,
            "data-width": w,
            onClick: () => updatePrefs({ width: w }),
            children: WIDTHS[w].label
          },
          w
        )) }),
        vw >= SIDEBAR_MIN_VIEWPORT && /* @__PURE__ */ jsxRuntimeExports.jsx(
          "button",
          {
            className: "chip ml-1 rounded-md px-2 py-1",
            "aria-pressed": prefs.sidebar,
            "data-sidebar-toggle": true,
            title: "显示/隐藏右侧批注栏",
            onClick: () => updatePrefs({ sidebar: !prefs.sidebar }),
            children: "批注栏 ⟷"
          }
        )
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "mx-1" }),
      ["light", "sepia", "dark"].map((t) => /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          onClick: () => updatePrefs({ theme: t }),
          "aria-pressed": prefs.theme === t,
          title: THEMES[t].label,
          "aria-label": THEMES[t].label,
          className: "h-6 w-6 rounded-full border-2",
          style: {
            background: THEMES[t].swatch,
            borderColor: prefs.theme === t ? "#2563eb" : "#c7c7cc"
          }
        },
        t
      )),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "mx-1" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: openOptions, className: "chip rounded-lg px-2 py-1 text-[15px] leading-none", title: "设置", "aria-label": "设置", children: "⚙" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: openManager, className: "chip rounded-lg px-2.5 py-1 text-[13px]", children: "管理" })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex flex-1 items-start", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "min-w-0 flex-1 px-5 py-6", children: [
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
              (savedId || TAB_MODE) && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "muted mb-3 flex flex-wrap items-center gap-2 text-[.78em]", children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "rounded px-1.5 py-0.5", style: { background: "var(--panel)" }, children: view.remote ? "已从原网页提取 · 已缓存" : `已保存${view.savedAt ? ` · ${formatDay(view.savedAt)}` : ""}` }),
                /^https?:/i.test(view.url) && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "chip rounded-md px-2 py-0.5", onClick: () => void chrome.tabs.create({ url: view.url }), children: "打开原网页" }),
                archiveId && archived !== void 0 && /* @__PURE__ */ jsxRuntimeExports.jsx(
                  "button",
                  {
                    className: "chip rounded-md px-2 py-0.5",
                    onClick: () => void setArchived([archiveId], !archived),
                    title: archived ? "放回稍后阅读的「全部」" : "读完了？归档后不再出现在「全部」里，可在「归档」里找到",
                    children: archived ? "取消归档" : "🗄 归档"
                  }
                ),
                archiveId && archived !== void 0 && /* @__PURE__ */ jsxRuntimeExports.jsx(Stars, { value: rating, size: 15, onChange: (v) => {
                  setRatingState(v);
                  void setRating(archiveId, v);
                }, className: "ml-1" }),
                archiveId && !view.remote && /^https?:/i.test(view.url) && /* @__PURE__ */ jsxRuntimeExports.jsx(
                  "button",
                  {
                    className: "chip rounded-md px-2 py-0.5",
                    onClick: () => void refetch(),
                    disabled: refetching === "正在重新抓取…",
                    title: "重新打开原网页提取正文，覆盖保存的内容（文件夹、阅读位置、高亮保留）",
                    children: "↻ 重新抓取"
                  }
                ),
                refetching && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: refetching.startsWith("重新抓取失败") ? "text-red-600" : "", children: refetching }),
                showBack && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "chip rounded-md px-2 py-0.5", onClick: backToLive, children: "返回当前网页" })
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("h1", { children: view.title }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "muted", style: { fontSize: ".8em", margin: "0 0 1.6em" }, children: [view.byline, view.siteName].filter(Boolean).join(" · ") }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("div", { ref: content, dangerouslySetInnerHTML: { __html: view.html } }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("style", { children: MARKDOWN_CSS }),
              marks.length > 0 && !sidebarVisible && /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "mt-10 border-t pt-4", "data-notes": true, style: { borderColor: "var(--line)", fontSize: ".88em" }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsxs("h2", { style: { marginTop: 0 }, children: [
                  "本页高亮（",
                  marks.length,
                  "）"
                ] }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("ul", { children: orderedMarks.map((m) => markItem(m, false)) })
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsx(ReadingProgress, { content, offsetTop: EMBED ? 0 : bars.top })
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
              notesTab === "toc" ? /* @__PURE__ */ jsxRuntimeExports.jsx(ArticleTocList, { entries: toc.entries, offsetTop: EMBED ? 0 : bars.top }) : marks.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "muted text-[13px] leading-relaxed", children: "在正文里选中文字，点「高亮」或「解释」，高亮、解释和笔记会列在这里。" }) : /* @__PURE__ */ jsxRuntimeExports.jsx("ul", { children: orderedMarks.map((m) => markItem(m, true)) })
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
      )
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
