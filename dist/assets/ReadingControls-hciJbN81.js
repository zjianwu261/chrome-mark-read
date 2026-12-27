import { r as reactExports, j as jsxRuntimeExports, N as NOTE_MAX, e as editHighlights, d as dropExplain, p as pushExplain, c as clientExports } from "./idb-CnXp8Jd6.js";
import { I as InlineExplanation, S as SHADOW_CSS } from "./InlineExplanation-Dl8cDr5_.js";
import { d as defaultActions, D as DEFAULT_ACTIONS, g as getSettings, o as onSettingsChanged } from "./history-DhTeAvVJ.js";
import { a as Markdown } from "./Markdown-CW9qZT3w.js";
import { S as SIZE, W as WIDTHS, T as THEMES } from "./ResizeHandle-BTPV9rje.js";
import { u as useDismiss } from "./useDismiss-CoMe2WjP.js";
const isField = (el) => el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
const keyOf = (e) => e.key.length === 1 ? e.key.toUpperCase() : /^(?:Key|Digit)(.)$/.exec(e.code)?.[1];
function Toolbar(props) {
  const others = props.actions.filter((a) => a.enabled && a.id !== "explain" && a.kind !== "dictionary");
  let n = 0;
  const buttons = [
    { id: "explain", label: "解释", hotkey: "E", title: "解释", saved: props.savedLabels?.has("解释"), run: props.onExplain },
    ...props.highlightLabel ? [{ id: "highlight", label: props.highlightLabel, hotkey: "H", title: props.highlightLabel, run: props.onHighlight }] : [],
    // 笔记 lives in the explanation panel (write after reading); an existing mark can still edit its note here.
    ...props.highlightLabel === "取消高亮" && props.onNote ? [{ id: "note", label: "笔记", hotkey: "N", title: "写笔记", run: props.onNote }] : [],
    // The user's own buttons: 1, 2, 3 … in their order.
    ...others.map((action) => {
      const anki = action.kind === "anki";
      return {
        id: action.id,
        label: action.label,
        hotkey: anki ? "A" : ++n < 10 ? String(n) : void 0,
        saved: !anki && props.savedLabels?.has(action.label),
        title: anki ? "高亮并加入 Anki（需要打开 Anki 并安装 AnkiConnect）" : action.label,
        run: () => props.onAction(action)
      };
    }),
    { id: "copy", label: "复制", hotkey: "C", title: "复制选中的文字", run: props.onCopy }
  ];
  const current = reactExports.useRef(buttons);
  current.current = buttons;
  reactExports.useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || isField(e.composedPath()[0])) return;
      const key = keyOf(e);
      const hit = key && current.current.find((b) => b.hotkey === key);
      if (!hit) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      hit.run();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
  return /* @__PURE__ */ jsxRuntimeExports.jsxs(
    "div",
    {
      className: "ie-toolbar",
      style: { left: props.x, top: props.y },
      onMouseDown: (event) => event.preventDefault(),
      children: [
        buttons.map((b) => /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { onClick: b.run, "aria-keyshortcuts": b.hotkey, title: (b.saved ? "已保存过：直接查看" : b.title) + (b.hotkey ? `（按 ${b.hotkey}）` : ""), children: [
          b.label,
          b.saved && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "ie-saved-dot", "aria-label": "已保存" }),
          b.hotkey && /* @__PURE__ */ jsxRuntimeExports.jsx("kbd", { className: "ie-key", "aria-hidden": true, children: b.hotkey })
        ] }, b.id)),
        props.status && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "ie-toolbar-status", role: "status", children: props.status })
      ]
    }
  );
}
function NoteEditor({ x, y, initial, onSave, onCancel, explains, onRemoveExplain }) {
  const [text, setText] = reactExports.useState(initial);
  const [list, setList] = reactExports.useState(explains ?? []);
  const area = reactExports.useRef(null);
  reactExports.useEffect(() => {
    const el = area.current;
    el?.focus({ preventScroll: true });
    el?.setSelectionRange(el.value.length, el.value.length);
  }, []);
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "ie-note", style: { left: x, top: y }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx(
      "textarea",
      {
        ref: area,
        className: "ie-note-input",
        value: text,
        maxLength: NOTE_MAX,
        rows: 4,
        placeholder: "写点笔记…",
        onChange: (e) => setText(e.target.value),
        onKeyDown: (e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            onSave(text.trim());
          } else if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            onCancel();
          }
        }
      }
    ),
    list.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "ie-note-explains", children: list.map((e, i) => /* @__PURE__ */ jsxRuntimeExports.jsxs("details", { open: true, className: "ie-note-explain", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("summary", { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { children: [
          e.action,
          " · ",
          new Date(e.at).toLocaleDateString("zh-CN")
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { title: "删除这条解释", onClick: (ev) => {
          ev.preventDefault();
          void onRemoveExplain?.(i).then(() => setList((l) => l.filter((_, j) => j !== i)));
        }, children: "✕" })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(Markdown, { text: e.text })
    ] }, `${e.at}-${i}`)) }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "ie-note-row", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "ie-note-count", children: [
        text.length,
        "/",
        NOTE_MAX
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { flex: 1 } }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "ie-note-cancel", onClick: onCancel, children: "取消" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "ie-note-save", onClick: () => onSave(text.trim()), children: "保存" })
    ] })
  ] });
}
function isContextInvalidated(error) {
  return error instanceof Error && error.message.includes("Extension context invalidated");
}
function hasExtensionContext() {
  try {
    return Boolean(chrome.runtime?.id && chrome.runtime.getURL(""));
  } catch (error) {
    if (isContextInvalidated(error)) return false;
    throw error;
  }
}
function removeExtensionListener(remove) {
  try {
    if (hasExtensionContext()) remove();
  } catch (error) {
    if (!isContextInvalidated(error)) throw error;
  }
}
function caretAtPoint(x, y) {
  const doc = document;
  try {
    const pos = doc.caretPositionFromPoint?.(x, y);
    if (pos) {
      const r = document.createRange();
      r.setStart(pos.offsetNode, pos.offset);
      r.collapse(true);
      return r;
    }
    return doc.caretRangeFromPoint?.(x, y) ?? null;
  } catch {
    return null;
  }
}
function rangeAtPoint(ranges, x, y) {
  const caret = caretAtPoint(x, y);
  if (!caret) return;
  for (const [id, r] of ranges) {
    try {
      if (!r.isPointInRange(caret.startContainer, caret.startOffset)) continue;
      if (Array.from(r.getClientRects()).some((q) => x >= q.left - 1 && x <= q.right + 1 && y >= q.top - 1 && y <= q.bottom + 1)) return [id, r];
    } catch {
    }
  }
}
const SKIP_TAGS = /* @__PURE__ */ new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "TEXTAREA"]);
const squash = (s) => s.replace(/\s+/g, "");
class TextIndex {
  constructor(root) {
    this.root = root;
    this.flat = this.nodes().map((n) => {
      const s = squash(n.data);
      this.sizes.set(n, { raw: n.data.length, size: s.length });
      return s;
    }).join("");
  }
  flat;
  /** Length without whitespace per text node (dropped when a node is split). */
  sizes = /* @__PURE__ */ new WeakMap();
  nodes() {
    const doc = this.root.ownerDocument ?? this.root;
    const walker = doc.createTreeWalker(this.root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => SKIP_TAGS.has(n.parentElement?.tagName ?? "") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
    });
    const out = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode()) out.push(n);
    return out;
  }
  sizeOf(n) {
    const known = this.sizes.get(n);
    if (known?.raw === n.data.length) return known.size;
    const size = squash(n.data).length;
    this.sizes.set(n, { raw: n.data.length, size });
    return size;
  }
  /**
   * Locate `text`. When it occurs more than once, the occurrence whose preceding text best
   * matches `prefix` wins.
   */
  find(text, prefix = "") {
    const target = squash(text);
    if (!target) return null;
    const { flat } = this;
    const before = squash(prefix).slice(-40);
    let best = -1;
    let bestScore = -1;
    for (let at = flat.indexOf(target); at >= 0; at = flat.indexOf(target, at + 1)) {
      let score = 0;
      while (score < before.length && flat[at - 1 - score] === before[before.length - 1 - score]) score++;
      if (score > bestScore) {
        best = at;
        bestScore = score;
      }
      if (score === before.length) break;
    }
    if (best < 0) return null;
    return this.rangeOf(best, best + target.length - 1);
  }
  /** Range over the characters `first`…`last` (positions in the text without whitespace). */
  rangeOf(first, last) {
    const range = (this.root.ownerDocument ?? this.root).createRange();
    let at = 0;
    let started = false;
    for (const n of this.nodes()) {
      const size = this.sizeOf(n);
      if (!started && first < at + size) {
        range.setStart(n, nthChar(n.data, first - at));
        started = true;
      }
      if (last < at + size) {
        range.setEnd(n, nthChar(n.data, last - at) + 1);
        return range;
      }
      at += size;
    }
    return null;
  }
}
function nthChar(data, k) {
  for (let i = 0; i < data.length; i++) if (!/\s/.test(data[i]) && k-- === 0) return i;
  return data.length;
}
const findTextRange = (root, text, prefix = "") => new TextIndex(root).find(text, prefix);
function anchor(node, offset) {
  const path = [];
  while (node !== document.body) {
    const parent = node.parentNode;
    if (!parent) return;
    path.unshift(Array.prototype.indexOf.call(parent.childNodes, node));
    node = parent;
  }
  return { path, offset };
}
function resolve(point) {
  return point.path.reduce(
    (node, index) => node?.childNodes[index],
    document.body
  );
}
function webHighlights() {
  if (typeof Highlight !== "function" || !CSS.highlights || !document.body) return;
  const key = "web-highlights:" + location.href.split("#")[0];
  const ink = new Highlight();
  CSS.highlights.set("insta-web-mark", ink);
  const noteInk = new Highlight();
  CSS.highlights.set("insta-web-mark-note", noteInk);
  let marks = {};
  const painted = /* @__PURE__ */ new Map();
  function paint(saved) {
    marks = saved;
    ink.clear();
    noteInk.clear();
    painted.clear();
    let index;
    for (const [id, mark] of Object.entries(marks)) {
      let range = null;
      const start = resolve(mark.start);
      const end = resolve(mark.end);
      if (start && end) {
        try {
          const r = document.createRange();
          r.setStart(start, mark.start.offset);
          r.setEnd(end, mark.end.offset);
          if (r.toString() === mark.text) range = r;
        } catch {
        }
      }
      range ??= (index ??= new TextIndex(document.body)).find(mark.text, mark.prefix);
      if (range) {
        ink.add(range);
        if (mark.note || mark.explain?.length) noteInk.add(range);
        painted.set(id, range);
      }
    }
  }
  let changed = false;
  const listener = (changes, area) => {
    if (area !== "local" || !changes[key]) return;
    changed = true;
    paint(changes[key].newValue ?? {});
  };
  chrome.storage.onChanged.addListener(listener);
  void chrome.storage.local.get(key).then((data) => {
    if (!changed) paint(data[key] ?? {});
  }).catch((error) => {
    if (!isContextInvalidated(error)) console.error(error);
  });
  const action = (range) => {
    const start = anchor(range.startContainer, range.startOffset);
    const end = anchor(range.endContainer, range.endOffset);
    if (!start || !end) return;
    const mark = { start, end, text: range.toString() };
    const newId = JSON.stringify([start, end]);
    let existing = Object.prototype.hasOwnProperty.call(marks, newId) ? newId : void 0;
    for (const [other, r] of painted) {
      if (existing) break;
      if (r.compareBoundaryPoints(Range.START_TO_START, range) <= 0 && r.compareBoundaryPoints(Range.END_TO_END, range) >= 0) existing = other;
    }
    const sameText = (a, b) => (a ?? "").replace(/\s+/g, " ").trim() === b.replace(/\s+/g, " ").trim();
    const exact = existing && sameText(marks[existing]?.text, mark.text) ? existing : void 0;
    const edit = (change) => editHighlights(key.slice("web-highlights:".length), change);
    return {
      label: existing ? "取消高亮" : "高亮",
      apply: () => edit((saved) => {
        if (existing) delete saved[existing];
        else saved[newId] = mark;
      }),
      note: existing ? marks[existing]?.note : void 0,
      setNote: (text) => edit((saved) => {
        const target = existing && saved[existing] || (saved[newId] ??= mark);
        if (text) target.note = text;
        else delete target.note;
      }),
      explains: exact ? marks[exact]?.explain : marks[newId]?.explain,
      addExplain: (entry) => edit((saved) => {
        const target = exact && saved[exact] || (saved[newId] ??= mark);
        target.explain = pushExplain(target.explain, entry);
      }),
      removeExplain: (match) => edit((saved) => {
        const id = exact || newId;
        const target = saved[id];
        if (!target) return;
        const left = dropExplain(target.explain, match);
        if (left) target.explain = left;
        else delete target.explain;
        if (!exact && !target.note && !target.explain) delete saved[id];
      })
    };
  };
  const at = (x, y) => {
    const hit = rangeAtPoint(painted, x, y);
    const act = hit && action(hit[1]);
    return act ? { ...act, range: hit[1] } : void 0;
  };
  const onMessage = (msg, _sender, respond) => {
    if (msg?.type !== "HIGHLIGHT_TEXT") return;
    const range = findTextRange(document.body, msg.text, msg.prefix);
    const act = range && action(range);
    if (!act) {
      respond({ ok: false, error: "在网页原文里没找到这段文字，请直接在网页上划线高亮。" });
      return;
    }
    if (act.label === "取消高亮") {
      respond({ ok: true });
      return;
    }
    act.apply().then(() => respond({ ok: true }), (e) => respond({ ok: false, error: String(e) }));
    return true;
  };
  chrome.runtime.onMessage.addListener(onMessage);
  return {
    dispose: () => {
      removeExtensionListener(() => chrome.storage.onChanged.removeListener(listener));
      removeExtensionListener(() => chrome.runtime.onMessage.removeListener(onMessage));
      if (CSS.highlights.get("insta-web-mark") === ink) CSS.highlights.delete("insta-web-mark");
      if (CSS.highlights.get("insta-web-mark-note") === noteInk) CSS.highlights.delete("insta-web-mark-note");
    },
    action,
    at
  };
}
const TOOLBAR_WIDTH = 350;
const MIN_SELECTION_LEN = 1;
function pseudoRange(text, rects) {
  const fake = {
    getClientRects: () => rects(),
    getBoundingClientRect: () => {
      const r = rects();
      if (!r.length) return new DOMRect();
      const left = Math.min(...r.map((x) => x.left)), top = Math.min(...r.map((x) => x.top));
      return new DOMRect(left, top, Math.max(...r.map((x) => x.right)) - left, Math.max(...r.map((x) => x.bottom)) - top);
    },
    toString: () => text,
    commonAncestorContainer: document.body,
    cloneRange: () => fake
  };
  return fake;
}
function isEditableTarget(node) {
  let el = node && node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
  while (el) {
    const tag = el.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || el.isContentEditable) return true;
    el = el.parentElement;
  }
  return false;
}
function extractSurroundingContext(range) {
  try {
    let node = range.commonAncestorContainer;
    if (node.nodeType === Node.TEXT_NODE) node = node.parentElement;
    const blockTags = ["P", "DIV", "SECTION", "ARTICLE", "LI", "TD", "TH", "BLOCKQUOTE", "PRE", "H1", "H2", "H3", "H4", "H5", "H6", "MAIN", "ASIDE", "FOOTER", "HEADER"];
    let el = node;
    while (el && !blockTags.includes(el.tagName)) el = el.parentElement;
    if (!el) return "";
    const before = document.createRange();
    before.selectNodeContents(el);
    before.setEnd(range.startContainer, range.startOffset);
    const after = document.createRange();
    after.selectNodeContents(el);
    after.setStart(range.endContainer, range.endOffset);
    const read = (part) => {
      if (!el.closest(".textLayer")) return part.toString();
      const fragment = part.cloneContents();
      fragment.querySelectorAll("br").forEach((br) => br.replaceWith("\n"));
      return fragment.textContent ?? "";
    };
    const prefix = read(before);
    const suffix = read(after);
    return [
      prefix.length > 1e3 ? "…" + prefix.slice(-1e3) : prefix,
      read(range),
      suffix.length > 1e3 ? suffix.slice(0, 1e3) + "…" : suffix
    ].join("").trim();
  } catch {
    return "";
  }
}
function usableRects(range) {
  try {
    return Array.from(range.getClientRects()).filter((r) => r.width > 0 && r.height > 0);
  } catch {
    return [];
  }
}
function rangeMenuPos(range, place = "below") {
  const rects = usableRects(range);
  if (rects.length === 0) {
    return { x: window.scrollX + 32, y: window.scrollY + 120 };
  }
  const last = rects[rects.length - 1];
  const first = rects[0];
  const maxX = window.scrollX + window.innerWidth - TOOLBAR_WIDTH - 12;
  const anchor2 = place === "above" ? first : last;
  const x = Math.max(window.scrollX + 8, Math.min((anchor2.left + anchor2.right) / 2 + window.scrollX - TOOLBAR_WIDTH / 2, maxX));
  if (place === "above" && first.top > 52) return { x, y: first.top + window.scrollY - 46 };
  return { x, y: last.bottom + window.scrollY + 8 };
}
function Root({ host, isPdf, checkContext, getHighlightAction, acceptRange, getMarkAtPoint, getSource, subscribe }) {
  const [selection, setSelection] = reactExports.useState(null);
  const [menuPos, setMenuPos] = reactExports.useState(null);
  const [explanation, setExplanation] = reactExports.useState(null);
  const [noteEdit, setNoteEdit] = reactExports.useState(null);
  const [actions, setActions] = reactExports.useState(defaultActions);
  const idRef = reactExports.useRef(0);
  const [status, setStatus] = reactExports.useState("");
  const webInk = reactExports.useRef(void 0);
  reactExports.useEffect(() => {
    if (isPdf || getHighlightAction || !checkContext()) return;
    webInk.current = webHighlights();
    return () => webInk.current?.dispose();
  }, [isPdf, checkContext, getHighlightAction]);
  const explain = actions.find((action) => action.id === "explain") ?? DEFAULT_ACTIONS[0];
  const actionForSavedRef = reactExports.useRef(() => explain);
  actionForSavedRef.current = (label) => {
    if (label === "解释") return { ...explain, label: "解释", mode: "run", kind: void 0 };
    return actions.find((a) => a.label === label && a.kind !== "anki") ?? { ...explain, id: `saved:${label}`, label, mode: "run", kind: void 0 };
  };
  reactExports.useEffect(() => {
    if (!checkContext()) return;
    let alive = true;
    getSettings().then((s) => {
      if (alive) setActions(s.actions);
    }).catch(() => {
    });
    const off = onSettingsChanged((s) => setActions(s.actions));
    return () => {
      alive = false;
      removeExtensionListener(off);
    };
  }, [checkContext]);
  const dismiss = reactExports.useCallback(() => {
    ++idRef.current;
    setMenuPos(null);
    setExplanation(null);
    setSelection(null);
    setNoteEdit(null);
  }, []);
  reactExports.useEffect(() => {
    if (!checkContext()) return;
    const onExplain = (msg, _sender, respond) => {
      if (msg?.type !== "EXPLAIN_SELECTION") return;
      const sel = window.getSelection();
      const range = sel?.rangeCount && sel.toString().trim() === msg.text ? sel.getRangeAt(0).cloneRange() : null;
      if (!host.isConnected || document.contentType === "application/pdf" || !range || !usableRects(range).length) {
        respond({ opened: false });
        return;
      }
      setSelection({
        id: ++idRef.current,
        range,
        text: msg.text,
        context: !isEditableTarget(range.commonAncestorContainer) ? extractSurroundingContext(range) : "",
        highlightAction: isPdf ? void 0 : getHighlightAction ? getHighlightAction(range) : webInk.current?.action(range)
      });
      setMenuPos(null);
      setExplanation({ ...explain, label: "解释", mode: "run", kind: void 0 });
      respond({ opened: true });
    };
    chrome.runtime.onMessage.addListener(onExplain);
    return () => removeExtensionListener(() => chrome.runtime.onMessage.removeListener(onExplain));
  }, [explain, host, checkContext, isPdf, getHighlightAction]);
  reactExports.useEffect(() => {
    const onMouseUp = (e) => {
      if (e.button !== 0) return;
      if (e.composedPath().includes(host)) return;
      const { clientX, clientY, pageX, pageY } = e;
      const target = e.target;
      setTimeout(() => {
        if (!checkContext()) return;
        const sel = window.getSelection();
        const text = sel?.toString().trim() ?? "";
        if (sel && !sel.isCollapsed && text.length >= MIN_SELECTION_LEN && sel.rangeCount > 0) {
          const range = sel.getRangeAt(0).cloneRange();
          if (usableRects(range).length === 0) return;
          if (isEditableTarget(range.commonAncestorContainer)) return;
          if (acceptRange && !acceptRange(range)) {
            dismiss();
            return;
          }
          setSelection({
            id: ++idRef.current,
            range,
            text,
            context: extractSurroundingContext(range),
            highlightAction: isPdf ? window.pdfHighlightAction?.(range) : getHighlightAction ? getHighlightAction(range) : webInk.current?.action(range)
          });
          setStatus("");
          setMenuPos(rangeMenuPos(range));
          setExplanation(null);
          return;
        }
        const hit = !target?.closest?.("a,button,input,textarea,select,summary") ? (isPdf ? window.pdfMarkAtPoint : getMarkAtPoint ?? webInk.current?.at)?.(clientX, clientY) : void 0;
        dismiss();
        if (hit?.range && usableRects(hit.range).length) {
          const range = hit.range.cloneRange();
          setSelection({
            id: ++idRef.current,
            range,
            text: range.toString().trim(),
            context: extractSurroundingContext(range),
            highlightAction: hit
          });
          setStatus("");
          const latest = hit.explains?.[hit.explains.length - 1];
          setMenuPos(rangeMenuPos(range, latest ? "above" : "below"));
          if (latest) setExplanation(actionForSavedRef.current(latest.action));
        } else if (hit?.setNote) {
          setNoteEdit({ x: pageX - 20, y: pageY + 12, action: hit });
        }
      }, 0);
    };
    document.addEventListener("mouseup", onMouseUp, true);
    return () => document.removeEventListener("mouseup", onMouseUp, true);
  }, [host, dismiss, isPdf, checkContext, getHighlightAction, acceptRange, getMarkAtPoint]);
  reactExports.useEffect(() => {
    if (!subscribe) return;
    return subscribe((s) => {
      if (!s) {
        dismiss();
        return;
      }
      const range = pseudoRange(s.text, s.rects);
      if (!usableRects(range).length) return;
      dismiss();
      setSelection({ id: ++idRef.current, range, text: s.text, context: s.context, highlightAction: s.highlightAction });
      setStatus("");
      const latest = s.opened ? s.highlightAction?.explains?.[s.highlightAction.explains.length - 1] : void 0;
      setMenuPos(rangeMenuPos(range, latest ? "above" : "below"));
      if (latest) setExplanation(actionForSavedRef.current(latest.action));
    });
  }, [subscribe, dismiss]);
  reactExports.useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      if (noteEdit) setNoteEdit(null);
      else if (explanation) setExplanation(null);
      else dismiss();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [explanation, noteEdit, dismiss]);
  const addToAnki = async (sel) => {
    const id = idRef.current;
    setStatus("正在加入 Anki…");
    try {
      if (sel.highlightAction?.label === "高亮") await sel.highlightAction.apply();
    } catch {
    }
    const src = getSource?.() ?? { url: location.href, title: document.title };
    let res;
    try {
      res = await chrome.runtime.sendMessage({ type: "ANKI_ADD", text: sel.text, context: sel.context, url: src.url, title: src.title });
    } catch {
      res = { ok: false, error: "扩展已更新，请刷新页面后重试。" };
    }
    if (id !== idRef.current) return;
    if (res?.ok) {
      setStatus(res.message ?? "已加入 Anki ✓");
      setTimeout(() => {
        if (id !== idRef.current) return;
        window.getSelection()?.removeAllRanges();
        dismiss();
      }, 1500);
    } else {
      setStatus(res?.error ?? "加入 Anki 失败");
    }
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
    menuPos && selection && /* @__PURE__ */ jsxRuntimeExports.jsx(
      Toolbar,
      {
        x: menuPos.x,
        y: menuPos.y,
        status,
        actions,
        savedLabels: new Set((selection.highlightAction?.explains ?? []).map((e) => e.action)),
        onAction: (action) => {
          if (action.kind === "anki") {
            void addToAnki(selection);
            return;
          }
          setMenuPos(null);
          setExplanation(action);
        },
        onExplain: () => {
          setMenuPos(null);
          setExplanation({ ...explain, label: "解释", mode: "run", kind: void 0 });
        },
        onCopy: async () => {
          const text = selection.range.toString() || selection.text;
          let ok = false;
          try {
            await navigator.clipboard.writeText(text);
            ok = true;
          } catch {
            try {
              const sel = window.getSelection();
              sel?.removeAllRanges();
              sel?.addRange(selection.range);
              ok = document.execCommand("copy");
            } catch {
            }
          }
          setStatus(ok ? "已复制" : "复制失败，请用 Ctrl/Cmd+C");
          const id = idRef.current;
          if (ok) setTimeout(() => {
            if (idRef.current === id) dismiss();
          }, 700);
        },
        highlightLabel: selection.highlightAction?.label,
        onNote: selection.highlightAction?.setNote ? () => {
          setNoteEdit({ x: menuPos.x, y: menuPos.y, action: selection.highlightAction });
          setMenuPos(null);
        } : void 0,
        onHighlight: async () => {
          try {
            await selection.highlightAction?.apply();
            window.getSelection()?.removeAllRanges();
            dismiss();
          } catch {
            setStatus("未能保存高亮，请重试。");
          }
        }
      }
    ),
    noteEdit && /* @__PURE__ */ jsxRuntimeExports.jsx(
      NoteEditor,
      {
        explains: noteEdit.action.explains,
        onRemoveExplain: noteEdit.action.removeExplain,
        x: noteEdit.x,
        y: noteEdit.y,
        initial: noteEdit.action.note ?? "",
        onCancel: () => setNoteEdit(null),
        onSave: async (text) => {
          try {
            await noteEdit.action.setNote?.(text);
            window.getSelection()?.removeAllRanges();
            dismiss();
          } catch {
            setStatus("未能保存笔记，请重试。");
          }
        }
      },
      `${noteEdit.x}-${noteEdit.y}`
    ),
    explanation && selection && /* @__PURE__ */ jsxRuntimeExports.jsx(
      InlineExplanation,
      {
        highlight: { ...selection, action: explanation },
        onSave: selection.highlightAction?.addExplain,
        saved: selection.highlightAction?.explains,
        onRemoveSaved: selection.highlightAction?.removeExplain,
        note: selection.highlightAction?.note,
        onSaveNote: selection.highlightAction?.setNote,
        source: getSource?.(),
        checkContext,
        onClose: () => setExplanation(null)
      },
      `${selection.id}-${explanation.id}`
    )
  ] });
}
function mountToolbar(props) {
  const host = document.createElement("div");
  host.id = "instaexplain-host";
  document.documentElement.appendChild(host);
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = SHADOW_CSS;
  const container = document.createElement("div");
  shadow.append(style, container);
  const root = clientExports.createRoot(container);
  root.render(reactExports.createElement(Root, { ...props, host, isPdf: false, checkContext: () => true }));
  return () => {
    queueMicrotask(() => root.unmount());
    host.remove();
  };
}
const edge = (part) => `color-mix(in srgb, currentColor ${part}%, transparent)`;
const PANEL = 290;
function Row({ label, children }) {
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex items-center gap-3", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "w-8 flex-none opacity-60", children: label }),
    children
  ] });
}
function ReadingControls({ prefs, onChange, width = true, sidebar = false, className = "", children }) {
  const [at, setAt] = reactExports.useState();
  const box = reactExports.useRef(null);
  const close = () => setAt(void 0);
  useDismiss(!!at, box, close, { scroll: false });
  reactExports.useEffect(() => {
    if (!at) return;
    window.addEventListener("resize", close);
    return () => window.removeEventListener("resize", close);
  }, [at]);
  const toggle = (e) => {
    if (at) return close();
    const r = e.currentTarget.getBoundingClientRect();
    setAt({ left: Math.max(8, Math.min(r.left, document.documentElement.clientWidth - PANEL - 8)), top: r.bottom + 4 });
  };
  const btn = (on, more = {}) => ({
    border: `1px solid ${edge(18)}`,
    background: on ? edge(9) : "transparent",
    fontWeight: on ? 600 : void 0,
    padding: "3px 7px",
    lineHeight: 1.3,
    whiteSpace: "nowrap",
    ...more
  });
  const joined = (i, n) => ({ marginLeft: i ? -1 : 0, borderRadius: i === 0 ? "6px 0 0 6px" : i === n - 1 ? "0 6px 6px 0" : 0 });
  const alone = { borderRadius: 6 };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { ref: box, className: "flex-none", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", "data-page-settings": true, "aria-expanded": !!at, className, title: "页面设置：字体、字号、宽度、配色…", onClick: toggle, children: "页面设置" }),
    at && /* @__PURE__ */ jsxRuntimeExports.jsxs(
      "div",
      {
        "data-reading-controls": true,
        className: "fixed z-50 space-y-2.5 overflow-y-auto rounded-lg border p-3 text-[12px] shadow-lg",
        style: { ...at, width: PANEL, maxWidth: "calc(100vw - 16px)", maxHeight: `calc(100vh - ${at.top + 8}px)`, background: "var(--bg)", color: "var(--fg)", borderColor: "var(--line)" },
        children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(Row, { label: "字体", children: /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "flex", role: "group", "aria-label": "字体", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { style: btn(prefs.font === "sans", joined(0, 2)), "aria-pressed": prefs.font === "sans", onClick: () => onChange({ font: "sans" }), children: "无衬线" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { style: btn(prefs.font === "serif", { ...joined(1, 2), fontFamily: "serif" }), "aria-pressed": prefs.font === "serif", onClick: () => onChange({ font: "serif" }), children: "衬线" })
          ] }) }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(Row, { label: "字号", children: /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "flex items-center gap-1", role: "group", "aria-label": "字号", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { style: btn(false, alone), className: "disabled:opacity-40", disabled: prefs.size <= SIZE.min, onClick: () => onChange({ size: prefs.size - 1 }), title: "缩小", children: "A−" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "w-6 text-center tabular-nums", children: prefs.size }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { style: btn(false, alone), className: "disabled:opacity-40", disabled: prefs.size >= SIZE.max, onClick: () => onChange({ size: prefs.size + 1 }), title: "放大", children: "A+" })
          ] }) }),
          width && /* @__PURE__ */ jsxRuntimeExports.jsx(Row, { label: "宽度", children: /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "flex", role: "group", "aria-label": "正文宽度", title: "正文宽度", children: Object.keys(WIDTHS).map((w, i, all) => /* @__PURE__ */ jsxRuntimeExports.jsx("button", { "data-width": w, style: btn(prefs.width === w, joined(i, all.length)), "aria-pressed": prefs.width === w, onClick: () => onChange({ width: w }), children: WIDTHS[w].label }, w)) }) }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(Row, { label: "配色", children: /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "flex items-center gap-2", role: "group", "aria-label": "配色", children: Object.keys(THEMES).map((t) => /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              onClick: () => onChange({ theme: t }),
              "aria-pressed": prefs.theme === t,
              title: THEMES[t].label,
              "aria-label": THEMES[t].label,
              className: "h-5 w-5 rounded-full border-2",
              style: { background: THEMES[t].swatch, borderColor: prefs.theme === t ? "#2563eb" : "#c7c7cc" }
            },
            t
          )) }) }),
          sidebar && /* @__PURE__ */ jsxRuntimeExports.jsx(Row, { label: "批注", children: /* @__PURE__ */ jsxRuntimeExports.jsx("button", { "data-sidebar-toggle": true, style: btn(prefs.sidebar, alone), "aria-pressed": prefs.sidebar, onClick: () => onChange({ sidebar: !prefs.sidebar }), children: prefs.sidebar ? "隐藏批注栏" : "显示批注栏" }) }),
          children
        ]
      }
    )
  ] });
}
export {
  ReadingControls as R,
  TextIndex as T,
  mountToolbar as m,
  rangeAtPoint as r,
  squash as s
};
