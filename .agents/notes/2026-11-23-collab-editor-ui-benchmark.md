# 协同编辑后台改版：外部对标与落地方案

日期：2026-11-23（America/New_York） · 类型：方案调研，供改版讨论

## 判断

推荐组合：**飞书/Lark 定写作交互，GitBook 定编辑与预览的切换，GitHub 定发布历史，Tiptap 提供编辑原语**。正文采用连续画布、可调阅读宽度、当前章大纲与按上下文出现的工具；发布进度和历史移出写作主区，单独呈现。GitBook 比 Notion 更贴这次工作流问题：其官方资料直接展示了文档站的编辑、差异、站点预览和上线链路。连续画布的精确定义补用 Google Docs 的 Pageless 文档。依据见下表。

证据口径：依据官方帮助、产品指南、开发文档及其产品图，未登录产品实测；下文「观察」只陈述来源支持的行为。仓库现状与实施顺序见后半部分。

## 观察：产品交互与工作流

| 对标问题 | 一手观察 | 来源与定位 |
| --- | --- | --- |
| 「无界」具体指什么？ | Google Docs 的 **Pageless** 连续滚动、不设分页，可独立选择阅读文字宽度；宽表可横向滚动。飞书在桌面与网页版提供**默认、较宽、全宽**；增大正文宽度会挤压目录和评论空间；设置只影响本人查看或编辑当前文档，不影响他人或打印、下载。两份资料分别证明无分页和显示宽度偏好。 | [Google Docs：Pages or pageless](https://support.google.com/docs/answer/11528737?hl=en)，Pageless / Change text width；[飞书：设置文档页面宽度](https://www.feishu.cn/hc/zh-CN/articles/909135942944)，功能简介。 |
| 长文怎么定位？ | 飞书依据正文标题生成左侧目录，点击可跳到对应标题。另有可插入正文的「目录导航」小组件，支持按标题级别筛选、隐藏条目；隐藏目录条目不会删除正文标题。两者是不同界面。 | [飞书：云文档使用指南](https://www.feishu.cn/content/article/7572026952902230020)，3.4.2 c；[飞书：使用目录导航小组件](https://www.feishu.cn/hc/zh-CN/articles/508843291189)，使用小组件。 |
| 何时显示文字操作？ | Lark 选中内容显示浮动工具条，取消选中后收起；飞书帮助列出加粗、斜体、链接等行内操作，也把标题、列表等块转换放进类型子菜单。 | [Lark：Use toolbars in Docs](https://www.larksuite.com/hc/en-US/articles/603408453077-use-toolbars-in-docs)，Floating toolbar；[飞书：在文档中设置文本样式](https://www.feishu.cn/hc/zh-CN/articles/299406656534)，操作流程。 |
| 新建块与操作已有块如何区分？ | Lark 以 `/` 或空行旁的 `+` 插入内容；悬停已有块可唤出块柄，拖块柄可移动块，块菜单可复制、删除或在下方插入；菜单动作随块类型变化。官方快捷键还提供上下移动块的键盘路径。 | [Lark：Use toolbars in Docs](https://www.larksuite.com/hc/en-US/articles/603408453077-use-toolbars-in-docs)，Slash commands / + toolbar / ⋮⋮ toolbar；[Lark：Use keyboard shortcuts in Docs](https://www.larksuite.com/hc/en-US/articles/754973300077-use-keyboard-shortcuts-in-docs)，Move block up or down。 |
| 编辑、审阅、预览怎么切换？ | GitBook 的变更请求基于主内容副本；同一界面可以在 **Editor / Changes / Preview** 间切换。Changes 支持并排或行内差异，Preview 可看桌面与移动站点效果；Overview 提供请求审阅和合并动作。内容已属于上线站点时，合并会立即更新公开站。 | [GitBook：Change requests](https://gitbook.com/docs/collaborate/change-requests.md)，Review changes / Request a review / Merge；[GitBook：Quickstart](https://gitbook.com/docs/getting-started/quickstart)，Preview / Merge your changes。 |
| 怎么一眼看出线上是什么？ | GitHub **Deployments** 默认同时展示各环境的当前活动部署与最近部署时间线；可按环境筛选，单条记录可查看状态、触发提交、关联工作流日志、部署 URL（若有），以及适用时的来源分支和 PR。 | [GitHub：Viewing deployment history](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/view-deployment-history)，Viewing your repository’s deployment history。 |

## 观察：Tiptap 可借用的原语

以下是官方 **3.x** 文档的能力，不是本仓库依赖或接入状态的判断。

| 原语 | 官方能力 | 本项目可用来做什么（建议） |
| --- | --- | --- |
| `BubbleMenu` | 在文本选区附近定位菜单，可用 `shouldShow` 控制显示；菜单内容、样式由应用提供。[官方文档](https://tiptap.dev/docs/editor/extensions/functionality/bubble-menu) | 只放高频文字操作；段落类型可以折进次级菜单。对只读、空选区、表格和代码逐类定义可用动作。 |
| `DragHandle` | 支持节点拖动、自定义块柄、悬停节点回调 `onNodeChange`，以及锁住手柄位置和可见性。[官方文档](https://tiptap.dev/docs/editor/extensions/functionality/drag-handle) | 用同一块锚点定位拖柄与块菜单；打开菜单时保持目标，复制、删除、移动等操作由实际可编辑的节点类型决定。 |
| `Suggestion` | 可配置触发字符和候选数据，自定义弹层渲染及键盘生命周期。[官方文档](https://tiptap.dev/docs/editor/api/utilities/suggestion) | 用于 `/` 插入；`+` 共用同一命令清单。验证中文输入法组合、方向键、Enter 和 Esc，避免普通输入被弹层抢走。 |
| `TableOfContents` | 输出标题锚点、层级、文本、唯一 ID 及活动和滚动状态；目录界面由应用渲染。[官方文档](https://tiptap.dev/docs/editor/extensions/functionality/table-of-contents) | 用作当前章大纲的数据来源候选；编辑器跳转锚点与对外发布锚点分别评估，避免界面 ID 无意改变公开链接。 |

## 项目建议：从案例借什么

1. **正文优先。** 使用连续滚动、无纸张边框的画布，默认限制正文行宽；表格、图片、代码可用更宽视图。页宽属于个人显示偏好，不进入正文或发布配置。手册章节树负责跨章定位，当前章大纲由正文标题派生；大纲提供点按跳转和滚动高亮，窄屏时可收起。依据：飞书页宽与侧目录、Google Docs Pageless、Tiptap `TableOfContents`。
2. **按作用对象分配入口。** 选区条管选中的字，块柄管已有块，`/` 与 `+` 管新增块。显眼位置保留高频动作；块移动也提供键盘或菜单路径。建议用短段落、跨段选区、宽表和代码块验证操作目标、弹层位置和撤销行为。依据：飞书文本样式、Lark 工具条与快捷键、Tiptap 菜单和手柄原语。
3. **给预览标明它对应的内容。** 借用 GitBook 的编辑／差异／预览视图分工；只有存在明确对比对象时才显示差异。操作和状态文案明确区分「编辑已保存」「快照已冻结」「公开版本已切换」，预览同时指明对应草稿或冻结快照。GitBook 的合并即上线属于它自己的交付语义；本仓库边界以[历史记录](implemented/architecture/2026-11-22-snapshot-publication.md)所解释的冻结快照设计和[现行架构](../../docs/architecture.md)为准。
4. **发布页把当前生效版本放在历史列表之前。** 当前项显示快照标识、实际生效时间和站点入口；历史项显示对应快照、执行状态、时间和可用日志。验证「更新的一次发布失败」时仍能识别当前站点由哪次成功发布提供。依据：GitHub 将活动部署与最近尝试分区；字段是本项目的界面建议。

## 仓库现状与设计取舍

| 主题 | 当前代码 | 改版决定 |
| --- | --- | --- |
| 工作台和导航 | [`main.tsx`](../../src/collab/ui/main.tsx) 已有顶栏与目录折叠；[`workbench.css`](../../src/collab/ui/workbench.css) 已有 `748px` 正文；[`Tree.tsx`](../../src/collab/ui/Tree.tsx) 以语言、产品线筛选；[`Presence.tsx`](../../src/collab/ui/Presence.tsx) 已消费同章 awareness，目前在正文标题下显示名单。 | 保留 `748px` 最大列宽。做 `48px` 单行顶栏、白底 `#FFFFFF`、导航 `#F9FAFB`、轻分隔 `#EFEFEF`、统一悬浮描边与阴影；左栏桌面宽 `240px`、树行 `28px`／圆角 `6px`。顶栏为面包屑、文字同步状态、最多 3 个同章头像与 `+N`、预览和发布中心。确认保存、历史和账号动作保留可发现入口。 |
| 章节定位 | [`Outline.tsx`](../../src/collab/ui/Outline.tsx) 已派生 H1–H6 和跳转；[`reading-navigation.css`](../../src/collab/ui/reading-navigation.css) 在 `1280px` 固定显示；[`store.ts`](../../src/collab/server/store.ts) 当前目录响应不含译文关联键。 | TOC 以 `1280px` 为显示下限，同时检测右侧可用宽度，避免 `240px` 左栏展开后压住正文或宽表。桌面增加 `2px` 活动指示，选择变化跟随当前编辑标题，滚动时跟随视口；窄屏改按钮。语言控件先做筛选；自动跳译文需明确章节配对键，同名、同位置不作为配对依据。 |
| 工作台排版 | [`manual-typography.css`](../../src/core/content/manual-typography.css) 已为 `.tiptap` 和文件版手册正文提供共享样式；该范围当前显式使用正文行高 `1.8`。协同发布另走 [`snapshot/pages/[...chapter].astro`](../../src/site/snapshot/pages/%5B...chapter%5D.astro)，该页面外壳目前是 `1.6`。 | 首版继续用共享正文样式，`1.75` 只在资料站与编辑器决定同步调整正文节奏时一起改。把「编辑排版接近公开手册」与「草稿预览和协同发布页面同构」分别验收。 |
| 工具与资源 | [`Chapter.tsx`](../../src/collab/ui/Chapter.tsx) 已接 Tiptap、粗体、小标题、目录和资源工具；[`TableControls.tsx`](../../src/collab/ui/TableControls.tsx) 已有表格命令；[`ResourceTools.tsx`](../../src/collab/resources/ResourceTools.tsx) 已有当前引用、批量引用清单和冲突确认。 | 顶部工具岛保留 5–6 个稳定入口：段落类型、加粗、列表、表格、媒体/附件、更多插入；高亮/行内代码归选区条，提示框和代码块归插入菜单。表内浮条复用现有动作。资源模态保留默认「仅替换当前位置」，左侧旧资源与计数、右侧新文件类型/大小/校验状态，批量清单折叠并明确确认范围。新增格式进菜单前，先验证存储、导出和发布往返。 |
| 发布中心 | [`Publication.tsx`](../../src/collab/ui/Publication.tsx) 已有对话框、夜间失败提醒和五阶段状态；[`publication-status.ts`](../../src/collab/server/publication-status.ts) 返回 `pending`、变更计数、最近夜间运行和最近 12 次运行。 | 首版用这条数据流做右侧抽屉：近 10 次历史、五阶段与失败摘要。摘要是 `error_text`，不包装成完整堆栈。待发圆点消费 `pending`；它与正文是否保存独立。下一次执行时间由真实计划和时区提供；当前生效版本需从可信发布记录或 `current` 状态读取；二者可随接口增量上架。章回滚旧代提示继续留在受影响章节，真正的全局冻结才使用全局异常条。 |
| 草稿预览 | 当前 [`api.ts`](../../src/collab/server/api.ts) 无草稿预览路由，`src/shared` 不存在。实际发布经过 [`prepare.ts`](../../src/collab/publish/prepare.ts) 解析资源与导出，再由 [`snapshot-input.mjs`](../../src/site/build/snapshot-input.mjs) 调用 `src/core/markdown` 渲染，最终套用协同快照页。 | 新标签打开带鉴权的**已保存草稿预览**，随新的持久化版本更新当前页面，清楚标记「草稿预览 · 尚未发布」及数据状态。抽出单章渲染与发布页面共享的视图契约，在内存完成，不调用 Astro 全站构建。样式一致性以协同公开页为基准；如果产品目标是文件版资料站的导航、页头和整体视觉，要把协同发布页一并迁到那套公共页面壳，不能只把预览仿成文件站。未提交的浏览器本地草稿预览属于另一个数据源，不混用。 |

## 推荐交付顺序

1. **工作台骨架与反馈。** 改 `src/collab/ui`：落实三层 surface、顶栏、章节树、桌面 TOC 与窄屏入口、现有发布状态抽屉。首版树只做语言筛选，待发布圆点接已有 API。验收 `1024 / 1280 / 1440px`，覆盖长面包屑、宽表、协作者溢出，以及「正文已保存但尚未发布」「夜间失败但旧版仍生效」的文案区分。
2. **编辑器微交互与资源模态。** 启用轻量常驻岛、表格上下文工具、共享的 `+`／Slash 插入清单；先支持顶层块拖动和键盘移动。嵌套拖拽在两个协作者并行编辑、撤销及序列化验证通过后扩展。用中文输入法、表格合并、资源单点替换、旧代只读与离线草稿做人工验收。
3. **独立草稿预览与发布数据补齐。** 抽取单章渲染，接已保存草稿与资源映射；对代表性章节比较预览与发布的标题、代码、合并表格、媒体及链接。发布中心补真实计划、当前线上版本；译文自动定位引入明确配对键后单独验收。独立预览更新只重绘当前章，不启动站点构建。

前两阶段运行 `npm run collab:build` 并做工作台交互验收；第三阶段涉及服务端渲染或发布页共享时，按[开发验证矩阵](../../docs/development.md)追加对应的服务端导入与发布产物验证。
