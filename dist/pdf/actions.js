import { c as clientExports, j as jsxRuntimeExports, r as reactExports } from "../assets/idb-CnXp8Jd6.js";
import { u as useSavedPage, P as PageActions, i as inListPage, N as NewNoteButton } from "../assets/PageActions-BDKjp3Gc.js";
import "../assets/useDismiss-CRp1BlUv.js";
import "../assets/pages-BNgM8NTI.js";
import "../assets/webdav-CPRNxBpX.js";
function PdfActions({ id: id2 }) {
  const { page, pages } = useSavedPage(id2);
  const [w, setW] = reactExports.useState(innerWidth);
  reactExports.useEffect(() => {
    const f = () => setW(innerWidth);
    addEventListener("resize", f);
    return () => removeEventListener("resize", f);
  }, []);
  const brief = w < 1200;
  return /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
    page && /* @__PURE__ */ jsxRuntimeExports.jsx(PageActions, { page, pages, brief, onDeleted: () => {
      if (inListPage()) return;
      const status = document.querySelector("#status");
      status.hidden = false;
      status.textContent = "已删除，可以关闭这个页面了。";
    } }),
    /* @__PURE__ */ jsxRuntimeExports.jsx(NewNoteButton, { brief })
  ] });
}
const id = new URLSearchParams(location.hash.slice(1)).get("saved");
if (id) clientExports.createRoot(document.querySelector("#page-actions")).render(/* @__PURE__ */ jsxRuntimeExports.jsx(PdfActions, { id }));
