import { j as jsxRuntimeExports } from "./client-C0CDresp.js";
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(v)));
function ResizeHandle({ width, min, max, defaultWidth, edge, onChange, onCommit, style }) {
  const onPointerDown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const startX = e.clientX;
    const startW = width;
    let last = width;
    const frames = [...document.querySelectorAll("iframe")];
    frames.forEach((f) => {
      f.style.pointerEvents = "none";
    });
    const prevCursor = document.body.style.cursor;
    const prevSelect = document.body.style.userSelect;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    const move = (ev) => {
      const dx = ev.clientX - startX;
      last = clamp(startW + (edge === "right" ? dx : -dx), min, max);
      onChange(last);
    };
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      frames.forEach((f) => {
        f.style.pointerEvents = "";
      });
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevSelect;
      onCommit(last);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsx(
    "div",
    {
      role: "separator",
      "aria-orientation": "vertical",
      title: "拖动调整宽度，双击恢复默认",
      onPointerDown,
      onDoubleClick: () => {
        onChange(defaultWidth);
        onCommit(defaultWidth);
      },
      className: "group absolute top-0 z-30 h-full w-2 cursor-col-resize",
      style: { [edge === "right" ? "right" : "left"]: -4, ...style },
      children: /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "mx-auto h-full w-0.5 bg-transparent transition-colors group-hover:bg-[#2563EB]/60" })
    }
  );
}
export {
  ResizeHandle as R
};
