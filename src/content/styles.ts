import { MARKDOWN_CSS } from '../shared/markdownCss'

/** CSS injected into the Shadow DOM so host page styles never leak in or out. */
export const SHADOW_CSS = `
:host { all: initial; }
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

/* ---- floating panel ---- */
.ie-panel {
  position: fixed; z-index: 2147483647;
  width: 380px; max-width: calc(100vw - 32px);
  display: flex; flex-direction: column;
  background: #FFFFFF; border: 1px solid #E5E7EB; border-radius: 14px;
  box-shadow: 0 12px 40px rgba(17, 24, 39, 0.18);
  overflow: hidden;
  animation: ie-pop 0.14s ease-out;
}
.ie-panel-header {
  display: flex; align-items: center; gap: 8px;
  padding: 10px 12px; border-bottom: 1px solid #F0F1F3;
  cursor: move; user-select: none; background: #FFFFFF;
}
.ie-panel-logo {
  width: 20px; height: 20px; border-radius: 6px; background: #2563EB;
  color: #fff; font-size: 12px; font-weight: 700;
  display: flex; align-items: center; justify-content: center; flex: none;
}
.ie-panel-title { font-size: 14px; font-weight: 600; color: #111827; flex: 1; }
.ie-panel-close {
  width: 24px; height: 24px; border-radius: 6px; font-size: 14px; color: #6B7280;
  display: flex; align-items: center; justify-content: center; flex: none;
}
.ie-panel-close:hover { background: #F3F4F6; color: #111827; }
.ie-panel-body {
  padding: 14px; overflow-y: auto; max-height: 55vh; min-height: 80px;
  font-size: 14px; color: #111827;
}
.ie-msg-user {
  margin: 0 0 10px; padding: 8px 12px; background: #EFF4FE; border-radius: 10px;
  font-size: 13px; color: #1F2937; white-space: pre-wrap;
  display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden;
}
.ie-msg-assistant { margin: 0 0 10px; }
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
.ie-error a, .ie-settings-link { color: #2563EB; text-decoration: underline; cursor: pointer; background: none; border: none; padding: 0; font-size: inherit; }
.ie-panel-footer { padding: 10px 12px; border-top: 1px solid #F0F1F3; background: #FFFFFF; }
.ie-input-row { display: flex; align-items: flex-end; gap: 8px; }
.ie-input {
  flex: 1; resize: none; border: 1px solid #E5E7EB; border-radius: 18px;
  padding: 8px 14px; font-size: 13px; line-height: 1.5; color: #111827;
  outline: none; max-height: 96px; background: #F9FAFB; font-family: inherit;
}
.ie-input:focus { border-color: #2563EB; background: #FFFFFF; }
.ie-send {
  width: 32px; height: 32px; border-radius: 50%; background: #2563EB; color: #fff;
  display: flex; align-items: center; justify-content: center; flex: none; font-size: 14px;
}
.ie-send:disabled { background: #C7D4F5; cursor: default; }

${MARKDOWN_CSS}
`
