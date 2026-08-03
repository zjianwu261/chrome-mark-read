# InstaExplain

划词即问 AI 的 Chrome 扩展：在任意网页选中一段文字，浮出工具条，一键 **解释 / 翻译 / 总结 / 问 AI**，答案流式显示。

不绑定单一模型 —— **DeepSeek / OpenAI / Ollama（本地）** 任选，API Key 自己掌握。工具条上的按钮和它们背后的提示词也全部可以自己改。

![交互范例](data/交互范例图.png)

---

## 功能

**划词工具条**
选中文字即浮出，点空白处或按 `Esc` 收起。**不改动页面本身** —— 不注入样式、不修改 DOM、不清除你的选区，所以复制、右键、拖拽全部照常。

**流式回答**
边生成边显示，不用等整段跑完。生成中可随时按 ■ 停止，已经出来的内容会保留。

**面板可调**
拖右下角折角改尺寸（双击恢复默认）；标题栏 `Aa` 展开字号（12–24）和行距（1.2–2.6）调节。调过一次就记住，下次打开还是这个样子。

**按钮与提示词可自定义**
设置页里可以增删按钮、改名、排序、临时隐藏，每个按钮配自己的提示词模板：

| 占位符 | 含义 |
| --- | --- |
| `{{text}}` | 你选中的文字 |
| `{{context}}` | 选中处所在的段落（取不到时，含此占位符的整段会自动省略） |

每个按钮还能选模式：**直接生成**（点了就发）或 **先问我**（提示词作为系统上下文，等你提问）。

**多模型**

| Provider | 说明 |
| --- | --- |
| DeepSeek | `deepseek-v4-flash` / `deepseek-v4-pro`，也可手填模型名 |
| OpenAI | `gpt-4.1` / `gpt-5` 等，可自定义 |
| Ollama | 本地运行，可改 baseUrl，无需 API Key |

所有 API 请求都走 background service worker，页面侧不存在 CORS 问题，网页也拿不到你的 Key。

---

## 安装

### 方式一：直接用（不需要 Node）

1. 下载或 clone 本仓库
2. 打开 `chrome://extensions` → 右上角开启 **开发者模式**
3. 点 **加载已解压的扩展程序** → 选择仓库里的 `dist/` 目录

### 方式二：从源码构建

```bash
npm install
npm run build      # 产物输出到 dist/
```

然后按上面第 2、3 步加载 `dist/`。

---

## 配置

点扩展图标 → **打开设置**（或右键图标 → 选项）：

1. 选 Provider
2. 填 API Key
   - DeepSeek：[platform.deepseek.com](https://platform.deepseek.com/)
   - OpenAI：[platform.openai.com/api-keys](https://platform.openai.com/api-keys)
   - Ollama：不需要，确认本地跑着 `ollama serve` 即可
3. 选模型、拖 Temperature
4. 在 **划词工具栏** 一节里按需增删按钮、改提示词
5. 保存 —— 已经打开的网页会实时生效，不用刷新

---

## 隐私

- **API Key 只存在浏览器本地的 `chrome.storage.sync` 里**，不写入仓库任何文件，也不会发往你所选服务商之外的任何地方。
- 仓库里没有任何密钥或个人数据；`.gitignore` 额外拦截了 `.env`、`*.key`、`*.pem`、编辑器本机配置等常见误提交项。
- 网页内容只在你主动点按钮时，才把 **选中的那段文字及其所在段落** 发给你配置的模型服务商，不做任何其他上报。

---

## 目录结构

```
.
├── dist/              构建产物（已提交，可直接加载到 Chrome）
├── src/               源码
│   ├── ai/            各家 Provider 与流式解析（SSE / NDJSON）
│   ├── background/    service worker：API 调用、Port 长连接推流
│   ├── content/       注入网页的划词 UI（Shadow DOM 隔离）
│   ├── options/       设置页
│   ├── popup/         工具栏弹窗
│   ├── shared/        存储、消息协议、Markdown 渲染
│   └── prompts.ts     内置提示词模板与占位符渲染
├── public/            manifest.json 与图标
├── scripts/           图标生成、产物冒烟检查
└── data/              需求文档与交互范例图
```

---

## 开发

```bash
npm run typecheck   # 类型检查
npm run build       # 全量构建
npm run smoke       # 检查产物：manifest 合法、content.js 是 IIFE 且无外部 import 等
npm run icons       # 重新生成 icons/*.png
```

> **构建顺序有讲究**：`vite build`（页面）会清空 `dist/`，所以必须先跑它，再跑 content 和 background 两个配置。`npm run build` 里已经排好了，单独手跑时别颠倒。

三个入口用三份 Vite 配置，因为约束不同：

- `vite.config.ts` —— popup / options 两个 HTML 页面
- `vite.content.config.ts` —— content script，必须打成**单文件 IIFE**（内容脚本不支持 ESM import）
- `vite.background.config.ts` —— service worker，ES module

技术栈：Manifest V3、React 18 + TypeScript + Vite 6（多入口，不用 crxjs）、TailwindCSS 4（仅 popup / options）、react-markdown + rehype-highlight。

---

## 已知取舍与限制

- **`dist/` 有意提交**，方便不装 Node 的人直接用。代价是每次改源码都要重新构建并一起提交。
- 内置提示词带版本号：升级时**只覆盖你没改过的**内置按钮，你改过的和自己加的永远不动。
- `chrome://`、Chrome 应用商店等内置页面不允许注入 content script，这些页面上用不了。
- 划词交互基于鼠标事件，触摸屏设备未适配。
