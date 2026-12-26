import { MARKDOWN_CSS } from '../shared/markdownCss'
import { PRONUNCIATION_CSS } from '../shared/Pronunciation'

/**
 * CSS injected into the Shadow DOM so host page styles never leak in or out.
 *
 * The extension deliberately draws NOTHING on the page itself: the browser's
 * own selection highlight is the only marker, which keeps copy, right-click
 * and drag behaving exactly as the page intended.
 */
export const SHADOW_CSS = `
/* Zero-size, absolutely-positioned host anchored at the document origin, so
   every absolutely-positioned child can use page coordinates directly. */
:host {
  all: initial;
  position: absolute !important;
  top: 0 !important; left: 0 !important;
  width: 0 !important; height: 0 !important;
  overflow: visible !important;
  z-index: 2147483647 !important;
}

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

/* ---- inline explanation box ---- */
.ie-inline {
  position: absolute; z-index: 2147483646;
  width: 420px; max-width: calc(100vw - 32px);
  display: flex; flex-direction: column;
  background: #FFFFFF; border: 1px solid #D1D5DB; border-radius: 14px;
  box-shadow: 0 8px 32px rgba(17, 24, 39, 0.16);
  overflow: hidden;
  animation: ie-pop 0.14s ease-out;
}
.ie-inline:before {
  content: '';
  position: absolute; top: -7px; left: 24px;
  width: 14px; height: 14px;
  background: #FFFFFF; border-left: 1px solid #D1D5DB; border-top: 1px solid #D1D5DB;
  transform: rotate(45deg);
}
.ie-inline-header {
  display: flex; align-items: center; gap: 8px;
  padding: 10px 14px; border-bottom: 1px solid #F0F1F3;
  background: #FAFBFC; user-select: none;
}
.ie-inline-logo {
  width: 20px; height: 20px; border-radius: 6px; background: #2563EB;
  color: #fff; font-size: 12px; font-weight: 700;
  display: flex; align-items: center; justify-content: center; flex: none;
}
.ie-inline-title { font-size: 14px; font-weight: 600; color: #111827; flex: 1; }
.ie-inline-close, .ie-inline-type {
  width: 24px; height: 24px; border-radius: 6px; font-size: 14px; color: #6B7280;
  display: flex; align-items: center; justify-content: center; flex: none;
}
.ie-inline-close:hover, .ie-inline-type:hover { background: #E5E7EB; color: #111827; }
.ie-inline-type { font-size: 12px; font-weight: 600; }
.ie-inline-type.ie-on { background: #EFF4FE; color: #2563EB; }

/* ---- font size / line height controls ---- */
.ie-typo {
  display: flex; align-items: center; gap: 3px;
  padding: 7px 12px; border-bottom: 1px solid #F0F1F3; background: #FAFBFC;
  user-select: none;
}
.ie-typo-label { font-size: 12px; color: #6B7280; margin-right: 3px; }
.ie-typo button {
  width: 22px; height: 22px; border-radius: 6px; font-size: 14px; line-height: 1;
  color: #374151; background: #FFFFFF; border: 1px solid #E5E7EB;
  display: flex; align-items: center; justify-content: center; flex: none;
}
.ie-typo button:hover:not(:disabled) { border-color: #2563EB; color: #2563EB; }
.ie-typo button:disabled { color: #C7CDD6; cursor: default; }
.ie-typo-val {
  min-width: 26px; text-align: center; font-size: 12px; color: #111827;
  font-variant-numeric: tabular-nums;
}
.ie-typo-gap { flex: 1; }
.ie-typo-reset {
  width: auto !important; padding: 0 8px; font-size: 12px !important; margin-left: 6px;
}

.ie-inline-body {
  padding: 12px 14px; overflow-y: auto; max-height: 45vh; min-height: 60px;
  font-size: var(--ie-font-size, 14px); color: #111827;
}

/* ---- resizing ---- */
/* The dragged size wins; JS already clamps it to the viewport. */
.ie-inline.ie-resized { max-width: none; }
/* Once the user picks a size, the body fills whatever height is left over. */
.ie-inline.ie-resized .ie-inline-body {
  max-height: none; flex: 1 1 auto; min-height: 0;
}
.ie-resize-handle {
  position: absolute; right: 0; bottom: 0; width: 15px; height: 15px;
  cursor: nwse-resize; touch-action: none; z-index: 3;
}
.ie-resize-handle:after {
  content: ''; position: absolute; right: 3px; bottom: 3px; width: 7px; height: 7px;
  border-right: 2px solid #C7CDD6; border-bottom: 2px solid #C7CDD6;
  border-bottom-right-radius: 3px;
}
.ie-resize-handle:hover:after { border-color: #2563EB; }
.ie-msg-user {
  margin: 0 0 8px; padding: 7px 10px; background: #EFF4FE; border-radius: 10px;
  font-size: 0.86em; color: #2563EB; white-space: pre-wrap;
  display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;
}
.ie-msg-assistant { margin: 0 0 8px; }

/* blinking caret on the answer currently streaming in */
.ie-streaming > :last-child:after {
  content: '';
  display: inline-block; vertical-align: -1px;
  width: 6px; height: 14px; margin-left: 3px;
  background: #2563EB; border-radius: 1px;
  animation: ie-caret 1s steps(1, end) infinite;
}
@keyframes ie-caret { 0%, 50% { opacity: 1; } 50.01%, 100% { opacity: 0; } }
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
.ie-settings-link { color: #2563EB; text-decoration: underline; cursor: pointer; background: none; border: none; padding: 0; font-size: inherit; }

/* ---- follow-up input ---- */
.ie-inline-footer { padding: 8px 14px 10px; border-top: 1px solid #F0F1F3; background: #FAFBFC; }
.ie-input-row { display: flex; align-items: flex-end; gap: 6px; }
.ie-input {
  flex: 1; resize: none; border: 1px solid #E5E7EB; border-radius: 12px;
  padding: 6px 12px; font-size: 13px; line-height: 1.5; color: #111827;
  outline: none; max-height: 80px; background: #FFFFFF; font-family: inherit;
}
.ie-input:focus { border-color: #2563EB; }
.ie-send {
  width: 30px; height: 30px; border-radius: 50%; background: #2563EB; color: #fff;
  display: flex; align-items: center; justify-content: center; flex: none; font-size: 13px;
}
.ie-send:disabled { background: #C7D4F5; cursor: default; }
.ie-send.ie-stop { background: #111827; font-size: 10px; }
.ie-send.ie-stop:hover { background: #374151; }

${MARKDOWN_CSS}
${PRONUNCIATION_CSS}

/* ---- note editor ---- */
.ie-note {
  position: absolute; z-index: 2147483647; width: 300px; padding: 8px;
  background: #FFFFFF; border: 1px solid #E5E7EB; border-radius: 10px;
  box-shadow: 0 6px 24px rgba(17, 24, 39, 0.18); animation: ie-pop 0.12s ease-out;
}
.ie-note-input {
  display: block; width: 100%; resize: vertical; border: 1px solid #E5E7EB; border-radius: 8px;
  padding: 6px 8px; font-size: 13px; line-height: 1.5; color: #111827; outline: none; background: #FFFFFF;
}
.ie-note-input:focus { border-color: #2563EB; }
.ie-note-explains { margin-top: 8px; max-height: 220px; overflow: auto; }
.ie-note-explain { border-top: 1px solid #F0F1F3; padding: 4px 0; font-size: 12.5px; color: #374151; }
.ie-note-explain summary { cursor: pointer; display: flex; gap: 6px; align-items: center; }
.ie-note-explain summary span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ie-note-explain summary button { color: #9CA3AF; padding: 0 4px; }
.ie-note-explain summary button:hover { color: #DC2626; }
.ie-note-explain .ie-md { --ie-font-size: 12.5px; padding: 4px 2px; }
.ie-save { padding: 2px 8px; font-size: 12px; border-radius: 7px; background: #EFF4FE; color: #2563EB; margin-right: 4px; }
.ie-save:disabled { background: transparent; color: #059669; cursor: default; }
.ie-inline-note { padding: 8px 14px; border-top: 1px solid #F0F1F3; }
.ie-inline-note-text { font-size: 13px; line-height: 1.6; color: #374151; white-space: pre-wrap; cursor: text; max-height: 120px; overflow: auto; }
.ie-note-row { display: flex; align-items: center; gap: 6px; margin-top: 6px; }
.ie-note-count { font-size: 11px; color: #9CA3AF; }
.ie-note-cancel, .ie-note-save { padding: 4px 12px; font-size: 12.5px; border-radius: 7px; }
.ie-note-cancel { border: 1px solid #E5E7EB !important; }
.ie-note-save { background: #2563EB; color: #fff; }

/* One single horizontal row — never wraps into two lines. */
.ie-toolbar { max-width: calc(100vw - 16px); flex-wrap: nowrap; }
.ie-toolbar button { padding: 5px 8px; font-size: 12.5px; }
.ie-key { margin-left: 3px; font: 10px/1 ui-monospace, Menlo, Consolas, monospace; color: #9CA3AF; }
.ie-toolbar button:hover .ie-key { color: inherit; }
.ie-saved-dot { display: inline-block; width: 5px; height: 5px; margin-left: 3px; vertical-align: super; border-radius: 50%; background: #2563EB; }
.ie-toolbar .ie-toolbar-status {
  position: absolute; top: calc(100% + 4px); left: 0; right: 0; min-width: 260px;
  padding: 5px 8px; white-space: normal; font-size: 12px; text-align: center;
  background: #FFFFFF; border: 1px solid #E5E7EB; border-radius: 8px;
  box-shadow: 0 6px 24px rgba(17, 24, 39, 0.14); color: #374151;
}

`
