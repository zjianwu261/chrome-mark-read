import { j as jsxRuntimeExports, r as reactExports, c as clientExports } from "./index-Zg-FVpX6.js";
import { o as openSavedPages } from "./openSaved-Da-QRjnv.js";
import { N as NOTE_MAX, e as editHighlights, d as dropExplain, p as pushExplain, g as getArticle, a as putArticle, L as LOCAL_HL_PREFIX, S as SAVED_PAGES_KEY } from "./idb-DAQptKq1.js";
import { I as InlineExplanation, S as SHADOW_CSS } from "./styles-CqHOos-F.js";
import { d as defaultActions, D as DEFAULT_ACTIONS, g as getSettings, o as onSettingsChanged } from "./storage-DVMC2nf4.js";
import { M as Markdown, a as MARKDOWN_CSS } from "./markdownCss-BV1weE1u.js";
import { D as DEFAULT_PREFS, l as loadPrefs, o as onPrefsChanged, p as posKey, R as READ_DONE, S as SIZE, W as WIDTHS, T as THEMES, s as setArchived, a as Stars, b as setRating, c as ResizeHandle, N as NOTES_WIDTH, d as savePrefs } from "./readerPrefs-ysAF-Lz2.js";
import { l as listPages } from "./pages-D5iMQoYI.js";
const SKIP_TAGS = /* @__PURE__ */ new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "TEXTAREA"]);
const squash = (s) => s.replace(/\s+/g, "");
function findTextRange(root, text, prefix = "") {
  const target = squash(text);
  if (!target) return null;
  const doc = root.ownerDocument ?? root;
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => {
      var _a;
      return SKIP_TAGS.has(((_a = n.parentElement) == null ? void 0 : _a.tagName) ?? "") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
    }
  });
  let flat = "";
  const nodes = [];
  const offsets = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const data = n.data;
    for (let i = 0; i < data.length; i++) {
      if (/\s/.test(data[i])) continue;
      flat += data[i];
      nodes.push(n);
      offsets.push(i);
    }
  }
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
  const last = best + target.length - 1;
  const range = doc.createRange();
  range.setStart(nodes[best], offsets[best]);
  range.setEnd(nodes[last], offsets[last] + 1);
  return range;
}
const DROP = "script,style,link,meta,iframe,frame,object,embed,form,input,button,textarea,select,noscript,template,svg";
function sanitize(html) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll(DROP).forEach((el) => el.remove());
  for (const el of doc.body.querySelectorAll("*")) {
    for (const attr of [...el.attributes]) {
      const name = attr.name.toLowerCase();
      const value = attr.value.trim().toLowerCase();
      if (name.startsWith("on") || name === "style" || name === "class" || name === "id" || (name === "href" || name === "src" || name === "xlink:href") && /^(javascript|vbscript|data:text)/.test(value)) {
        el.removeAttribute(attr.name);
      }
    }
    if (el.tagName === "IMG") fixLazyImage(el);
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
function Toolbar(props) {
  const mark = (label) => {
    var _a;
    return !!((_a = props.savedLabels) == null ? void 0 : _a.has(label));
  };
  const dot = (label) => mark(label) ? /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "ie-saved-dot", "aria-label": "已保存" }) : null;
  const others = props.actions.filter((a) => a.enabled && a.id !== "explain" && a.kind !== "dictionary");
  return /* @__PURE__ */ jsxRuntimeExports.jsxs(
    "div",
    {
      className: "ie-toolbar",
      style: { left: props.x, top: props.y },
      onMouseDown: (event) => event.preventDefault(),
      children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { onClick: props.onExplain, title: mark("解释") ? "已保存过：点击直接查看" : void 0, children: [
          "解释",
          dot("解释")
        ] }),
        props.highlightLabel && props.highlightLabel !== "高亮" && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: props.onHighlight, children: props.highlightLabel }),
        props.highlightLabel === "取消高亮" && props.onNote && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: props.onNote, children: "笔记" }),
        others.map((action) => /* @__PURE__ */ jsxRuntimeExports.jsxs(
          "button",
          {
            onClick: () => props.onAction(action),
            title: action.kind === "anki" ? "加入 Anki（需要打开 Anki 并安装 AnkiConnect）" : mark(action.label) ? "已保存过：点击直接查看" : void 0,
            children: [
              action.label,
              action.kind !== "anki" && dot(action.label)
            ]
          },
          action.id
        )),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: props.onCopy, title: "复制选中的文字", children: "复制" }),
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
    el == null ? void 0 : el.focus({ preventScroll: true });
    el == null ? void 0 : el.setSelectionRange(el.value.length, el.value.length);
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
          void (onRemoveExplain == null ? void 0 : onRemoveExplain(i).then(() => setList((l) => l.filter((_, j) => j !== i))));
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
  var _a;
  try {
    return Boolean(((_a = chrome.runtime) == null ? void 0 : _a.id) && chrome.runtime.getURL(""));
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
  var _a, _b;
  const doc = document;
  try {
    const pos = (_a = doc.caretPositionFromPoint) == null ? void 0 : _a.call(doc, x, y);
    if (pos) {
      const r = document.createRange();
      r.setStart(pos.offsetNode, pos.offset);
      r.collapse(true);
      return r;
    }
    return ((_b = doc.caretRangeFromPoint) == null ? void 0 : _b.call(doc, x, y)) ?? null;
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
    (node, index) => node == null ? void 0 : node.childNodes[index],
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
    var _a;
    marks = saved;
    ink.clear();
    noteInk.clear();
    painted.clear();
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
      range ?? (range = findTextRange(document.body, mark.text, mark.prefix));
      if (range) {
        ink.add(range);
        if (mark.note || ((_a = mark.explain) == null ? void 0 : _a.length)) noteInk.add(range);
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
    var _a, _b, _c, _d;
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
    const exact = existing && sameText((_a = marks[existing]) == null ? void 0 : _a.text, mark.text) ? existing : void 0;
    const edit = (change) => editHighlights(key.slice("web-highlights:".length), change);
    return {
      label: existing ? "取消高亮" : "高亮",
      apply: () => edit((saved) => {
        if (existing) delete saved[existing];
        else saved[newId] = mark;
      }),
      note: existing ? (_b = marks[existing]) == null ? void 0 : _b.note : void 0,
      setNote: (text) => edit((saved) => {
        var _a2;
        const target = existing && saved[existing] || (saved[newId] ?? (saved[newId] = mark));
        if (text) target.note = text;
        else delete target.note;
        if (!target.note && !((_a2 = target.explain) == null ? void 0 : _a2.length)) delete saved[existing && saved[existing] ? existing : newId];
      }),
      explains: exact ? (_c = marks[exact]) == null ? void 0 : _c.explain : (_d = marks[newId]) == null ? void 0 : _d.explain,
      addExplain: (entry) => edit((saved) => {
        const target = exact && saved[exact] || (saved[newId] ?? (saved[newId] = mark));
        target.explain = pushExplain(target.explain, entry);
      }),
      removeExplain: (match) => edit((saved) => {
        const id = exact || newId;
        const target = saved[id];
        if (!target) return;
        const left = dropExplain(target.explain, match);
        if (left) target.explain = left;
        else delete target.explain;
        if (!target.note && !target.explain) delete saved[id];
      })
    };
  };
  const at = (x, y) => {
    const hit = rangeAtPoint(painted, x, y);
    const act = hit && action(hit[1]);
    return act ? { ...act, range: hit[1] } : void 0;
  };
  const onMessage = (msg, _sender, respond) => {
    if ((msg == null ? void 0 : msg.type) !== "HIGHLIGHT_TEXT") return;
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
function Root({ host, isPdf, checkContext, getHighlightAction, acceptRange, getMarkAtPoint, getSource }) {
  var _a, _b, _c, _d, _e, _f, _g, _h;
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
    return () => {
      var _a2;
      return (_a2 = webInk.current) == null ? void 0 : _a2.dispose();
    };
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
      var _a2;
      if ((msg == null ? void 0 : msg.type) !== "EXPLAIN_SELECTION") return;
      const sel = window.getSelection();
      const range = (sel == null ? void 0 : sel.rangeCount) && sel.toString().trim() === msg.text ? sel.getRangeAt(0).cloneRange() : null;
      if (!host.isConnected || document.contentType === "application/pdf" || !range || !usableRects(range).length) {
        respond({ opened: false });
        return;
      }
      setSelection({
        id: ++idRef.current,
        range,
        text: msg.text,
        context: !isEditableTarget(range.commonAncestorContainer) ? extractSurroundingContext(range) : "",
        highlightAction: isPdf ? void 0 : getHighlightAction ? getHighlightAction(range) : (_a2 = webInk.current) == null ? void 0 : _a2.action(range)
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
        var _a2, _b2, _c2, _d2, _e2, _f2;
        if (!checkContext()) return;
        const sel = window.getSelection();
        const text = (sel == null ? void 0 : sel.toString().trim()) ?? "";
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
            highlightAction: isPdf ? (_a2 = window.pdfHighlightAction) == null ? void 0 : _a2.call(window, range) : getHighlightAction ? getHighlightAction(range) : (_b2 = webInk.current) == null ? void 0 : _b2.action(range)
          });
          setStatus("");
          setMenuPos(rangeMenuPos(range));
          setExplanation(null);
          return;
        }
        const hit = !((_c2 = target == null ? void 0 : target.closest) == null ? void 0 : _c2.call(target, "a,button,input,textarea,select,summary")) ? (_e2 = isPdf ? window.pdfMarkAtPoint : getMarkAtPoint ?? ((_d2 = webInk.current) == null ? void 0 : _d2.at)) == null ? void 0 : _e2(clientX, clientY) : void 0;
        dismiss();
        if ((hit == null ? void 0 : hit.range) && usableRects(hit.range).length) {
          const range = hit.range.cloneRange();
          setSelection({
            id: ++idRef.current,
            range,
            text: range.toString().trim(),
            context: extractSurroundingContext(range),
            highlightAction: hit
          });
          setStatus("");
          const latest = (_f2 = hit.explains) == null ? void 0 : _f2[hit.explains.length - 1];
          setMenuPos(rangeMenuPos(range, latest ? "above" : "below"));
          if (latest) setExplanation(actionForSavedRef.current(latest.action));
        } else if (hit == null ? void 0 : hit.setNote) {
          setNoteEdit({ x: pageX - 20, y: pageY + 12, action: hit });
        }
      }, 0);
    };
    document.addEventListener("mouseup", onMouseUp, true);
    return () => document.removeEventListener("mouseup", onMouseUp, true);
  }, [host, dismiss, isPdf, checkContext, getHighlightAction, acceptRange, getMarkAtPoint]);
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
    const src = (getSource == null ? void 0 : getSource()) ?? { url: location.href, title: document.title };
    let res;
    try {
      res = await chrome.runtime.sendMessage({ type: "ANKI_ADD", text: sel.text, context: sel.context, url: src.url, title: src.title });
    } catch {
      res = { ok: false, error: "扩展已更新，请刷新页面后重试。" };
    }
    if (id !== idRef.current) return;
    if (res == null ? void 0 : res.ok) {
      setStatus(res.message ?? "已加入 Anki ✓");
      setTimeout(() => {
        var _a2;
        if (id !== idRef.current) return;
        (_a2 = window.getSelection()) == null ? void 0 : _a2.removeAllRanges();
        dismiss();
      }, 1500);
    } else {
      setStatus((res == null ? void 0 : res.error) ?? "加入 Anki 失败");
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
        savedLabels: new Set((((_a = selection.highlightAction) == null ? void 0 : _a.explains) ?? []).map((e) => e.action)),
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
              sel == null ? void 0 : sel.removeAllRanges();
              sel == null ? void 0 : sel.addRange(selection.range);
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
        highlightLabel: (_b = selection.highlightAction) == null ? void 0 : _b.label,
        onNote: ((_c = selection.highlightAction) == null ? void 0 : _c.setNote) ? () => {
          setNoteEdit({ x: menuPos.x, y: menuPos.y, action: selection.highlightAction });
          setMenuPos(null);
        } : void 0,
        onHighlight: async () => {
          var _a2, _b2;
          try {
            await ((_a2 = selection.highlightAction) == null ? void 0 : _a2.apply());
            (_b2 = window.getSelection()) == null ? void 0 : _b2.removeAllRanges();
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
          var _a2, _b2, _c2;
          try {
            await ((_b2 = (_a2 = noteEdit.action).setNote) == null ? void 0 : _b2.call(_a2, text));
            (_c2 = window.getSelection()) == null ? void 0 : _c2.removeAllRanges();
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
        onSave: (_d = selection.highlightAction) == null ? void 0 : _d.addExplain,
        saved: (_e = selection.highlightAction) == null ? void 0 : _e.explains,
        onRemoveSaved: (_f = selection.highlightAction) == null ? void 0 : _f.removeExplain,
        note: (_g = selection.highlightAction) == null ? void 0 : _g.note,
        onSaveNote: (_h = selection.highlightAction) == null ? void 0 : _h.setNote,
        source: getSource == null ? void 0 : getSource(),
        checkContext,
        onClose: () => setExplanation(null)
      },
      `${selection.id}-${explanation.id}`
    )
  ] });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const textLength = (html) => html.replace(/<[^>]*>/g, "").replace(/\s+/g, "").length;
