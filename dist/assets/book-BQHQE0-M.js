const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./epub-BVgoju9y.js","./client-C0CDresp.js","./pages-BbGoonvV.js","./idb-DAQptKq1.js","./InlineExplanation-C-cYfFsf.js","./Markdown-DjJw-V-8.js","./storage-DVMC2nf4.js","./Root-dxyFdslk.js","./ResizeHandle-eXs2qOTs.js"])))=>i.map(i=>d[i]);
var __defProp = Object.defineProperty;
var __typeError = (msg2) => {
  throw TypeError(msg2);
};
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);
var __accessCheck = (obj, member, msg2) => member.has(obj) || __typeError("Cannot " + msg2);
var __privateGet = (obj, member, getter) => (__accessCheck(obj, member, "read from private field"), getter ? getter.call(obj) : member.get(obj));
var __privateAdd = (obj, member, value) => member.has(obj) ? __typeError("Cannot add the same private member more than once") : member instanceof WeakSet ? member.add(obj) : member.set(obj, value);
var __privateSet = (obj, member, value, setter) => (__accessCheck(obj, member, "write to private field"), setter ? setter.call(obj, value) : member.set(obj, value), value);
var __privateMethod = (obj, member, method) => (__accessCheck(obj, member, "access private method"), method);
var __privateWrapper = (obj, member, setter, getter) => ({
  set _(value) {
    __privateSet(obj, member, value, setter);
  },
  get _() {
    return __privateGet(obj, member, getter);
  }
});
var _SectionProgress_instances, getSectionFractions_fn, _svg, _map, _timeout, _el, _check, _state, _arr, _index, _root, _sectionProgress, _tocProgress, _pageProgress, _searchResults, _searchDraw, _searchDrawOptions, _cursorAutohider, _View_instances, emit_fn, onRelocate_fn, onLoad_fn, handleLinks_fn, getOverlayer_fn, createOverlayer_fn, searchSection_fn, searchBook_fn;
import { r as reactExports, j as jsxRuntimeExports, c as clientExports } from "./client-C0CDresp.js";
import { B as BOOK_MIME, l as listPages } from "./pages-BbGoonvV.js";
import { S as SHADOW_CSS } from "./InlineExplanation-C-cYfFsf.js";
import { R as Root } from "./Root-dxyFdslk.js";
import { g as getArticle, L as LOCAL_HL_PREFIX, e as editHighlights, d as dropExplain, p as pushExplain, N as NOTE_MAX } from "./idb-DAQptKq1.js";
import { D as DEFAULT_PREFS, l as loadPrefs, o as onPrefsChanged, p as posKey, S as SIZE, T as THEMES, a as Stars, s as setRating, W as WIDTHS, R as ResizeHandle, b as savePrefs, c as setArchived } from "./ResizeHandle-eXs2qOTs.js";
import "./Markdown-DjJw-V-8.js";
import "./storage-DVMC2nf4.js";
const scriptRel = "modulepreload";
const assetsURL = function(dep, importerUrl) {
  return new URL(dep, importerUrl).href;
};
const seen = {};
const __vitePreload = function preload(baseModule, deps, importerUrl) {
  let promise = Promise.resolve();
  if (deps && deps.length > 0) {
    let allSettled2 = function(promises) {
      return Promise.all(
        promises.map(
          (p) => Promise.resolve(p).then(
            (value) => ({ status: "fulfilled", value }),
            (reason) => ({ status: "rejected", reason })
          )
        )
      );
    };
    const links = document.getElementsByTagName("link");
    const cspNonceMeta = document.querySelector(
      "meta[property=csp-nonce]"
    );
    const cspNonce = (cspNonceMeta == null ? void 0 : cspNonceMeta.nonce) || (cspNonceMeta == null ? void 0 : cspNonceMeta.getAttribute("nonce"));
    promise = allSettled2(
      deps.map((dep) => {
        dep = assetsURL(dep, importerUrl);
        if (dep in seen) return;
        seen[dep] = true;
        const isCss = dep.endsWith(".css");
        const cssSelector = isCss ? '[rel="stylesheet"]' : "";
        const isBaseRelative = !!importerUrl;
        if (isBaseRelative) {
          for (let i = links.length - 1; i >= 0; i--) {
            const link2 = links[i];
            if (link2.href === dep && (!isCss || link2.rel === "stylesheet")) {
              return;
            }
          }
        } else if (document.querySelector(`link[href="${dep}"]${cssSelector}`)) {
          return;
        }
        const link = document.createElement("link");
        link.rel = isCss ? "stylesheet" : scriptRel;
        if (!isCss) {
          link.as = "script";
        }
        link.crossOrigin = "";
        link.href = dep;
        if (cspNonce) {
          link.setAttribute("nonce", cspNonce);
        }
        document.head.appendChild(link);
        if (isCss) {
          return new Promise((res, rej) => {
            link.addEventListener("load", res);
            link.addEventListener(
              "error",
              () => rej(new Error(`Unable to preload CSS for ${dep}`))
            );
          });
        }
      })
    );
  }
  function handlePreloadError(err) {
    const e = new Event("vite:preloadError", {
      cancelable: true
    });
    e.payload = err;
    window.dispatchEvent(e);
    if (!e.defaultPrevented) {
      throw err;
    }
  }
  return promise.then((res) => {
    for (const item of res || []) {
      if (item.status !== "rejected") continue;
      handlePreloadError(item.reason);
    }
    return baseModule().catch(handlePreloadError);
  });
};
const findIndices = (arr, f) => arr.map((x, i, a) => f(x, i, a) ? i : null).filter((x) => x != null);
const splitAt = (arr, is) => [-1, ...is, arr.length].reduce(({ xs, a }, b) => ({ xs: (xs == null ? void 0 : xs.concat([arr.slice(a + 1, b)])) ?? [], a: b }), {}).xs;
const concatArrays = (a, b) => a.slice(0, -1).concat([a[a.length - 1].concat(b[0])]).concat(b.slice(1));
const isNumber = /\d/;
const isCFI = /^epubcfi\((.*)\)$/;
const escapeCFI = (str) => str.replace(/[\^[\](),;=]/g, "^$&");
const wrap = (x) => isCFI.test(x) ? x : `epubcfi(${x})`;
const unwrap = (x) => {
  var _a;
  return ((_a = x.match(isCFI)) == null ? void 0 : _a[1]) ?? x;
};
const lift = (f) => (...xs) => `epubcfi(${f(...xs.map((x) => {
  var _a;
  return ((_a = x.match(isCFI)) == null ? void 0 : _a[1]) ?? x;
}))})`;
const joinIndir = lift((...xs) => xs.join("!"));
const tokenizer = (str) => {
  const tokens = [];
  let state, escape, value = "";
  const push = (x) => (tokens.push(x), state = null, value = "");
  const cat = (x) => (value += x, escape = false);
  for (const char of Array.from(str.trim()).concat("")) {
    if (char === "^" && !escape) {
      escape = true;
      continue;
    }
    if (state === "!") push(["!"]);
    else if (state === ",") push([","]);
    else if (state === "/" || state === ":") {
      if (isNumber.test(char)) {
        cat(char);
        continue;
      } else push([state, parseInt(value)]);
    } else if (state === "~") {
      if (isNumber.test(char) || char === ".") {
        cat(char);
        continue;
      } else push(["~", parseFloat(value)]);
    } else if (state === "@") {
      if (char === ":") {
        push(["@", parseFloat(value)]);
        state = "@";
        continue;
      }
      if (isNumber.test(char) || char === ".") {
        cat(char);
        continue;
      } else push(["@", parseFloat(value)]);
    } else if (state === "[") {
      if (char === ";" && !escape) {
        push(["[", value]);
        state = ";";
      } else if (char === "," && !escape) {
        push(["[", value]);
        state = "[";
      } else if (char === "]" && !escape) push(["[", value]);
      else cat(char);
      continue;
    } else if (state == null ? void 0 : state.startsWith(";")) {
      if (char === "=" && !escape) {
        state = `;${value}`;
        value = "";
      } else if (char === ";" && !escape) {
        push([state, value]);
        state = ";";
      } else if (char === "]" && !escape) push([state, value]);
      else cat(char);
      continue;
    }
    if (char === "/" || char === ":" || char === "~" || char === "@" || char === "[" || char === "!" || char === ",") state = char;
  }
  return tokens;
};
const findTokens = (tokens, x) => findIndices(tokens, ([t]) => t === x);
const parser = (tokens) => {
  const parts = [];
  let state;
  for (const [type, val] of tokens) {
    if (type === "/") parts.push({ index: val });
    else {
      const last = parts[parts.length - 1];
      if (type === ":") last.offset = val;
      else if (type === "~") last.temporal = val;
      else if (type === "@") last.spatial = (last.spatial ?? []).concat(val);
      else if (type === ";s") last.side = val;
      else if (type === "[") {
        if (state === "/" && val) last.id = val;
        else {
          last.text = (last.text ?? []).concat(val);
          continue;
        }
      }
    }
    state = type;
  }
  return parts;
};
const parserIndir = (tokens) => splitAt(tokens, findTokens(tokens, "!")).map(parser);
const parse = (cfi) => {
  const tokens = tokenizer(unwrap(cfi));
  const commas = findTokens(tokens, ",");
  if (!commas.length) return parserIndir(tokens);
  const [parent, start, end] = splitAt(tokens, commas).map(parserIndir);
  return { parent, start, end };
};
const partToString = ({ index, id, offset, temporal, spatial, text, side }) => {
  var _a;
  const param = side ? `;s=${side}` : "";
  return `/${index}` + (id ? `[${escapeCFI(id)}${param}]` : "") + (offset != null && index % 2 ? `:${offset}` : "") + (temporal ? `~${temporal}` : "") + (spatial ? `@${spatial.join(":")}` : "") + (text || !id && side ? "[" + (((_a = text == null ? void 0 : text.map(escapeCFI)) == null ? void 0 : _a.join(",")) ?? "") + param + "]" : "");
};
const toInnerString = (parsed) => parsed.parent ? [parsed.parent, parsed.start, parsed.end].map(toInnerString).join(",") : parsed.map((parts) => parts.map(partToString).join("")).join("!");
const toString = (parsed) => wrap(toInnerString(parsed));
const collapse = (x, toEnd) => typeof x === "string" ? toString(collapse(parse(x), toEnd)) : x.parent ? concatArrays(x.parent, x[toEnd ? "end" : "start"]) : x;
const buildRange = (from, to) => {
  if (typeof from === "string") from = parse(from);
  if (typeof to === "string") to = parse(to);
  from = collapse(from);
  to = collapse(to, true);
  const localFrom = from[from.length - 1], localTo = to[to.length - 1];
  const localParent = [], localStart = [], localEnd = [];
  let pushToParent = true;
  const len = Math.max(localFrom.length, localTo.length);
  for (let i = 0; i < len; i++) {
    const a = localFrom[i], b = localTo[i];
    pushToParent && (pushToParent = (a == null ? void 0 : a.index) === (b == null ? void 0 : b.index) && !(a == null ? void 0 : a.offset) && !(b == null ? void 0 : b.offset));
    if (pushToParent) localParent.push(a);
    else {
      if (a) localStart.push(a);
      if (b) localEnd.push(b);
    }
  }
  const parent = from.slice(0, -1).concat([localParent]);
  return toString({ parent, start: [localStart], end: [localEnd] });
};
const isTextNode = ({ nodeType }) => nodeType === 3 || nodeType === 4;
const isElementNode = ({ nodeType }) => nodeType === 1;
const getChildNodes = (node, filter2) => {
  const nodes = Array.from(node.childNodes).filter((node2) => isTextNode(node2) || isElementNode(node2));
  return filter2 ? nodes.map((node2) => {
    const accept = filter2(node2);
    if (accept === NodeFilter.FILTER_REJECT) return null;
    else if (accept === NodeFilter.FILTER_SKIP) return getChildNodes(node2, filter2);
    else return node2;
  }).flat().filter((x) => x) : nodes;
};
const indexChildNodes = (node, filter2) => {
  const nodes = getChildNodes(node, filter2).reduce((arr, node2) => {
    let last = arr[arr.length - 1];
    if (!last) arr.push(node2);
    else if (isTextNode(node2)) {
      if (Array.isArray(last)) last.push(node2);
      else if (isTextNode(last)) arr[arr.length - 1] = [last, node2];
      else arr.push(node2);
    } else {
      if (isElementNode(last)) arr.push(null, node2);
      else arr.push(node2);
    }
    return arr;
  }, []);
  if (isElementNode(nodes[0])) nodes.unshift("first");
  if (isElementNode(nodes[nodes.length - 1])) nodes.push("last");
  nodes.unshift("before");
  nodes.push("after");
  return nodes;
};
const partsToNode = (node, parts, filter2) => {
  const { id } = parts[parts.length - 1];
  if (id) {
    const el = node.ownerDocument.getElementById(id);
    if (el) return { node: el, offset: 0 };
  }
  for (const { index } of parts) {
    const newNode = node ? indexChildNodes(node, filter2)[index] : null;
    if (newNode === "first") return { node: node.firstChild ?? node };
    if (newNode === "last") return { node: node.lastChild ?? node };
    if (newNode === "before") return { node, before: true };
    if (newNode === "after") return { node, after: true };
    node = newNode;
  }
  const { offset } = parts[parts.length - 1];
  if (!Array.isArray(node)) return { node, offset };
  let sum = 0;
  for (const n of node) {
    const { length } = n.nodeValue;
    if (sum + length >= offset) return { node: n, offset: offset - sum };
    sum += length;
  }
};
const nodeToParts = (node, offset, filter2) => {
  let { id, parentNode } = node;
  while (filter2)
    parentNode = parentNode.parentNode;
  const indexed = indexChildNodes(parentNode, filter2);
  const index = indexed.findIndex((x) => Array.isArray(x) ? x.some((x2) => x2 === node) : x === node);
  const chunk = indexed[index];
  if (Array.isArray(chunk)) {
    let sum = 0;
    for (const x of chunk) {
      if (x === node) {
        sum += offset;
        break;
      } else sum += x.nodeValue.length;
    }
    offset = sum;
  }
  const part = { id, index, offset };
  return (parentNode !== node.ownerDocument.documentElement ? nodeToParts(parentNode, null, filter2).concat(part) : [part]).filter((x) => x.index !== -1);
};
const fromRange = (range, filter2) => {
  const { startContainer, startOffset, endContainer, endOffset } = range;
  const start = nodeToParts(startContainer, startOffset, filter2);
  if (range.collapsed) return toString([start]);
  const end = nodeToParts(endContainer, endOffset, filter2);
  return buildRange([start], [end]);
};
const toRange = (doc, parts, filter2) => {
  const startParts = collapse(parts);
  const endParts = collapse(parts, true);
  const root = doc.documentElement;
  const start = partsToNode(root, startParts[0], filter2);
  const end = partsToNode(root, endParts[0], filter2);
  const range = doc.createRange();
  if (start.before) range.setStartBefore(start.node);
  else if (start.after) range.setStartAfter(start.node);
  else range.setStart(start.node, start.offset);
  if (end.before) range.setEndBefore(end.node);
  else if (end.after) range.setEndAfter(end.node);
  else range.setEnd(end.node, end.offset);
  return range;
};
const fromElements = (elements) => {
  const results = [];
  const { parentNode } = elements[0];
  const parts = nodeToParts(parentNode);
  for (const [index, node] of indexChildNodes(parentNode).entries()) {
    const el = elements[results.length];
    if (node === el)
      results.push(toString([parts.concat({ id: el.id, index })]));
  }
  return results;
};
const toElement = (doc, parts) => partsToNode(doc.documentElement, collapse(parts)).node;
const fake = {
  fromIndex: (index) => wrap(`/6/${(index + 1) * 2}`),
  toIndex: (parts) => (parts == null ? void 0 : parts.at(-1).index) / 2 - 1
};
const assignIDs = (toc) => {
  let id = 0;
  const assignID = (item) => {
    item.id = id++;
    if (item.subitems) for (const subitem of item.subitems) assignID(subitem);
  };
  for (const item of toc) assignID(item);
  return toc;
};
const flatten = (items) => items.map((item) => {
  var _a;
  return ((_a = item.subitems) == null ? void 0 : _a.length) ? [item, flatten(item.subitems)].flat() : item;
}).flat();
class TOCProgress {
  async init({ toc, ids, splitHref, getFragment }) {
    assignIDs(toc);
    const items = flatten(toc);
    const grouped = /* @__PURE__ */ new Map();
    for (const [i, item] of items.entries()) {
      const [id, fragment] = await splitHref(item == null ? void 0 : item.href) ?? [];
      const value = { fragment, item };
      if (grouped.has(id)) grouped.get(id).items.push(value);
      else grouped.set(id, { prev: items[i - 1], items: [value] });
    }
    const map = /* @__PURE__ */ new Map();
    for (const [i, id] of ids.entries()) {
      if (grouped.has(id)) map.set(id, grouped.get(id));
      else map.set(id, map.get(ids[i - 1]));
    }
    this.ids = ids;
    this.map = map;
    this.getFragment = getFragment;
  }
  getProgress(index, range) {
    var _a;
    if (!this.ids) return;
    const id = this.ids[index];
    const obj = this.map.get(id);
    if (!obj) return null;
    const { prev, items } = obj;
    if (!items) return prev;
    if (!range || items.length === 1 && !items[0].fragment) return items[0].item;
    const doc = range.startContainer.getRootNode();
    for (const [i, { fragment }] of items.entries()) {
      const el = this.getFragment(doc, fragment);
      if (!el) continue;
      if (range.comparePoint(el, 0) > 0)
        return ((_a = items[i - 1]) == null ? void 0 : _a.item) ?? prev;
    }
    return items[items.length - 1].item;
  }
}
class SectionProgress {
  constructor(sections, sizePerLoc, sizePerTimeUnit) {
    __privateAdd(this, _SectionProgress_instances);
    this.sizes = sections.map((s) => s.linear != "no" && s.size > 0 ? s.size : 0);
    this.sizePerLoc = sizePerLoc;
    this.sizePerTimeUnit = sizePerTimeUnit;
    this.sizeTotal = this.sizes.reduce((a, b) => a + b, 0);
    this.sectionFractions = __privateMethod(this, _SectionProgress_instances, getSectionFractions_fn).call(this);
  }
  // get progress given index of and fractions within a section
  getProgress(index, fractionInSection, pageFraction = 0) {
    const { sizes, sizePerLoc, sizePerTimeUnit, sizeTotal } = this;
    const sizeInSection = sizes[index] ?? 0;
    const sizeBefore = sizes.slice(0, index).reduce((a, b) => a + b, 0);
    const size = sizeBefore + fractionInSection * sizeInSection;
    const nextSize = size + pageFraction * sizeInSection;
    const remainingTotal = sizeTotal - size;
    const remainingSection = (1 - fractionInSection) * sizeInSection;
    return {
      fraction: nextSize / sizeTotal,
      section: {
        current: index,
        total: sizes.length
      },
      location: {
        current: Math.floor(size / sizePerLoc),
        next: Math.floor(nextSize / sizePerLoc),
        total: Math.ceil(sizeTotal / sizePerLoc)
      },
      time: {
        section: remainingSection / sizePerTimeUnit,
        total: remainingTotal / sizePerTimeUnit
      }
    };
  }
  // the inverse of `getProgress`
  // get index of and fraction in section based on total fraction
  getSection(fraction) {
    if (fraction <= 0) return [0, 0];
    if (fraction >= 1) return [this.sizes.length - 1, 1];
    fraction = fraction + Number.EPSILON;
    const { sizeTotal } = this;
    let index = this.sectionFractions.findIndex((x) => x > fraction) - 1;
    if (index < 0) return [0, 0];
    while (!this.sizes[index]) index++;
    const fractionInSection = (fraction - this.sectionFractions[index]) / (this.sizes[index] / sizeTotal);
    return [index, fractionInSection];
  }
}
_SectionProgress_instances = new WeakSet();
getSectionFractions_fn = function() {
  const { sizeTotal } = this;
  const results = [0];
  let sum = 0;
  for (const size of this.sizes) results.push((sum += size) / sizeTotal);
  return results;
};
const createSVGElement = (tag) => document.createElementNS("http://www.w3.org/2000/svg", tag);
class Overlayer {
  constructor() {
    __privateAdd(this, _svg, createSVGElement("svg"));
    __privateAdd(this, _map, /* @__PURE__ */ new Map());
    Object.assign(__privateGet(this, _svg).style, {
      position: "absolute",
      top: "0",
      left: "0",
      width: "100%",
      height: "100%",
      pointerEvents: "none"
    });
  }
  get element() {
    return __privateGet(this, _svg);
  }
  add(key, range, draw, options) {
    if (__privateGet(this, _map).has(key)) this.remove(key);
    if (typeof range === "function") range = range(__privateGet(this, _svg).getRootNode());
    const rects = range.getClientRects();
    const element = draw(rects, options);
    __privateGet(this, _svg).append(element);
    __privateGet(this, _map).set(key, { range, draw, options, element, rects });
  }
  remove(key) {
    if (!__privateGet(this, _map).has(key)) return;
    __privateGet(this, _svg).removeChild(__privateGet(this, _map).get(key).element);
    __privateGet(this, _map).delete(key);
  }
  redraw() {
    for (const obj of __privateGet(this, _map).values()) {
      const { range, draw, options, element } = obj;
      __privateGet(this, _svg).removeChild(element);
      const rects = range.getClientRects();
      const el = draw(rects, options);
      __privateGet(this, _svg).append(el);
      obj.element = el;
      obj.rects = rects;
    }
  }
  hitTest({ x, y }) {
    const arr = Array.from(__privateGet(this, _map).entries());
    for (let i = arr.length - 1; i >= 0; i--) {
      const [key, obj] = arr[i];
      for (const { left, top, right, bottom } of obj.rects)
        if (top <= y && left <= x && bottom > y && right > x)
          return [key, obj.range];
    }
    return [];
  }
  static underline(rects, options = {}) {
    const { color = "red", width: strokeWidth = 2, writingMode } = options;
    const g = createSVGElement("g");
    g.setAttribute("fill", color);
    if (writingMode === "vertical-rl" || writingMode === "vertical-lr")
      for (const { right, top, height } of rects) {
        const el = createSVGElement("rect");
        el.setAttribute("x", right - strokeWidth);
        el.setAttribute("y", top);
        el.setAttribute("height", height);
        el.setAttribute("width", strokeWidth);
        g.append(el);
      }
    else for (const { left, bottom, width } of rects) {
      const el = createSVGElement("rect");
      el.setAttribute("x", left);
      el.setAttribute("y", bottom - strokeWidth);
      el.setAttribute("height", strokeWidth);
      el.setAttribute("width", width);
      g.append(el);
    }
    return g;
  }
  static strikethrough(rects, options = {}) {
    const { color = "red", width: strokeWidth = 2, writingMode } = options;
    const g = createSVGElement("g");
    g.setAttribute("fill", color);
    if (writingMode === "vertical-rl" || writingMode === "vertical-lr")
      for (const { right, left, top, height } of rects) {
        const el = createSVGElement("rect");
        el.setAttribute("x", (right + left) / 2);
        el.setAttribute("y", top);
        el.setAttribute("height", height);
        el.setAttribute("width", strokeWidth);
        g.append(el);
      }
    else for (const { left, top, bottom, width } of rects) {
      const el = createSVGElement("rect");
      el.setAttribute("x", left);
      el.setAttribute("y", (top + bottom) / 2);
      el.setAttribute("height", strokeWidth);
      el.setAttribute("width", width);
      g.append(el);
    }
    return g;
  }
  static squiggly(rects, options = {}) {
    const { color = "red", width: strokeWidth = 2, writingMode } = options;
    const g = createSVGElement("g");
    g.setAttribute("fill", "none");
    g.setAttribute("stroke", color);
    g.setAttribute("stroke-width", strokeWidth);
    const block = strokeWidth * 1.5;
    if (writingMode === "vertical-rl" || writingMode === "vertical-lr")
      for (const { right, top, height } of rects) {
        const el = createSVGElement("path");
        const n = Math.round(height / block / 1.5);
        const inline = height / n;
        const ls = Array.from(
          { length: n },
          (_, i) => `l${i % 2 ? -block : block} ${inline}`
        ).join("");
        el.setAttribute("d", `M${right} ${top}${ls}`);
        g.append(el);
      }
    else for (const { left, bottom, width } of rects) {
      const el = createSVGElement("path");
      const n = Math.round(width / block / 1.5);
      const inline = width / n;
      const ls = Array.from(
        { length: n },
        (_, i) => `l${inline} ${i % 2 ? block : -block}`
      ).join("");
      el.setAttribute("d", `M${left} ${bottom}${ls}`);
      g.append(el);
    }
    return g;
  }
  static highlight(rects, options = {}) {
    const { color = "red" } = options;
    const g = createSVGElement("g");
    g.setAttribute("fill", color);
    g.style.opacity = "var(--overlayer-highlight-opacity, .3)";
    g.style.mixBlendMode = "var(--overlayer-highlight-blend-mode, normal)";
    for (const { left, top, height, width } of rects) {
      const el = createSVGElement("rect");
      el.setAttribute("x", left);
      el.setAttribute("y", top);
      el.setAttribute("height", height);
      el.setAttribute("width", width);
      g.append(el);
    }
    return g;
  }
  static outline(rects, options = {}) {
    const { color = "red", width: strokeWidth = 3, radius = 3 } = options;
    const g = createSVGElement("g");
    g.setAttribute("fill", "none");
    g.setAttribute("stroke", color);
    g.setAttribute("stroke-width", strokeWidth);
    for (const { left, top, height, width } of rects) {
      const el = createSVGElement("rect");
      el.setAttribute("x", left);
      el.setAttribute("y", top);
      el.setAttribute("height", height);
      el.setAttribute("width", width);
      el.setAttribute("rx", radius);
      g.append(el);
    }
    return g;
  }
  // make an exact copy of an image in the overlay
  // one can then apply filters to the entire element, without affecting them;
  // it's a bit silly and probably better to just invert images twice
  // (though the color will be off in that case if you do heu-rotate)
  static copyImage([rect], options = {}) {
    const { src } = options;
    const image = createSVGElement("image");
    const { left, top, height, width } = rect;
    image.setAttribute("href", src);
    image.setAttribute("x", left);
    image.setAttribute("y", top);
    image.setAttribute("height", height);
    image.setAttribute("width", width);
    return image;
  }
}
_svg = new WeakMap();
_map = new WeakMap();
const walkRange = (range, walker) => {
  const nodes = [];
  for (let node = walker.currentNode; node; node = walker.nextNode()) {
    const compare = range.comparePoint(node, 0);
    if (compare === 0) nodes.push(node);
    else if (compare > 0) break;
  }
  return nodes;
};
const walkDocument = (_, walker) => {
  const nodes = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode())
    nodes.push(node);
  return nodes;
};
const filter = NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT | NodeFilter.SHOW_CDATA_SECTION;
const acceptNode = (node) => {
  if (node.nodeType === 1) {
    const name = node.tagName.toLowerCase();
    if (name === "script" || name === "style") return NodeFilter.FILTER_REJECT;
    return NodeFilter.FILTER_SKIP;
  }
  return NodeFilter.FILTER_ACCEPT;
};
const textWalker = function* (x, func, filterFunc) {
  const root = x.commonAncestorContainer ?? x.body ?? x;
  const walker = document.createTreeWalker(root, filter, { acceptNode: filterFunc || acceptNode });
  const walk = x.commonAncestorContainer ? walkRange : walkDocument;
  const nodes = walk(x, walker);
  const strs = nodes.map((node) => node.nodeValue ?? "");
  const makeRange = (startIndex, startOffset, endIndex, endOffset) => {
    const range = document.createRange();
    range.setStart(nodes[startIndex], startOffset);
    range.setEnd(nodes[endIndex], endOffset);
    return range;
  };
  for (const match of func(strs, makeRange)) yield match;
};
const SEARCH_PREFIX = "foliate-search:";
const isZip = async (file) => {
  const arr = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  return arr[0] === 80 && arr[1] === 75 && arr[2] === 3 && arr[3] === 4;
};
const isPDF = async (file) => {
  const arr = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  return arr[0] === 37 && arr[1] === 80 && arr[2] === 68 && arr[3] === 70 && arr[4] === 45;
};
const isCBZ = ({ name, type }) => type === "application/vnd.comicbook+zip" || name.endsWith(".cbz");
const isFB2 = ({ name, type }) => type === "application/x-fictionbook+xml" || name.endsWith(".fb2");
const isFBZ = ({ name, type }) => type === "application/x-zip-compressed-fb2" || name.endsWith(".fb2.zip") || name.endsWith(".fbz");
const makeZipLoader = async (file) => {
  const { configure, ZipReader, BlobReader, TextWriter, BlobWriter } = await __vitePreload(async () => {
    const { configure: configure2, ZipReader: ZipReader2, BlobReader: BlobReader2, TextWriter: TextWriter2, BlobWriter: BlobWriter2 } = await import("./zip-58bvqQCG.js");
    return { configure: configure2, ZipReader: ZipReader2, BlobReader: BlobReader2, TextWriter: TextWriter2, BlobWriter: BlobWriter2 };
  }, true ? [] : void 0, import.meta.url);
  configure({ useWebWorkers: false });
  const reader = new ZipReader(new BlobReader(file));
  const entries = await reader.getEntries();
  const map = new Map(entries.map((entry) => [entry.filename, entry]));
  const load = (f) => (name, ...args) => map.has(name) ? f(map.get(name), ...args) : null;
  const loadText = load((entry) => entry.getData(new TextWriter()));
  const loadBlob = load((entry, type) => entry.getData(new BlobWriter(type)));
  const getSize = (name) => {
    var _a;
    return ((_a = map.get(name)) == null ? void 0 : _a.uncompressedSize) ?? 0;
  };
  return { entries, loadText, loadBlob, getSize };
};
const getFileEntries = async (entry) => entry.isFile ? entry : (await Promise.all(Array.from(
  await new Promise((resolve, reject) => entry.createReader().readEntries((entries) => resolve(entries), (error) => reject(error))),
  getFileEntries
))).flat();
const makeDirectoryLoader = async (entry) => {
  const entries = await getFileEntries(entry);
  const files = await Promise.all(
    entries.map((entry2) => new Promise((resolve, reject) => entry2.file(
      (file) => resolve([file, entry2.fullPath]),
      (error) => reject(error)
    )))
  );
  const map = new Map(files.map(([file, path]) => [path.replace(entry.fullPath + "/", ""), file]));
  const decoder = new TextDecoder();
  const decode = (x) => x ? decoder.decode(x) : null;
  const getBuffer = (name) => {
    var _a;
    return ((_a = map.get(name)) == null ? void 0 : _a.arrayBuffer()) ?? null;
  };
  const loadText = async (name) => decode(await getBuffer(name));
  const loadBlob = (name) => map.get(name);
  const getSize = (name) => {
    var _a;
    return ((_a = map.get(name)) == null ? void 0 : _a.size) ?? 0;
  };
  return { loadText, loadBlob, getSize };
};
class ResponseError extends Error {
}
class NotFoundError extends Error {
}
class UnsupportedTypeError extends Error {
}
const fetchFile = async (url) => {
  const res = await fetch(url);
  if (!res.ok) throw new ResponseError(
    `${res.status} ${res.statusText}`,
    { cause: res }
  );
  return new File([await res.blob()], new URL(res.url).pathname);
};
const makeBook = async (file) => {
  if (typeof file === "string") file = await fetchFile(file);
  let book;
  if (file.isDirectory) {
    const loader = await makeDirectoryLoader(file);
    const { EPUB } = await __vitePreload(async () => {
      const { EPUB: EPUB2 } = await import("./epub-BVgoju9y.js");
      return { EPUB: EPUB2 };
    }, true ? __vite__mapDeps([0,1,2,3,4,5,6,7,8]) : void 0, import.meta.url);
    book = await new EPUB(loader).init();
  } else if (!file.size) throw new NotFoundError("File not found");
  else if (await isZip(file)) {
    const loader = await makeZipLoader(file);
    if (isCBZ(file)) {
      const { makeComicBook } = await __vitePreload(async () => {
        const { makeComicBook: makeComicBook2 } = await import("./comic-book-C-C3KDKZ.js");
        return { makeComicBook: makeComicBook2 };
      }, true ? [] : void 0, import.meta.url);
      book = makeComicBook(loader, file);
    } else if (isFBZ(file)) {
      const { makeFB2 } = await __vitePreload(async () => {
        const { makeFB2: makeFB22 } = await import("./fb2-CZTg2SlV.js");
        return { makeFB2: makeFB22 };
      }, true ? [] : void 0, import.meta.url);
      const { entries } = loader;
      const entry = entries.find((entry2) => entry2.filename.endsWith(".fb2"));
      const blob = await loader.loadBlob((entry ?? entries[0]).filename);
      book = await makeFB2(blob);
    } else {
      const { EPUB } = await __vitePreload(async () => {
        const { EPUB: EPUB2 } = await import("./epub-BVgoju9y.js");
        return { EPUB: EPUB2 };
      }, true ? __vite__mapDeps([0,1,2,3,4,5,6,7,8]) : void 0, import.meta.url);
      book = await new EPUB(loader).init();
    }
  } else if (await isPDF(file)) throw new UnsupportedTypeError("PDF is opened elsewhere");
  else {
    const { isMOBI, MOBI } = await __vitePreload(async () => {
      const { isMOBI: isMOBI2, MOBI: MOBI2 } = await import("./mobi-APKz54dM.js");
      return { isMOBI: isMOBI2, MOBI: MOBI2 };
    }, true ? [] : void 0, import.meta.url);
    if (await isMOBI(file)) {
      const fflate = await __vitePreload(() => import("./fflate-DX1uZ5bY.js"), true ? [] : void 0, import.meta.url);
      book = await new MOBI({ unzlib: fflate.unzlibSync }).open(file);
    } else if (isFB2(file)) {
      const { makeFB2 } = await __vitePreload(async () => {
        const { makeFB2: makeFB22 } = await import("./fb2-CZTg2SlV.js");
        return { makeFB2: makeFB22 };
      }, true ? [] : void 0, import.meta.url);
      book = await makeFB2(file);
    }
  }
  if (!book) throw new UnsupportedTypeError("File type not supported");
  return book;
};
const _CursorAutohider = class _CursorAutohider {
  constructor(el, check, state = {}) {
    __privateAdd(this, _timeout);
    __privateAdd(this, _el);
    __privateAdd(this, _check);
    __privateAdd(this, _state);
    __privateSet(this, _el, el);
    __privateSet(this, _check, check);
    __privateSet(this, _state, state);
    if (__privateGet(this, _state).hidden) this.hide();
    __privateGet(this, _el).addEventListener("mousemove", ({ screenX, screenY }) => {
      if (screenX === __privateGet(this, _state).x && screenY === __privateGet(this, _state).y) return;
      __privateGet(this, _state).x = screenX, __privateGet(this, _state).y = screenY;
      this.show();
      if (__privateGet(this, _timeout)) clearTimeout(__privateGet(this, _timeout));
      if (check()) __privateSet(this, _timeout, setTimeout(this.hide.bind(this), 1e3));
    }, false);
  }
  cloneFor(el) {
    return new _CursorAutohider(el, __privateGet(this, _check), __privateGet(this, _state));
  }
  hide() {
    __privateGet(this, _el).style.cursor = "none";
    __privateGet(this, _state).hidden = true;
  }
  show() {
    __privateGet(this, _el).style.removeProperty("cursor");
    __privateGet(this, _state).hidden = false;
  }
};
_timeout = new WeakMap();
_el = new WeakMap();
_check = new WeakMap();
_state = new WeakMap();
let CursorAutohider = _CursorAutohider;
class History extends EventTarget {
  constructor() {
    super(...arguments);
    __privateAdd(this, _arr, []);
    __privateAdd(this, _index, -1);
  }
  pushState(x) {
    const last = __privateGet(this, _arr)[__privateGet(this, _index)];
    if (last === x || (last == null ? void 0 : last.fraction) && last.fraction === x.fraction) return;
    __privateGet(this, _arr)[++__privateWrapper(this, _index)._] = x;
    __privateGet(this, _arr).length = __privateGet(this, _index) + 1;
    this.dispatchEvent(new Event("index-change"));
  }
  replaceState(x) {
    const index = __privateGet(this, _index);
    __privateGet(this, _arr)[index] = x;
  }
  back() {
    const index = __privateGet(this, _index);
    if (index <= 0) return;
    const detail = { state: __privateGet(this, _arr)[index - 1] };
    __privateSet(this, _index, index - 1);
    this.dispatchEvent(new CustomEvent("popstate", { detail }));
    this.dispatchEvent(new Event("index-change"));
  }
  forward() {
    const index = __privateGet(this, _index);
    if (index >= __privateGet(this, _arr).length - 1) return;
    const detail = { state: __privateGet(this, _arr)[index + 1] };
    __privateSet(this, _index, index + 1);
    this.dispatchEvent(new CustomEvent("popstate", { detail }));
    this.dispatchEvent(new Event("index-change"));
  }
  get canGoBack() {
    return __privateGet(this, _index) > 0;
  }
  get canGoForward() {
    return __privateGet(this, _index) < __privateGet(this, _arr).length - 1;
  }
  clear() {
    __privateSet(this, _arr, []);
    __privateSet(this, _index, -1);
  }
}
_arr = new WeakMap();
_index = new WeakMap();
const languageInfo = (lang) => {
  var _a, _b;
  if (!lang) return {};
  try {
    const canonical = Intl.getCanonicalLocales(lang)[0];
    const locale = new Intl.Locale(canonical);
    const isCJK = ["zh", "ja", "kr"].includes(locale.language);
    const direction = (_b = ((_a = locale.getTextInfo) == null ? void 0 : _a.call(locale)) ?? locale.textInfo) == null ? void 0 : _b.direction;
    return { canonical, locale, isCJK, direction };
  } catch (e) {
    console.warn(e);
    return {};
  }
};
class View extends HTMLElement {
  constructor() {
    super();
    __privateAdd(this, _View_instances);
    __privateAdd(this, _root, this.attachShadow({ mode: "closed" }));
    __privateAdd(this, _sectionProgress);
    __privateAdd(this, _tocProgress);
    __privateAdd(this, _pageProgress);
    __privateAdd(this, _searchResults, /* @__PURE__ */ new Map());
    __privateAdd(this, _searchDraw);
    __privateAdd(this, _searchDrawOptions);
    __privateAdd(this, _cursorAutohider, new CursorAutohider(this, () => this.hasAttribute("autohide-cursor")));
    __publicField(this, "isFixedLayout", false);
    __publicField(this, "lastLocation");
    __publicField(this, "history", new History());
    this.history.addEventListener("popstate", ({ detail }) => {
      const resolved = this.resolveNavigation(detail.state);
      this.renderer.goTo(resolved);
    });
  }
  async open(book) {
    var _a, _b;
    if (typeof book === "string" || typeof book.arrayBuffer === "function" || book.isDirectory) book = await makeBook(book);
    this.book = book;
    this.language = languageInfo((_a = book.metadata) == null ? void 0 : _a.language);
    if (book.splitTOCHref && book.getTOCFragment) {
      const ids = book.sections.map((s) => s.id);
      __privateSet(this, _sectionProgress, new SectionProgress(book.sections, 1500, 1600));
      const splitHref = book.splitTOCHref.bind(book);
      const getFragment = book.getTOCFragment.bind(book);
      __privateSet(this, _tocProgress, new TOCProgress());
      await __privateGet(this, _tocProgress).init({
        toc: book.toc ?? [],
        ids,
        splitHref,
        getFragment
      });
      __privateSet(this, _pageProgress, new TOCProgress());
      await __privateGet(this, _pageProgress).init({
        toc: book.pageList ?? [],
        ids,
        splitHref,
        getFragment
      });
    }
    this.isFixedLayout = ((_b = this.book.rendition) == null ? void 0 : _b.layout) === "pre-paginated";
    if (this.isFixedLayout) {
      await __vitePreload(() => import("./fixed-layout-DomJBeRT.js"), true ? [] : void 0, import.meta.url);
      this.renderer = document.createElement("foliate-fxl");
    } else {
      await __vitePreload(() => import("./paginator-CSPtPCSK.js"), true ? [] : void 0, import.meta.url);
      this.renderer = document.createElement("foliate-paginator");
    }
    this.renderer.setAttribute("exportparts", "head,foot,filter");
    this.renderer.addEventListener("load", (e) => __privateMethod(this, _View_instances, onLoad_fn).call(this, e.detail));
    this.renderer.addEventListener("relocate", (e) => __privateMethod(this, _View_instances, onRelocate_fn).call(this, e.detail));
    this.renderer.addEventListener("create-overlayer", (e) => e.detail.attach(__privateMethod(this, _View_instances, createOverlayer_fn).call(this, e.detail)));
    this.renderer.open(book);
    __privateGet(this, _root).append(this.renderer);
    if (book.sections.some((section) => section.mediaOverlay)) {
      const activeClass = book.media.activeClass;
      const playbackActiveClass = book.media.playbackActiveClass;
      this.mediaOverlay = book.getMediaOverlay();
      let lastActive;
      this.mediaOverlay.addEventListener("highlight", (e) => {
        const resolved = this.resolveNavigation(e.detail.text);
        this.renderer.goTo(resolved).then(() => {
          const { doc } = this.renderer.getContents().find((x) => x.index = resolved.index);
          const el = resolved.anchor(doc);
          el.classList.add(activeClass);
          if (playbackActiveClass) el.ownerDocument.documentElement.classList.add(playbackActiveClass);
          lastActive = new WeakRef(el);
        });
      });
      this.mediaOverlay.addEventListener("unhighlight", () => {
        const el = lastActive == null ? void 0 : lastActive.deref();
        if (el) {
          el.classList.remove(activeClass);
          if (playbackActiveClass) el.ownerDocument.documentElement.classList.remove(playbackActiveClass);
        }
      });
    }
  }
  close() {
    var _a, _b;
    (_a = this.renderer) == null ? void 0 : _a.destroy();
    (_b = this.renderer) == null ? void 0 : _b.remove();
    __privateSet(this, _sectionProgress, null);
    __privateSet(this, _tocProgress, null);
    __privateSet(this, _pageProgress, null);
    __privateSet(this, _searchResults, /* @__PURE__ */ new Map());
    this.lastLocation = null;
    this.history.clear();
    this.tts = null;
    this.mediaOverlay = null;
  }
  goToTextStart() {
    var _a, _b;
    return this.goTo(((_b = (_a = this.book.landmarks) == null ? void 0 : _a.find((m) => m.type.includes("bodymatter") || m.type.includes("text"))) == null ? void 0 : _b.href) ?? this.book.sections.findIndex((s) => s.linear !== "no"));
  }
  async init({ lastLocation, showTextStart }) {
    const resolved = lastLocation ? this.resolveNavigation(lastLocation) : null;
    if (resolved) {
      await this.renderer.goTo(resolved);
      this.history.pushState(lastLocation);
    } else if (showTextStart) await this.goToTextStart();
    else {
      this.history.pushState(0);
      await this.next();
    }
  }
  async addAnnotation(annotation, remove) {
    var _a;
    const { value } = annotation;
    if (value.startsWith(SEARCH_PREFIX)) {
      const cfi = value.replace(SEARCH_PREFIX, "");
      const { index: index2, anchor: anchor2 } = await this.resolveNavigation(cfi);
      const obj2 = __privateMethod(this, _View_instances, getOverlayer_fn).call(this, index2);
      if (obj2) {
        const { overlayer, doc } = obj2;
        if (remove) {
          overlayer.remove(value);
          return;
        }
        const range = doc ? anchor2(doc) : anchor2;
        overlayer.add(value, range, __privateGet(this, _searchDraw), __privateGet(this, _searchDrawOptions));
      }
      return;
    }
    const { index, anchor } = await this.resolveNavigation(value);
    const obj = __privateMethod(this, _View_instances, getOverlayer_fn).call(this, index);
    if (obj) {
      const { overlayer, doc } = obj;
      overlayer.remove(value);
      if (!remove) {
        const range = doc ? anchor(doc) : anchor;
        const draw = (func, opts) => overlayer.add(value, range, func, opts);
        __privateMethod(this, _View_instances, emit_fn).call(this, "draw-annotation", { draw, annotation, doc, range });
      }
    }
    const label = ((_a = __privateGet(this, _tocProgress).getProgress(index)) == null ? void 0 : _a.label) ?? "";
    return { index, label };
  }
  deleteAnnotation(annotation) {
    return this.addAnnotation(annotation, true);
  }
  async showAnnotation(annotation) {
    const { value } = annotation;
    const resolved = await this.goTo(value);
    if (resolved) {
      const { index, anchor } = resolved;
      const { doc } = __privateMethod(this, _View_instances, getOverlayer_fn).call(this, index);
      const range = anchor(doc);
      __privateMethod(this, _View_instances, emit_fn).call(this, "show-annotation", { value, index, range });
    }
  }
  getCFI(index, range) {
    const baseCFI = this.book.sections[index].cfi ?? fake.fromIndex(index);
    if (!range) return baseCFI;
    return joinIndir(baseCFI, fromRange(range));
  }
  resolveCFI(cfi) {
    if (this.book.resolveCFI)
      return this.book.resolveCFI(cfi);
    else {
      const parts = parse(cfi);
      const index = fake.toIndex((parts.parent ?? parts).shift());
      const anchor = (doc) => toRange(doc, parts);
      return { index, anchor };
    }
  }
  resolveNavigation(target) {
    try {
      if (typeof target === "number") return { index: target };
      if (typeof target.fraction === "number") {
        const [index, anchor] = __privateGet(this, _sectionProgress).getSection(target.fraction);
        return { index, anchor };
      }
      if (isCFI.test(target)) return this.resolveCFI(target);
      return this.book.resolveHref(target);
    } catch (e) {
      console.error(e);
      console.error(`Could not resolve target ${target}`);
    }
  }
  async goTo(target) {
    const resolved = this.resolveNavigation(target);
    try {
      await this.renderer.goTo(resolved);
      this.history.pushState(target);
      return resolved;
    } catch (e) {
      console.error(e);
      console.error(`Could not go to ${target}`);
    }
  }
  async goToFraction(frac) {
    const [index, anchor] = __privateGet(this, _sectionProgress).getSection(frac);
    await this.renderer.goTo({ index, anchor });
    this.history.pushState({ fraction: frac });
  }
  async select(target) {
    try {
      const obj = await this.resolveNavigation(target);
      await this.renderer.goTo({ ...obj, select: true });
      this.history.pushState(target);
    } catch (e) {
      console.error(e);
      console.error(`Could not go to ${target}`);
    }
  }
  deselect() {
    for (const { doc } of this.renderer.getContents())
      doc.defaultView.getSelection().removeAllRanges();
  }
  getSectionFractions() {
    var _a;
    return (((_a = __privateGet(this, _sectionProgress)) == null ? void 0 : _a.sectionFractions) ?? []).map((x) => x + Number.EPSILON);
  }
  getProgressOf(index, range) {
    var _a, _b;
    const tocItem = (_a = __privateGet(this, _tocProgress)) == null ? void 0 : _a.getProgress(index, range);
    const pageItem = (_b = __privateGet(this, _pageProgress)) == null ? void 0 : _b.getProgress(index, range);
    return { tocItem, pageItem };
  }
  async getTOCItemOf(target) {
    try {
      const { index, anchor } = await this.resolveNavigation(target);
      const doc = await this.book.sections[index].createDocument();
      const frag = anchor(doc);
      const isRange = frag instanceof Range;
      const range = isRange ? frag : doc.createRange();
      if (!isRange) range.selectNodeContents(frag);
      return __privateGet(this, _tocProgress).getProgress(index, range);
    } catch (e) {
      console.error(e);
      console.error(`Could not get ${target}`);
    }
  }
  async prev(distance) {
    await this.renderer.prev(distance);
  }
  async next(distance) {
    await this.renderer.next(distance);
  }
  goLeft() {
    return this.book.dir === "rtl" ? this.next() : this.prev();
  }
  goRight() {
    return this.book.dir === "rtl" ? this.prev() : this.next();
  }
  async *search(opts) {
    var _a;
    this.clearSearch();
    __privateSet(this, _searchDraw, opts.draw ?? Overlayer.outline);
    __privateSet(this, _searchDrawOptions, opts.drawOptions);
    const { searchMatcher } = await __vitePreload(async () => {
      const { searchMatcher: searchMatcher2 } = await import("./search-CQGJojwL.js");
      return { searchMatcher: searchMatcher2 };
    }, true ? [] : void 0, import.meta.url);
    const { query, index } = opts;
    const matcher = searchMatcher(
      textWalker,
      { defaultLocale: this.language, ...opts }
    );
    const iter = index != null ? __privateMethod(this, _View_instances, searchSection_fn).call(this, matcher, query, index) : __privateMethod(this, _View_instances, searchBook_fn).call(this, matcher, query);
    const list = [];
    __privateGet(this, _searchResults).set(index, list);
    for await (const result of iter) {
      if (result.subitems) {
        const list2 = result.subitems.map(({ cfi }) => ({ value: SEARCH_PREFIX + cfi }));
        __privateGet(this, _searchResults).set(result.index, list2);
        for (const item of list2) this.addAnnotation(item);
        yield {
          label: ((_a = __privateGet(this, _tocProgress).getProgress(result.index)) == null ? void 0 : _a.label) ?? "",
          subitems: result.subitems
        };
      } else {
        if (result.cfi) {
          const item = { value: SEARCH_PREFIX + result.cfi };
          list.push(item);
          this.addAnnotation(item);
        }
        yield result;
      }
    }
    yield "done";
  }
  clearSearch() {
    for (const list of __privateGet(this, _searchResults).values())
      for (const item of list) this.deleteAnnotation(item);
    __privateGet(this, _searchResults).clear();
  }
  async initTTS(granularity = "word", highlight) {
    const doc = this.renderer.getContents()[0].doc;
    if (this.tts && this.tts.doc === doc) return;
    const { TTS } = await __vitePreload(async () => {
      const { TTS: TTS2 } = await import("./tts-CMHuV_KD.js");
      return { TTS: TTS2 };
    }, true ? [] : void 0, import.meta.url);
    this.tts = new TTS(doc, textWalker, highlight || ((range) => this.renderer.scrollToAnchor(range, true)), granularity);
  }
  startMediaOverlay() {
    const { index } = this.renderer.getContents()[0];
    return this.mediaOverlay.start(index);
  }
}
_root = new WeakMap();
_sectionProgress = new WeakMap();
_tocProgress = new WeakMap();
_pageProgress = new WeakMap();
_searchResults = new WeakMap();
_searchDraw = new WeakMap();
_searchDrawOptions = new WeakMap();
_cursorAutohider = new WeakMap();
_View_instances = new WeakSet();
emit_fn = function(name, detail, cancelable) {
  return this.dispatchEvent(new CustomEvent(name, { detail, cancelable }));
};
onRelocate_fn = function({ reason, range, index, fraction, size }) {
  var _a, _b, _c;
  const progress = ((_a = __privateGet(this, _sectionProgress)) == null ? void 0 : _a.getProgress(index, fraction, size)) ?? {};
  const tocItem = (_b = __privateGet(this, _tocProgress)) == null ? void 0 : _b.getProgress(index, range);
  const pageItem = (_c = __privateGet(this, _pageProgress)) == null ? void 0 : _c.getProgress(index, range);
  const cfi = this.getCFI(index, range);
  this.lastLocation = { ...progress, tocItem, pageItem, cfi, range };
  if (reason === "snap" || reason === "page" || reason === "scroll")
    this.history.replaceState(cfi);
  __privateMethod(this, _View_instances, emit_fn).call(this, "relocate", this.lastLocation);
};
onLoad_fn = function({ doc, index }) {
  var _a, _b;
  (_a = doc.documentElement).lang || (_a.lang = this.language.canonical ?? "");
  if (!this.language.isCJK)
    (_b = doc.documentElement).dir || (_b.dir = this.language.direction ?? "");
  __privateMethod(this, _View_instances, handleLinks_fn).call(this, doc, index);
  __privateGet(this, _cursorAutohider).cloneFor(doc.documentElement);
  __privateMethod(this, _View_instances, emit_fn).call(this, "load", { doc, index });
};
handleLinks_fn = function(doc, index) {
  const { book } = this;
  const section = book.sections[index];
  doc.addEventListener("click", (e) => {
    var _a, _b;
    const a = e.target.closest("a[href]");
    if (!a) return;
    e.preventDefault();
    const href_ = a.getAttribute("href");
    const href = ((_a = section == null ? void 0 : section.resolveHref) == null ? void 0 : _a.call(section, href_)) ?? href_;
    if ((_b = book == null ? void 0 : book.isExternal) == null ? void 0 : _b.call(book, href))
      Promise.resolve(__privateMethod(this, _View_instances, emit_fn).call(this, "external-link", { a, href_ }, true)).then((x) => x ? globalThis.open(href_, "_blank") : null).catch((e2) => console.error(e2));
    else Promise.resolve(__privateMethod(this, _View_instances, emit_fn).call(this, "link", { a, href }, true)).then((x) => x ? this.goTo(href) : null).catch((e2) => console.error(e2));
  });
};
getOverlayer_fn = function(index) {
  return this.renderer.getContents().find((x) => x.index === index && x.overlayer);
};
createOverlayer_fn = function({ doc, index }) {
  const overlayer = new Overlayer();
  doc.addEventListener("click", (e) => {
    const [value, range] = overlayer.hitTest(e);
    if (value && !value.startsWith(SEARCH_PREFIX)) {
      __privateMethod(this, _View_instances, emit_fn).call(this, "show-annotation", { value, index, range });
    }
  }, false);
  const list = __privateGet(this, _searchResults).get(index);
  if (list) for (const item of list) this.addAnnotation(item);
  __privateMethod(this, _View_instances, emit_fn).call(this, "create-overlay", { index });
  return overlayer;
};
searchSection_fn = async function* (matcher, query, index) {
  const doc = await this.book.sections[index].createDocument();
  for (const { range, excerpt } of matcher(doc, query))
    yield { cfi: this.getCFI(index, range), excerpt };
};
searchBook_fn = async function* (matcher, query) {
  const { sections } = this.book;
  for (const [index, { createDocument }] of sections.entries()) {
    if (!createDocument) continue;
    const doc = await createDocument();
    const subitems = Array.from(matcher(doc, query), ({ range, excerpt }) => ({ cfi: this.getCFI(index, range), excerpt }));
    const progress = (index + 1) / sections.length;
    yield { progress };
    if (subitems.length) yield { index, subitems };
  }
};
customElements.define("foliate-view", View);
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
export {
  toRange as a,
  fromElements as f,
  parse as p,
  toElement as t
};
