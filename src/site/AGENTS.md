# 公开静态资料站（src/site/）

## 模块定位与依赖边界

`src/site/` 使用 Astro 与 Starlight 生成公开静态站，公开地址为 `https://www.ruirobot.cn/products/docs/`，输出目录为 `dist/`。它消费 `content/` 并依赖 `src/core/`，不读取后台会话或运行态；站点构建适配器由 `scripts/runtime/site/` 调度。全局边界与发布决策见 [`../../AGENTS.md`](../../AGENTS.md) 与 [`../../docs/adr/`](../../docs/adr/)。

## 关键目录与核心入口

| 路径 | 职责 | 关键入口或导出 |
| :--- | :--- | :--- |
| `build/prepare-docs.mjs` | 准备模型驱动的页面、资源与缓存 | `prepareDocs()` |
| `build/downloads-data.mjs` | 整理下载数据，显式传给共享展示层 | `productDownloadFiles()` |
| `build/page-data.mjs` | 读取生成页面、站点数据与已用资源 | `readPage()`、`generatedPages()` |
| `build/site-output.mjs` | 暂存构建、校验、发布和预览服务 | `updateSiteOutput()`、`serveSiteOutput()` |
| `build/verify-site-output.mjs` | 离线只读校验暂存或正式产物 | `verifySiteOutput({ root, outDir })` |
| `build/public-url.mjs`、`src/middleware.js` | 统一公开站挂载前缀并适配 HTML URL | `docsBase`、`docsPath()`、`onRequest` |
| `theme/` | 站点主题、页面样式和浏览器端增强 | `theme/styles.mjs`、`theme/style.css` |
| `dist/`、`.cache/docs-site/generated/` | 构建输出与生成数据 | 工具托管派生产物 |

## 模块专属硬约束

1. 正式公开资料站由 `npm run publish` 从 MariaDB 冻结快照构建，经 `verifySiteOutput()` 离线只读校验后同步至目标目录；文件版构建入口 `scripts/runtime/site/build-docs.mjs` 仅用于本地历史兼容验证。
2. 页面数据经 `build/page-data.mjs` 与构建生成数据读取，不接触后台会话。`dist/` 与 `.cache/docs-site/generated/` 不手工编辑。
3. 章节沿用稳定语义 slug 与主锚点；附件由原文件名预览路由承接。飞书目录链接只作选型引导，不作为文件直链；压缩包预览只生成目录索引，不解包。
4. 文本、表格和压缩包预览使用受限解析与正式原件生成的轻量数据，遵守解析超时、共享预览协议的大小限制、摘要校验和版本号。视频只登记已与正文用途核对的具体飞书视频页链接。
5. Markdown 与页面框架复用 `src/core/`。协同发布复用快照构建入口；文件站输出与快照版本分开校验。浏览器主题脚本只使用标准 Web API，主题字体和素材保持本地交付。

## 修改与最小验证

按 [`docs/agents/testing.md`](../../docs/agents/testing.md) 选择检查：页面、路由、Markdown、预览协议或样式变化执行 `npm run check:static` 及对应快照/页面单测（如 `node --test tests/collab/published-site.test.mjs`）；共享构建入口变化时追加 `npm run build:collab`。
