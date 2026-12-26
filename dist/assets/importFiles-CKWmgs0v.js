import { c as tagNew } from "./autoTag-DEWMivZe.js";
import { c as BOOK_ACCEPT, d as bookFormat, l as listPages, b as isFileEntry, B as BOOK_MIME, e as editPages } from "./pages-Dmezn2Po.js";
import { a as putArticle } from "./idb-DmL6rQjH.js";
const IMPORT_ACCEPT = `application/pdf,.pdf,${BOOK_ACCEPT}`;
const isPdf = (f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);
async function importFiles(files, tags, onProgress) {
  const list = [...files].filter((f) => isPdf(f) || bookFormat(f.name));
  if (!list.length) return { message: "只能导入 PDF 和电子书（EPUB / MOBI / AZW3 / FB2 / CBZ）。", failed: true };
  const existing = (await listPages()).filter((p) => isFileEntry(p) && !p.deleted);
  const skipped = [];
  const errors = [];
  const added = [];
  let lastId;
  for (const [i, f] of list.entries()) {
    onProgress?.(`正在导入 ${i + 1}/${list.length}：${f.name}`);
    const format = isPdf(f) ? void 0 : bookFormat(f.name);
    const title = f.name.replace(/\.[a-z0-9]+$/i, "") || (format ? "电子书" : "PDF");
    const dup = existing.find((p) => p.title === title && p.size === f.size);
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
      await putArticle({ id, title, url: "", siteName, byline: "", content: "", savedAt, ...format ? { book: file } : { pdf: file } });
      await editPages((l) => [{ id, title, url: "", siteName, savedAt, size: f.size, pending: true, ...format ? { kind: "ebook", format } : { kind: "pdf" }, ...tags?.length ? { tags } : {}, updatedAt: Date.now() }, ...l]);
      existing.push({ id, title, size: f.size });
      lastId = id;
      added.push(id);
    } catch (e) {
      errors.push(`「${f.name}」没能导入：${e instanceof Error ? e.message : String(e)}`);
    }
  }
  if (added.length) void tagNew(added);
  if (added.length) void chrome.runtime.sendMessage({ type: "DRIVE_SYNC_NOW" }).catch(() => {
  });
  const message = [
    added.length ? `已导入 ${added.length} 个文件。` : "",
    skipped.length ? `${skipped.length === 1 ? `「${skipped[0]}」` : `${skipped.length} 个文件`}之前已经导入过，没有重复添加。` : "",
    ...errors
  ].filter(Boolean).join("");
  return { message, failed: errors.length > 0, lastId };
}
export {
  IMPORT_ACCEPT as I,
  importFiles as i
};