const MIN_TEXT = 300;
const remoteKey = (url) => `url:${url}`;
function waitComplete(tabId, timeout) {
  return new Promise((resolve2) => {
    const done = () => {
      chrome.tabs.onUpdated.removeListener(listener);
      clearTimeout(timer);
      resolve2();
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
      var _a2;
      const target = targetOf(saved);
      if (note) target.note = note.slice(0, NOTE_MAX);
      else delete target.note;
      if (!target.note && !((_a2 = target.explain) == null ? void 0 : _a2.length)) {
        for (const [k, v] of Object.entries(saved)) if (v === target) delete saved[k];
      }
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
      if (!target.note && !target.explain) delete saved[id];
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
          if (saved[m.id] && !saved[m.id].explain && !saved[m.id].note) delete saved[m.id];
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
          view.url && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "chip mt-4 rounded-lg px-3 py-2", onClick: () => void chrome.tabs.create({ url: view.url }), children: "打开原网页" })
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
                /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "chip rounded-md px-2 py-0.5", onClick: () => void chrome.tabs.create({ url: view.url }), children: "打开原网页" }),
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
              ] })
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
                /* @__PURE__ */ jsxRuntimeExports.jsxs("h2", { className: "min-w-0 flex-1 text-[15px] font-semibold", children: [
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
              marks.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "muted text-[13px] leading-relaxed", children: "在正文里选中文字，点「解释」，解释和看完后写的笔记会列在这里。" }) : /* @__PURE__ */ jsxRuntimeExports.jsx("ul", { children: orderedMarks.map((m) => markItem(m, true)) })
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
            "« 批注",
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
