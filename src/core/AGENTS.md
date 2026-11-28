# 共用内核（src/core/）

## 模块定位与依赖边界

`src/core/` 为公开资料站和协同后台提供模型、文件系统、Markdown 与页面渲染内核。它可读取 `content/` 的领域数据，不依赖 `src/collab/`、`src/site/` 的应用状态或 `scripts/runtime/`；站点和后台适配器负责接入共享能力。整体模块边界与架构决策见 [`../../AGENTS.md`](../../AGENTS.md) 与 [`../../docs/adr/`](../../docs/adr/)。

## 关键目录与核心入口

| 路径 | 职责 | 关键导出 |
| :--- | :--- | :--- |
| `filesystem/paths.mjs` | 仓库根、内容根、构建与预览路径 | `projectRoot`、`sitePaths()`、`docsPort`、`docsOrigin` |
| `model/` | `schema.mjs` 定义结构，`validate.mjs` 校验，`model-io.mjs` 负责原子读写 | `validateModel()`、`loadModel()`、`writeFileAtomic()` |
| `content/` | 相对链接、资源发布、正文布局和预览数据协议 | `rewriteLinks()`、`assetPublication()`、`noteTitle()`、`validatePreviewData()` |
| `editor/` | 编辑文档与 Markdown 转换 | `toEditorDocument()`、`fromEditorDocument()` |
| `markdown/` | 正文 Markdown 插件及唯一配置顺序 | `manualMarkdown()` |
| `site/` | 页面框架、导航、本地化与下载展示 | `renderSitePage()`、`feishuDirectoryEntry()` |
| `styles.css`、`styles.mjs` | 浏览器构建和后台服务共享的样式入口 | `SHARED_STYLE_ENTRY`、`readStyleFiles()` |
| `theme/` | 主题变量、布局模型和自托管字体 | `layoutFields`、`normalizeThemeConfig()`、`themeSettingsCss()` |

## 模块专属硬约束

1. 仓库路径统一从 `filesystem/paths.mjs` 取得；模型进入读写、请求处理或迁移边界时由 `model/validate.mjs` 校验，内部模块消费已校验结构。
2. 修改共享导出前同时核对站点与后台调用方。共享渲染按固定 `page.kind` 分发，不做动态插件注册、不隐式读取构建产物；下载视图只接收显式传入的数据。
3. 正文布局标记集中在 `content/manual-layout.mjs`，Markdown 插件次序只在 `markdown/manual-config.mjs` 配置。扩展语法时同步适配编辑器和公开 HTML，并保持旧正文兼容。
4. Office 解析和预览数据校验集中于 `content/`。解析仅处理受大小、行列和单元格上限约束的数据；解析行为或数据结构变化时递增 `PREVIEW_DATA_VERSION`，并同步检查浏览器与构建 Worker 的读写协议。
5. 飞书目录可用于目录引导，不作为资源文件直链；七牛对象核验状态与飞书目录可达、成员可见、内容一致状态分别建模。

## 修改与最小验证

按 [`docs/agents/testing.md`](../../docs/agents/testing.md) 选择最小检查：模型校验逻辑跑 `node --test tests/site-definitions.test.mjs`；共享导出、Markdown、预览协议或样式变化运行 `npm run check:static` 与 `npm run build:collab`，并抽查中英文对应页面及编辑器预览。
