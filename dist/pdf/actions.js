import { c as clientExports, j as jsxRuntimeExports, r as reactExports } from "../assets/idb-CnXp8Jd6.js";
import { u as useSavedPage, P as PageActions, i as inListPage } from "../assets/PageActions-BAq85ntL.js";
import "../assets/useDismiss-CdpmH6oo.js";
import "../assets/pages-BNgM8NTI.js";
function PdfActions({ id: id2 }) {
  const { page, pages } = useSavedPage(id2);
  const [w, setW] = reactExports.useState(innerWidth);
  reactExports.useEffect(() => {
    const f = () => setW(innerWidth);
    addEventListener("resize", f);
    return () => removeEventListener("resize", f);
  }, []);
  if (!page) return null;
  return /* @__PURE__ */ jsxRuntimeExports.jsx(PageActions, { page, pages, brief: w < 1200, onDeleted: () => {
    if (inListPage()) return;
    const status = document.querySelector("#status");
    status.hidden = false;
    status.textContent = "已删除，可以关闭这个页面了。";
  } });
}
const id = new URLSearchParams(location.hash.slice(1)).get("saved");
if (id) clientExports.createRoot(document.querySelector("#page-actions")).render(/* @__PURE__ */ jsxRuntimeExports.jsx(PdfActions, { id }));
