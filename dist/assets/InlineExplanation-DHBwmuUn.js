import { M as MARKDOWN_CSS, a as Markdown } from "./Markdown-DWHRjjWY.js";
import { r as reactExports, j as jsxRuntimeExports, s as streamAiChat, l as lookupWord, N as NOTE_MAX } from "./idb-DmL6rQjH.js";
import { r as recordHistory, P as PLACEHOLDER_TEXT, b as PLACEHOLDER_CONTEXT, c as renderPrompt } from "./history-DMMPXfsy.js";
function singleWord(text) {
  const w = text.trim().replace(/^[^a-z]+|[^a-z]+$/gi, "").replace(/’/g, "'");
  if (/[\p{L}\p{N}]/u.test(text.replace(/’/g, "'").replace(w, ""))) return void 0;
  return w.length > 1 && w.length <= 40 && /^[a-z]+(?:[-'][a-z]+)*$/i.test(w) ? w : void 0;
}
function speak(word, accent) {
  if (typeof speechSynthesis === "undefined") throw new Error("no voice");
  const u = new SpeechSynthesisUtterance(word);
  u.lang = accent === "uk" ? "en-GB" : "en-US";
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
function Pronunciation({ text, sound }) {
  const word = singleWord(text);
  const [ipa, setIpa] = reactExports.useState({});
  const [playing, setPlaying] = reactExports.useState();
  const [failed, setFailed] = reactExports.useState(false);
  reactExports.useEffect(() => {
    let alive = true;
    setIpa({});
    if (word) sound.phonetics(word).then((p) => {
      if (alive && p) setIpa(p);
    }).catch(() => {
    });
    return () => {
      alive = false;
    };
  }, [word, sound]);
  if (!word) return null;
  const play = async (accent) => {
    setPlaying(accent);
    setFailed(false);
    try {
      await sound.play(word, accent).catch(() => speak(word, accent));
    } catch {
      setFailed(true);
    } finally {
      setPlaying(void 0);
    }
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mr-say", "data-say": word, children: [
    ipa.any && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "mr-say-ipa", children: [
      "/",
      ipa.any,
      "/"
    ] }),
    ["uk", "us"].map((a) => /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { type: "button", "data-accent": a, disabled: playing === a, onClick: () => void play(a), title: `听${a === "uk" ? "英" : "美"}式发音`, children: [
      a === "uk" ? "英" : "美",
      ipa[a] && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "mr-say-ipa", children: [
        "/",
        ipa[a],
        "/"
      ] }),
      " ",
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { "aria-hidden": true, children: "🔊" })
    ] }, a)),
    failed && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "没有找到读音" })
  ] });
}
const PRONUNCIATION_CSS = `
.mr-say { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; margin-bottom: 8px; font-size: 13px; line-height: 1.5; opacity: .85; user-select: text; }
.mr-say button { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border: 1px solid rgba(128, 128, 128, .35); border-radius: 7px; }
.mr-say button:hover { border-color: #2563EB; }
.mr-say button:disabled { opacity: .5; }
.mr-say-ipa { font-family: "Lucida Sans Unicode", "Segoe UI", "Noto Sans", "DejaVu Sans", sans-serif; }
`;
const SHADOW_CSS = `
/* Zero-size, absolutely-positioned host anchored at the document origin, so
   every absolutely-positioned child can use page coordinates directly. */
:host {
  all: initial;
  position: absolute !important;
  top: 0 !important; left: 0 !important;
  width: 0 !important; height: 0 !important;
  overflow: visible !important;
  z-index: 2147483647 !important;
}

* { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif; }
button { border: none; background: none; cursor: pointer; font: inherit; color: inherit; }

/* ---- selection toolbar ---- */
.ie-toolbar {
  position: absolute; z-index: 2147483647;
  display: flex; align-items: center; gap: 2px;
  background: #FFFFFF; border: 1px solid #E5E7EB; border-radius: 10px;
  box-shadow: 0 6px 24px rgba(17, 24, 39, 0.14);
  padding: 4px;
  animation: ie-pop 0.12s ease-out;
}
@keyframes ie-pop { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
.ie-toolbar button {
  padding: 5px 10px; font-size: 13px; color: #111827; border-radius: 7px;
  white-space: nowrap; line-height: 1.4;
}
.ie-toolbar button:hover { background: #EFF4FE; color: #2563EB; }
.ie-toolbar .ie-sep { width: 1px; height: 16px; background: #E5E7EB; margin: 0 2px; }

/* ---- inline explanation box ---- */
.ie-inline {
  position: absolute; z-index: 2147483646;
  width: 420px; max-width: calc(100vw - 32px);
  display: flex; flex-direction: column;
  background: #FFFFFF; border: 1px solid #D1D5DB; border-radius: 14px;
  box-shadow: 0 8px 32px rgba(17, 24, 39, 0.16);
  overflow: hidden;
  animation: ie-pop 0.14s ease-out;
}
.ie-inline:before {
  content: '';
  position: absolute; top: -7px; left: 24px;
  width: 14px; height: 14px;
  background: #FFFFFF; border-left: 1px solid #D1D5DB; border-top: 1px solid #D1D5DB;
  transform: rotate(45deg);
}
.ie-inline-header {
  display: flex; align-items: center; gap: 8px;
  padding: 10px 14px; border-bottom: 1px solid #F0F1F3;
  background: #FAFBFC; user-select: none;
}
.ie-inline-logo {
  width: 20px; height: 20px; border-radius: 6px; background: #2563EB;
  color: #fff; font-size: 12px; font-weight: 700;
  display: flex; align-items: center; justify-content: center; flex: none;
}
.ie-inline-title { font-size: 14px; font-weight: 600; color: #111827; flex: 1; }
.ie-inline-close, .ie-inline-type {
  width: 24px; height: 24px; border-radius: 6px; font-size: 14px; color: #6B7280;
  display: flex; align-items: center; justify-content: center; flex: none;
}
.ie-inline-close:hover, .ie-inline-type:hover { background: #E5E7EB; color: #111827; }
.ie-inline-type { font-size: 12px; font-weight: 600; }
.ie-inline-type.ie-on { background: #EFF4FE; color: #2563EB; }

/* ---- font size / line height controls ---- */
.ie-typo {
  display: flex; align-items: center; gap: 3px;
  padding: 7px 12px; border-bottom: 1px solid #F0F1F3; background: #FAFBFC;
  user-select: none;
}
.ie-typo-label { font-size: 12px; color: #6B7280; margin-right: 3px; }
.ie-typo button {
  width: 22px; height: 22px; border-radius: 6px; font-size: 14px; line-height: 1;
  color: #374151; background: #FFFFFF; border: 1px solid #E5E7EB;
  display: flex; align-items: center; justify-content: center; flex: none;
}
.ie-typo button:hover:not(:disabled) { border-color: #2563EB; color: #2563EB; }
.ie-typo button:disabled { color: #C7CDD6; cursor: default; }
.ie-typo-val {
  min-width: 26px; text-align: center; font-size: 12px; color: #111827;
  font-variant-numeric: tabular-nums;
}
.ie-typo-gap { flex: 1; }
.ie-typo-reset {
  width: auto !important; padding: 0 8px; font-size: 12px !important; margin-left: 6px;
}

.ie-inline-body {
  padding: 12px 14px; overflow-y: auto; max-height: 45vh; min-height: 60px;
  font-size: var(--ie-font-size, 14px); color: #111827;
}

/* ---- resizing ---- */
/* The dragged size wins; JS already clamps it to the viewport. */
.ie-inline.ie-resized { max-width: none; }
/* Once the user picks a size, the body fills whatever height is left over. */
.ie-inline.ie-resized .ie-inline-body {
  max-height: none; flex: 1 1 auto; min-height: 0;
}
.ie-resize-handle {
  position: absolute; right: 0; bottom: 0; width: 15px; height: 15px;
  cursor: nwse-resize; touch-action: none; z-index: 3;
}
.ie-resize-handle:after {
  content: ''; position: absolute; right: 3px; bottom: 3px; width: 7px; height: 7px;
  border-right: 2px solid #C7CDD6; border-bottom: 2px solid #C7CDD6;
  border-bottom-right-radius: 3px;
}
.ie-resize-handle:hover:after { border-color: #2563EB; }
.ie-msg-user {
  margin: 0 0 8px; padding: 7px 10px; background: #EFF4FE; border-radius: 10px;
  font-size: 0.86em; color: #2563EB; white-space: pre-wrap;
  display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;
}
.ie-msg-assistant { margin: 0 0 8px; }

/* blinking caret on the answer currently streaming in */
.ie-streaming > :last-child:after {
  content: '';
  display: inline-block; vertical-align: -1px;
  width: 6px; height: 14px; margin-left: 3px;
  background: #2563EB; border-radius: 1px;
  animation: ie-caret 1s steps(1, end) infinite;
}
@keyframes ie-caret { 0%, 50% { opacity: 1; } 50.01%, 100% { opacity: 0; } }
.ie-loading { display: flex; align-items: center; gap: 8px; color: #6B7280; font-size: 13px; padding: 8px 0; }
.ie-spinner {
  width: 14px; height: 14px; border: 2px solid #DDE5F5; border-top-color: #2563EB;
  border-radius: 50%; animation: ie-spin 0.8s linear infinite; flex: none;
}
@keyframes ie-spin { to { transform: rotate(360deg); } }
.ie-error {
  padding: 10px 12px; background: #FEF2F2; border: 1px solid #FECACA; border-radius: 8px;
  color: #B91C1C; font-size: 13px; line-height: 1.6;
}
.ie-settings-link { color: #2563EB; text-decoration: underline; cursor: pointer; background: none; border: none; padding: 0; font-size: inherit; }

/* ---- follow-up input ---- */
.ie-inline-footer { padding: 8px 14px 10px; border-top: 1px solid #F0F1F3; background: #FAFBFC; }
.ie-input-row { display: flex; align-items: flex-end; gap: 6px; }
.ie-input {
  flex: 1; resize: none; border: 1px solid #E5E7EB; border-radius: 12px;
  padding: 6px 12px; font-size: 13px; line-height: 1.5; color: #111827;
  outline: none; max-height: 80px; background: #FFFFFF; font-family: inherit;
}
.ie-input:focus { border-color: #2563EB; }
.ie-send {
  width: 30px; height: 30px; border-radius: 50%; background: #2563EB; color: #fff;
  display: flex; align-items: center; justify-content: center; flex: none; font-size: 13px;
}
.ie-send:disabled { background: #C7D4F5; cursor: default; }
.ie-send.ie-stop { background: #111827; font-size: 10px; }
.ie-send.ie-stop:hover { background: #374151; }

${MARKDOWN_CSS}
${PRONUNCIATION_CSS}

/* ---- note editor ---- */
.ie-note {
  position: absolute; z-index: 2147483647; width: 300px; padding: 8px;
  background: #FFFFFF; border: 1px solid #E5E7EB; border-radius: 10px;
  box-shadow: 0 6px 24px rgba(17, 24, 39, 0.18); animation: ie-pop 0.12s ease-out;
}
.ie-note-input {
  display: block; width: 100%; resize: vertical; border: 1px solid #E5E7EB; border-radius: 8px;
  padding: 6px 8px; font-size: 13px; line-height: 1.5; color: #111827; outline: none; background: #FFFFFF;
}
.ie-note-input:focus { border-color: #2563EB; }
.ie-note-explains { margin-top: 8px; max-height: 220px; overflow: auto; }
.ie-note-explain { border-top: 1px solid #F0F1F3; padding: 4px 0; font-size: 12.5px; color: #374151; }
.ie-note-explain summary { cursor: pointer; display: flex; gap: 6px; align-items: center; }
.ie-note-explain summary span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ie-note-explain summary button { color: #9CA3AF; padding: 0 4px; }
.ie-note-explain summary button:hover { color: #DC2626; }
.ie-note-explain .ie-md { --ie-font-size: 12.5px; padding: 4px 2px; }
.ie-save { padding: 2px 8px; font-size: 12px; border-radius: 7px; background: #EFF4FE; color: #2563EB; margin-right: 4px; }
.ie-save:disabled { background: transparent; color: #059669; cursor: default; }
.ie-inline-note { padding: 8px 14px; border-top: 1px solid #F0F1F3; }
.ie-inline-note-text { font-size: 13px; line-height: 1.6; color: #374151; white-space: pre-wrap; cursor: text; max-height: 120px; overflow: auto; }
.ie-note-row { display: flex; align-items: center; gap: 6px; margin-top: 6px; }
.ie-note-count { font-size: 11px; color: #9CA3AF; }
.ie-note-cancel, .ie-note-save { padding: 4px 12px; font-size: 12.5px; border-radius: 7px; }
.ie-note-cancel { border: 1px solid #E5E7EB !important; }
.ie-note-save { background: #2563EB; color: #fff; }

/* One single horizontal row — never wraps into two lines. */
.ie-toolbar { max-width: calc(100vw - 16px); flex-wrap: nowrap; }
.ie-toolbar button { padding: 5px 8px; font-size: 12.5px; }
.ie-key { margin-left: 3px; font: 10px/1 ui-monospace, Menlo, Consolas, monospace; color: #9CA3AF; }
.ie-toolbar button:hover .ie-key { color: inherit; }
.ie-saved-dot { display: inline-block; width: 5px; height: 5px; margin-left: 3px; vertical-align: super; border-radius: 50%; background: #2563EB; }
.ie-toolbar .ie-toolbar-status {
  position: absolute; top: calc(100% + 4px); left: 0; right: 0; min-width: 260px;
  padding: 5px 8px; white-space: normal; font-size: 12px; text-align: center;
  background: #FFFFFF; border: 1px solid #E5E7EB; border-radius: 8px;
  box-shadow: 0 6px 24px rgba(17, 24, 39, 0.14); color: #374151;
}

`;
const ask = (msg) => chrome.runtime.sendMessage(msg);
let ctx;
const decoded = /* @__PURE__ */ new Map();
const extensionSound = {
  async phonetics(word) {
    return (await ask({ type: "WORD_SOUND", word }))?.phonetics ?? {};
  },
  async play(word, accent) {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const key = `${accent}:${word}`;
    let buf = decoded.get(key);
    if (!buf) {
      const audio = (await ask({ type: "WORD_SOUND", word, accent }))?.audio;
      if (!audio) throw new Error("no recording");
      buf = await ctx.decodeAudioData(Uint8Array.from(atob(audio), (c) => c.charCodeAt(0)).buffer);
      decoded.set(key, buf);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start();
  }
};
const MIN_WIDTH = 300;
const MIN_HEIGHT = 200;
const PREFS_KEY = "panelPrefs";
const FONT_SIZE = { default: 14, min: 12, max: 24, step: 1 };
const LINE_HEIGHT = { default: 1.7, min: 1.2, max: 2.6, step: 0.1 };
const DEFAULT_PREFS = {
  fontSize: FONT_SIZE.default,
  lineHeight: LINE_HEIGHT.default
};
let cachedPrefs = DEFAULT_PREFS;
try {
  void chrome.storage.local.get(PREFS_KEY).then((res) => {
    const p = res?.[PREFS_KEY];
    if (p && typeof p === "object") cachedPrefs = { ...DEFAULT_PREFS, ...p };
  }).catch(() => {
  });
} catch {
}
function persistPrefs(next) {
  cachedPrefs = next;
  try {
    void chrome.storage.local.set({ [PREFS_KEY]: next }).catch(() => {
    });
  } catch {
  }
}
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
const round1 = (v) => Math.round(v * 10) / 10;
function buildInitialMessages(action, text, context) {
  if (action.kind === "dictionary") return [];
  let template = action.prompt;
  if (action.id === "explain") {
    if (!template.includes(PLACEHOLDER_TEXT)) template += "\n\n选中文字\n{{text}}";
    if (!template.includes(PLACEHOLDER_CONTEXT)) template += "\n\n上下文\n{{context}}";
  }
  const prompt = renderPrompt(template, text, context);
  if (action.mode === "chat") {
    const quoted = text.length > 200 ? text.slice(0, 200) + "…" : text;
    return [
      ...prompt ? [{ role: "system", content: prompt }] : [],
      { role: "assistant", content: `已选中一段内容，想问我什么？

> ${quoted}` }
    ];
  }
  return [{ role: "user", content: prompt }];
}
function computePosition(range) {
  try {
    const rects = range.getClientRects();
    if (rects.length === 0) {
      return { left: 32, top: window.scrollY + 120 };
    }
    const last = rects[rects.length - 1];
    return {
      left: Math.max(8, Math.min(last.left + window.scrollX, window.innerWidth + window.scrollX - 436)),
      top: last.bottom + window.scrollY + 12
    };
  } catch {
    return { left: 32, top: window.scrollY + 120 };
  }
}
function InlineExplanation({ highlight, checkContext, onClose, onSave, source, saved, onRemoveSaved, autoSave = true, note: initialNote, onSaveNote }) {
  const [note, setNote] = reactExports.useState(initialNote ?? "");
  const [noteDraft, setNoteDraft] = reactExports.useState();
  const [noteError, setNoteError] = reactExports.useState(false);
  const saveNote = async () => {
    if (noteDraft === void 0 || !onSaveNote) return;
    const text = noteDraft.trim().slice(0, NOTE_MAX);
    try {
      await onSaveNote(text);
      setNote(text);
      setNoteDraft(void 0);
      setNoteError(false);
    } catch {
      setNoteError(true);
    }
  };
  const sourceRef = reactExports.useRef(source);
  sourceRef.current = source;
  const [savedAnswer, setSavedAnswer] = reactExports.useState();
  const savedRef = reactExports.useRef();
  const [reused, setReused] = reactExports.useState(false);
  const [saveError, setSaveError] = reactExports.useState(false);
  const entryFor = (text) => ({ action: highlight.action.label, text, at: (/* @__PURE__ */ new Date()).toISOString() });
  const store = async (answer, replace) => {
    if (!onSave || !answer || savedRef.current === answer) return;
    const old = savedRef.current;
    try {
      setSaveError(false);
      await onSave(entryFor(answer));
      if (replace && old && onRemoveSaved) await onRemoveSaved({ action: highlight.action.label, text: old }).catch(() => {
      });
      savedRef.current = answer;
      setSavedAnswer(answer);
    } catch {
      setSaveError(true);
    }
  };
  const autoStoreRef = reactExports.useRef((_answer) => {
  });
  autoStoreRef.current = (answer) => {
    if (autoSave) void store(answer, true);
  };
  const clearSaved = async () => {
    const text = savedRef.current;
    if (!text || !onRemoveSaved) return;
    try {
      await onRemoveSaved({ action: highlight.action.label, text });
      savedRef.current = void 0;
      setSavedAnswer(void 0);
      setSaveError(false);
    } catch {
      setSaveError(true);
    }
  };
  const [messages, setMessages] = reactExports.useState(
    () => buildInitialMessages(highlight.action, highlight.text, highlight.context)
  );
  const [input, setInput] = reactExports.useState("");
  const [loading, setLoading] = reactExports.useState(false);
  const [streaming, setStreaming] = reactExports.useState("");
  const [error, setError] = reactExports.useState(null);
  const [pos] = reactExports.useState(() => computePosition(highlight.range));
  const [prefs, setPrefs] = reactExports.useState(cachedPrefs);
  const [showType, setShowType] = reactExports.useState(false);
  const bodyRef = reactExports.useRef(null);
  const panelRef = reactExports.useRef(null);
  const updatePrefs = reactExports.useCallback((patch) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      persistPrefs(next);
      return next;
    });
  }, []);
  const cancelRef = reactExports.useRef(null);
  const autoScrollRef = reactExports.useRef(true);
  const onBodyScroll = reactExports.useCallback(() => {
    const el = bodyRef.current;
    if (!el) return;
    autoScrollRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
  }, []);
  const scrollToBottom = reactExports.useCallback((force = false) => {
    if (!force && !autoScrollRef.current) return;
    requestAnimationFrame(() => {
      const el = bodyRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }, []);
  const ask2 = reactExports.useCallback(
    (history) => {
      cancelRef.current?.();
      setLoading(true);
      setError(null);
      setStreaming("");
      autoScrollRef.current = true;
      scrollToBottom(true);
      let pending = "";
      let raf = 0;
      const flush = () => {
        raf = 0;
        if (!pending) return;
        const chunk = pending;
        pending = "";
        setStreaming((prev) => prev + chunk);
        scrollToBottom();
      };
      cancelRef.current = streamAiChat(history, {
        onDelta: (chunk) => {
          pending += chunk;
          if (!raf) raf = requestAnimationFrame(flush);
        },
        onDone: (full) => {
          if (raf) cancelAnimationFrame(raf);
          raf = 0;
          pending = "";
          cancelRef.current = null;
          setStreaming("");
          setMessages([...history, { role: "assistant", content: full }]);
          setLoading(false);
          const question = history[history.length - 1];
          const initial = highlight.action.mode === "run" && history.filter((m) => m.role === "user").length === 1;
          const src = sourceRef.current ?? { url: location.href, title: document.title };
          recordHistory({
            kind: "ai",
            action: highlight.action.label,
            answer: full,
            url: src.url,
            title: src.title,
            text: initial ? highlight.text : question?.content ?? highlight.text,
            context: initial ? highlight.context : highlight.text
          });
          if (initial) autoStoreRef.current(full);
          scrollToBottom();
        },
        onError: (message) => {
          if (raf) cancelAnimationFrame(raf);
          raf = 0;
          pending = "";
          cancelRef.current = null;
          setStreaming((prev) => prev);
          setError(message || "请求失败，请稍后再试。");
          setLoading(false);
          scrollToBottom();
        }
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scrollToBottom]
  );
  const dictionaryLookup = reactExports.useCallback(async () => {
    const text = highlight.text.trim();
    cancelRef.current?.();
    cancelRef.current = null;
    setLoading(true);
    setError(null);
    setStreaming("");
    try {
      const result = await lookupWord(text);
      if (!result?.ok || !result.text) {
        throw new Error(result?.error || "词典查询失败，请稍后再试。");
      }
      setMessages([{ role: "assistant", content: result.text }]);
      const src = sourceRef.current ?? { url: location.href, title: document.title };
      recordHistory({ kind: "dict", action: highlight.action.label, text, answer: result.text, url: src.url, title: src.title, context: highlight.context });
      autoStoreRef.current(result.text);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
      scrollToBottom(true);
    }
  }, [highlight.text, scrollToBottom]);
  reactExports.useEffect(() => () => cancelRef.current?.(), []);
  const firedRef = reactExports.useRef(false);
  reactExports.useEffect(() => {
    if (firedRef.current) return;
    firedRef.current = true;
    const idx = highlight.action.mode === "run" && saved ? saved.map((e) => e.action).lastIndexOf(highlight.action.label) : -1;
    if (idx >= 0 && saved[idx].text) {
      savedRef.current = saved[idx].text;
      const init2 = buildInitialMessages(highlight.action, highlight.text, highlight.context);
      setMessages([...init2, { role: "assistant", content: saved[idx].text }]);
      setSavedAnswer(saved[idx].text);
      setReused(true);
      return;
    }
    if (highlight.action.kind === "dictionary") {
      void dictionaryLookup();
      return;
    }
    const init = buildInitialMessages(highlight.action, highlight.text, highlight.context);
    if (init.length > 0 && init[init.length - 1].role === "user") {
      void ask2(init);
    }
  }, []);
  const regenerate = () => {
    setReused(false);
    if (highlight.action.kind === "dictionary") {
      void dictionaryLookup();
      return;
    }
    const init = buildInitialMessages(highlight.action, highlight.text, highlight.context);
    setMessages(init);
    if (init.length > 0 && init[init.length - 1].role === "user") void ask2(init);
  };
  const stop = () => {
    cancelRef.current?.();
    cancelRef.current = null;
    if (streaming) {
      setMessages((prev) => [...prev, { role: "assistant", content: streaming }]);
      setStreaming("");
    }
    setLoading(false);
  };
  const send = () => {
    const text = input.trim();
    if (!text || loading) return;
    setInput("");
    const history = [...messages, { role: "user", content: text }];
    setMessages(history);
    void ask2(history);
  };
  const openSettings = async () => {
    if (checkContext?.() === false) return;
    try {
      await chrome.runtime.sendMessage({ type: "OPEN_OPTIONS" });
    } catch {
      if (checkContext?.() !== false) setError("无法打开设置页，请重试。");
    }
  };
  const startResize = (e) => {
    const el = panelRef.current;
    if (!el || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = el.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const startW = rect.width;
    const startH = rect.height;
    const handle = e.currentTarget;
    const pointerId = e.pointerId;
    let latest = { width: startW, height: startH };
    const onMove = (ev) => {
      latest = {
        // Leave a margin so the panel can never be dragged past the viewport.
        width: clamp(startW + ev.clientX - startX, MIN_WIDTH, window.innerWidth - 24),
        height: clamp(startH + ev.clientY - startY, MIN_HEIGHT, window.innerHeight - 24)
      };
      setPrefs((prev) => ({ ...prev, ...latest }));
    };
    const onUp = () => {
      handle.removeEventListener("pointermove", onMove);
      handle.removeEventListener("pointerup", onUp);
      handle.removeEventListener("pointercancel", onUp);
      try {
        handle.releasePointerCapture(pointerId);
      } catch {
      }
      updatePrefs(latest);
    };
    handle.setPointerCapture(pointerId);
    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("pointerup", onUp);
    handle.addEventListener("pointercancel", onUp);
  };
  const resetSize = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setPrefs((prev) => {
      const next = { fontSize: prev.fontSize, lineHeight: prev.lineHeight };
      persistPrefs(next);
      return next;
    });
  };
  const resetType = () => updatePrefs({ fontSize: FONT_SIZE.default, lineHeight: LINE_HEIGHT.default });
  const isDefaultType = prefs.fontSize === FONT_SIZE.default && prefs.lineHeight === LINE_HEIGHT.default;
  const last = messages[messages.length - 1];
  const lastAnswer = last?.role === "assistant" ? last.content : "";
  const canSave = !!onSave && !loading && !error && !!lastAnswer && !streaming;
  const isSaved = savedAnswer === lastAnswer;
  const needsKey = error != null && /API Key|设置页/.test(error);
  const actionLabel = highlight.action.label;
  return /* @__PURE__ */ jsxRuntimeExports.jsxs(
    "div",
    {
      ref: panelRef,
      className: `ie-inline${prefs.width ? " ie-resized" : ""}`,
      style: {
        left: pos.left,
        top: pos.top,
        ...prefs.width && prefs.height ? { width: prefs.width, height: prefs.height } : null
      },
      children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "ie-inline-header", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "ie-inline-logo", children: "I" }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "ie-inline-title", children: [
            "MarkRead · ",
            actionLabel
          ] }),
          canSave && isSaved && onRemoveSaved ? /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              className: "ie-save",
              onClick: () => void clearSaved(),
              title: "已自动保存到这处高亮。点这里清除保存的结果（高亮若只是为它创建的，也一起去掉）",
              children: saveError ? "重试清除" : "已保存 · 清除"
            }
          ) : canSave && /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              className: "ie-save",
              disabled: isSaved,
              title: saveError ? "保存失败，请重试" : "保存这条解释（同时高亮选中文字）",
              onClick: () => void store(lastAnswer, false),
              children: isSaved ? "已保存 ✓" : saveError ? "重试保存" : "保存"
            }
          ),
          onSaveNote && noteDraft === void 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "ie-save", onClick: () => setNoteDraft(note), title: "读完解释，写下自己的想法（保存在这处划线上）", children: note ? "改笔记" : "笔记" }),
          reused && !loading && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "ie-save", onClick: regenerate, title: "这条是之前保存的结果；点这里重新查询 / 生成（会调用一次 API，新结果保存后替换旧的）", children: "重新生成" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              className: `ie-inline-type${showType ? " ie-on" : ""}`,
              onClick: () => setShowType((v) => !v),
              title: "字号 / 行距",
              children: "Aa"
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "ie-inline-close", onClick: onClose, title: "关闭", children: "✕" })
        ] }),
        showType && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "ie-typo", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "ie-typo-label", children: "字号" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              onClick: () => updatePrefs({ fontSize: clamp(prefs.fontSize - FONT_SIZE.step, FONT_SIZE.min, FONT_SIZE.max) }),
              disabled: prefs.fontSize <= FONT_SIZE.min,
              title: "缩小",
              children: "−"
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "ie-typo-val", children: prefs.fontSize }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              onClick: () => updatePrefs({ fontSize: clamp(prefs.fontSize + FONT_SIZE.step, FONT_SIZE.min, FONT_SIZE.max) }),
              disabled: prefs.fontSize >= FONT_SIZE.max,
              title: "放大",
              children: "+"
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "ie-typo-gap" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "ie-typo-label", children: "行距" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              onClick: () => updatePrefs({ lineHeight: round1(clamp(prefs.lineHeight - LINE_HEIGHT.step, LINE_HEIGHT.min, LINE_HEIGHT.max)) }),
              disabled: prefs.lineHeight <= LINE_HEIGHT.min,
              title: "收紧",
              children: "−"
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "ie-typo-val", children: prefs.lineHeight.toFixed(1) }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              onClick: () => updatePrefs({ lineHeight: round1(clamp(prefs.lineHeight + LINE_HEIGHT.step, LINE_HEIGHT.min, LINE_HEIGHT.max)) }),
              disabled: prefs.lineHeight >= LINE_HEIGHT.max,
              title: "放宽",
              children: "+"
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "ie-typo-reset", onClick: resetType, disabled: isDefaultType, children: "重置" })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs(
          "div",
          {
            className: "ie-inline-body",
            ref: bodyRef,
            onScroll: onBodyScroll,
            style: {
              ["--ie-font-size"]: `${prefs.fontSize}px`,
              ["--ie-line-height"]: String(prefs.lineHeight)
            },
            children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx(Pronunciation, { text: highlight.text, sound: extensionSound }),
              messages.map((m, i) => {
                if (m.role === "system") return null;
                if (i === 0 && m.role === "user" && highlight.action.mode === "run") return null;
                return m.role === "user" ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "ie-msg-user", children: m.content.length > 300 ? m.content.slice(0, 300) + "…" : m.content }, i) : /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "ie-msg-assistant", children: /* @__PURE__ */ jsxRuntimeExports.jsx(Markdown, { text: m.content }) }, i);
              }),
              streaming && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "ie-msg-assistant ie-streaming", children: /* @__PURE__ */ jsxRuntimeExports.jsx(Markdown, { text: streaming }) }),
              loading && !streaming && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "ie-loading", children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "ie-spinner" }),
                highlight.action.kind === "dictionary" ? "正在查词典…" : "AI 正在思考…"
              ] }),
              error && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "ie-error", children: [
                error,
                needsKey && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
                  " ",
                  /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "ie-settings-link", onClick: openSettings, children: "去设置" })
                ] })
              ] })
            ]
          }
        ),
        onSaveNote && (noteDraft !== void 0 || note) && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "ie-inline-note", children: noteDraft === void 0 ? /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "ie-inline-note-text", title: "点击修改笔记", onClick: () => setNoteDraft(note), children: [
          "📝 ",
          note
        ] }) : /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "textarea",
            {
              className: "ie-note-input",
              rows: 3,
              maxLength: NOTE_MAX,
              autoFocus: true,
              placeholder: "看完解释，写下你的想法…（Ctrl/Cmd+Enter 保存）",
              value: noteDraft,
              onChange: (e) => setNoteDraft(e.target.value),
              onKeyDown: (e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  void saveNote();
                }
                if (e.key === "Escape") {
                  e.stopPropagation();
                  setNoteDraft(void 0);
                }
              }
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "ie-note-row", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "ie-note-count", children: noteError ? "保存失败，请重试" : `${noteDraft.length}/${NOTE_MAX}` }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { flex: 1 } }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "ie-note-cancel", onClick: () => setNoteDraft(void 0), children: "取消" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "ie-note-save", onClick: () => void saveNote(), children: "保存" })
          ] })
        ] }) }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "ie-inline-footer", children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "ie-input-row", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "textarea",
            {
              className: "ie-input",
              rows: 1,
              placeholder: "继续追问…",
              value: input,
              onChange: (e) => setInput(e.target.value),
              onKeyDown: (e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }
            }
          ),
          loading ? /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "ie-send ie-stop", onClick: stop, title: "停止生成", children: "■" }) : /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "ie-send", onClick: send, disabled: !input.trim(), title: "发送", children: "➤" })
        ] }) }),
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "div",
          {
            className: "ie-resize-handle",
            title: "拖动调整大小（双击恢复默认）",
            onPointerDown: startResize,
            onDoubleClick: resetSize
          }
        )
      ]
    }
  );
}
export {
  InlineExplanation as I,
  SHADOW_CSS as S
};
