# InstaExplain

划词即问 AI 的 Chrome 扩展：选中网页上的任意文字，一键 **解释 / 翻译 / 总结 / 问 AI**。不绑定单一模型，支持自定义 **DeepSeek / OpenAI / Ollama（本地）**。

风格类似 Kimi 浏览器助手 / Monica，但模型完全由你自己掌控。

## 功能

- **划词工具条**：任意网页选中文字后浮出小工具条 —— 解释 / 翻译 / 总结 / 问 AI，点击空白处或按 `Esc` 消失
- **AI 浮动解释窗**：Shadow DOM 隔离（不污染宿主页样式），Markdown 渲染（表格、代码块高亮），底部输入框「有什么问题尽管问我」支持多轮追问，标题栏可拖动
- **侧边栏（Side Panel）**：点击工具栏图标 →「打开侧边栏」，或快捷键 `Ctrl+B`（Mac: `Command+B`）。一键「总结当前网页」（Readability 提取正文，核心观点 / 关键事实 / 结论三段式），也可勾选「附带当前网页内容」自由提问
- **多模型 Provider**：DeepSeek（`deepseek-chat` / `deepseek-reasoner`）、OpenAI（`gpt-4.1` 等，可自定义模型名）、Ollama（本地 `deepseek-r1` / `qwen` / `llama` 等，可改 baseUrl）
- **设置页**：Provider 单选、API Key（password 输入）、模型下拉 + 自定义、Temperature 0–2 滑块，保存到 `chrome.storage.sync`
- **友好的错误提示**：401 → 提示检查 API Key、网络错误、Ollama 未启动等都有明确中文提示，未配置 Key 时给出「去设置」入口
- API 调用统一走 background service worker，页面侧无 CORS 问题

## 安装

```bash
npm install
npm run build
```

然后打开 `chrome://extensions` → 开启「开发者模式」→「加载已解压的扩展程序」→ 选择 `dist/` 目录。

## 配置

1. 右键扩展图标 →「选项」（或 popup 里点「设置」）
2. 选择 Provider：
   - **DeepSeek**：到 [platform.deepseek.com](https://platform.deepseek.com/) 创建 API Key 填入
   - **OpenAI**：到 [platform.openai.com](https://platform.openai.com/api-keys) 创建 API Key 填入
   - **Ollama**：本地运行 `ollama serve` 并 `ollama pull deepseek-r1`，无需 API Key
3. 保存后即可在网页划词使用

## 目录结构

```
InstaExplain/
├── src/
│   ├── background/service-worker.ts   # AI 请求中转（避免页面 CORS）、快捷键、OPEN_OPTIONS
│   ├── content/
│   │   ├── content.ts                 # Shadow DOM 挂载 + Readability 正文提取
│   │   ├── styles.ts                  # 注入 Shadow DOM 的 CSS（字符串）
│   │   └── ui/                        # Root / Toolbar / FloatingPanel
│   ├── popup/                         # 状态概览 + 打开侧边栏/设置
│   ├── sidepanel/                     # 对话式侧边栏 + 总结当前网页
│   ├── options/                       # 设置页（Provider/Key/Model/Temperature）
│   ├── ai/                            # provider.ts / deepseek.ts / openai.ts / ollama.ts
│   ├── prompts.ts                     # 解释/翻译/总结 prompt 模板
│   └── shared/                        # storage 封装、消息类型、Markdown 组件
├── public/
│   ├── manifest.json
│   └── icons/                         # 由 scripts/gen-icons.mjs 生成
├── scripts/
│   ├── gen-icons.mjs                  # 纯 Node 生成 PNG 图标（无原生依赖）
│   └── smoke.mjs                      # dist 结构 + manifest 冒烟检查
├── vite.config.ts                     # 三个页面入口（root=src）
├── vite.content.config.ts             # content script → 自包含 IIFE 单文件
└── vite.background.config.ts          # service worker → 自包含 IIFE 单文件
```

## 开发命令

```bash
npm run build       # tsc 类型检查 + 三个 vite 构建，产出 dist/
npm run typecheck   # 仅 TypeScript 检查
npm run smoke       # 校验 dist 结构与 manifest 合法性
npm run icons       # 重新生成 icons/*.png
```

## 技术栈

- Chrome Manifest V3（service worker + side panel + content script）
- React 18 + TypeScript + Vite 6（多入口，不用 crxjs）
- TailwindCSS 4（popup / sidepanel / options），content script 用 Shadow DOM + 独立 CSS
- @mozilla/readability（网页正文提取）
- react-markdown + remark-gfm + rehype-highlight（AI 回答渲染）

## 已知限制

- AI 回答为一次性返回（非流式），请求期间显示加载动画
- `chrome://`、Chrome Web Store 等内置页面无法注入 content script
- 网页正文提取上限 15000 字符，超长文章会截断
