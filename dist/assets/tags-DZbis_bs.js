import { i as isDocEntry, e as editPages } from "./pages-Dmezn2Po.js";
const TAG_MAX = 16;
const DOCS_TAG = "PDF·书";
const cleanTag = (name) => name.replace(/[#＃,，、;；"'\s]+/g, " ").trim().slice(0, TAG_MAX);
const unique = (tags) => {
  const seen = /* @__PURE__ */ new Set();
  return tags.map(cleanTag).filter((t) => {
    const k = t.toLowerCase();
    return t && t !== DOCS_TAG && !seen.has(k) && !!seen.add(k);
  });
};
const tagsOf = (p) => unique([...p.folder ? [p.folder] : [], ...p.tags ?? []]);
const allTagsOf = (p) => [...isDocEntry(p) ? [DOCS_TAG] : [], ...tagsOf(p)];
function countTags(pages) {
  const n = /* @__PURE__ */ new Map();
  for (const p of pages) for (const t of allTagsOf(p)) n.set(t, (n.get(t) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh"));
}
const withTags = (p, tags) => {
  const next = unique(tags);
  return next.join("\n") === tagsOf(p).join("\n") && !p.folder ? p : { ...p, folder: void 0, tags: next.length ? next : void 0, updatedAt: Date.now() };
};
const setTags = (byId) => editPages((l) => l.map((p) => byId[p.id] ? withTags(p, byId[p.id]) : p));
const addTags = (byId) => editPages((l) => l.map((p) => byId[p.id]?.length ? withTags(p, [...tagsOf(p), ...byId[p.id]]) : p));
async function renameTag(from, to) {
  const name = cleanTag(to);
  if (!name || name === from || name === DOCS_TAG) return;
  await editPages((l) => l.map((p) => tagsOf(p).includes(from) ? withTags(p, tagsOf(p).map((t) => t === from ? name : t)) : p));
  return name;
}
const removeTag = (name) => editPages((l) => l.map((p) => tagsOf(p).includes(name) ? withTags(p, tagsOf(p).filter((t) => t !== name)) : p));
export {
  DOCS_TAG as D,
  TAG_MAX as T,
  addTags as a,
  cleanTag as b,
  countTags as c,
  renameTag as d,
  allTagsOf as e,
  removeTag as r,
  setTags as s,
  tagsOf as t
};
