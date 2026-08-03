/**
 * Hand-written Markdown styles shared by the floating window (Shadow DOM) and
 * the side panel. Kept as a string so the content script can inject it without
 * relying on Vite CSS assets. Includes a minimal hljs (github-like) theme.
 */
export const MARKDOWN_CSS = `
/* Sizes are relative to --ie-font-size so the whole answer scales together
   when the user adjusts the type controls in the panel. */
.ie-md {
  font-size: var(--ie-font-size, 14px);
  line-height: var(--ie-line-height, 1.7);
  color: #111827; word-break: break-word;
}
.ie-md > :first-child { margin-top: 0; }
.ie-md > :last-child { margin-bottom: 0; }
.ie-md p { margin: 0 0 10px; }
.ie-md h1, .ie-md h2, .ie-md h3, .ie-md h4 { margin: 16px 0 8px; font-weight: 600; line-height: 1.4; }
.ie-md h1 { font-size: 1.3em; }
.ie-md h2 { font-size: 1.15em; }
.ie-md h3 { font-size: 1.07em; }
.ie-md h4 { font-size: 1em; }
.ie-md ul, .ie-md ol { margin: 0 0 10px; padding-left: 22px; }
.ie-md li { margin: 3px 0; }
.ie-md a { color: #2563EB; text-decoration: none; }
.ie-md a:hover { text-decoration: underline; }
.ie-md strong { font-weight: 600; }
.ie-md blockquote { margin: 0 0 10px; padding: 6px 12px; border-left: 3px solid #2563EB; background: #F3F6FD; color: #374151; border-radius: 0 6px 6px 0; }
.ie-md code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.93em; background: #F3F4F6; padding: 1px 5px; border-radius: 4px; }
.ie-md pre { margin: 0 0 10px; padding: 12px; background: #F8FAFC; border: 1px solid #E5E7EB; border-radius: 8px; overflow-x: auto; }
.ie-md pre code { background: transparent; padding: 0; font-size: 0.9em; line-height: 1.6; }
.ie-md table { margin: 0 0 12px; border-collapse: collapse; width: 100%; font-size: 0.93em; }
.ie-md th, .ie-md td { border: 1px solid #E5E7EB; padding: 6px 10px; text-align: left; }
.ie-md th { background: #F3F6FD; font-weight: 600; }
.ie-md tr:nth-child(even) td { background: #FAFBFC; }
.ie-md hr { border: none; border-top: 1px solid #E5E7EB; margin: 14px 0; }
.ie-md img { max-width: 100%; }
/* minimal hljs github-like theme */
.ie-md .hljs-comment, .ie-md .hljs-quote { color: #6a737d; }
.ie-md .hljs-keyword, .ie-md .hljs-selector-tag, .ie-md .hljs-template-tag, .ie-md .hljs-type { color: #d73a49; }
.ie-md .hljs-string, .ie-md .hljs-regexp, .ie-md .hljs-addition { color: #032f62; }
.ie-md .hljs-number, .ie-md .hljs-literal { color: #005cc5; }
.ie-md .hljs-title, .ie-md .hljs-section, .ie-md .hljs-name { color: #6f42c1; }
.ie-md .hljs-attr, .ie-md .hljs-attribute, .ie-md .hljs-variable, .ie-md .hljs-template-variable { color: #e36209; }
.ie-md .hljs-built_in, .ie-md .hljs-symbol, .ie-md .hljs-bullet { color: #005cc5; }
.ie-md .hljs-deletion { color: #b31d28; background: #ffeef0; }
.ie-md .hljs-emphasis { font-style: italic; }
.ie-md .hljs-strong { font-weight: 600; }
`
