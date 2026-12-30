import { c as clientExports, j as jsxRuntimeExports, r as reactExports } from "../assets/idb-ufl7348O.js";
import { u as useSavedPage, P as PageActions, i as inListPage, N as NewNoteButton } from "../assets/PageActions-DjYF67A9.js";
import "../assets/useDismiss-DQ8N-FhR.js";
import "../assets/pages-Bb27ehRx.js";
import "../assets/shelves-DWDCygS9.js";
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
