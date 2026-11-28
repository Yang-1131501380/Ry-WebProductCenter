# 领域术语表（GLOSSARY）

本仓库为单上下文领域模型，代码命名、文档、Issue 与提交信息统一使用以下标准术语，避免使用标注为 **Avoid** 的同义词。

## 产品与内容模型

**正式内容模型（Site Definitions Model）**：
存放于 `content/site-definitions/` 的结构化站点定义（`site.json`、`pages.json`、`catalog.json`、`assets.json`、`manuals/`、`chapters/`），由 `src/core/model/` 统一校验与原子读写。
_Avoid_：配置草稿、原始 JSON、CMS 数据库

**稳定标识（Stable ID）**：
满足 `^[a-z0-9]+(?:-[a-z0-9]+)*$` 的确定性语义标识，不随数组下标、标题或 DOM 位置变化。
_Avoid_：临时 ID、行号、路径索引

**手册（Manual）**：
归属某一产品、软件或专题的章节集合（`product` / `software` / `topic`）。
_Avoid_：文档库、项目、知识库

**章节（Chapter）**：
手册下的单一正文编辑与阅读单元；改名或移动目录位置不改变其标识。
_Avoid_：文章、帖子、子页面

## 协同编辑与持久化

**生产协同后台（Collab Workbench / Collab Server）**：
位于 `src/collab/` 的唯一现行编辑后台，由单进程入口 `src/collab/server/main.ts`（`127.0.0.1:18300`）统一托管 React 工作台（`dist-collab/`）、业务 API、`/batches/` 与 Hocuspocus/Yjs 同步（`/sync`）。
_Avoid_：文件后台、旧 CMS、双进程拆分的 `collab:api` / `collab:sync`

**本地草稿（Local Draft）**：
**已废弃（见 [ADR-0007](./docs/adr/0007-online-only-collab-no-local-cache.md)）**。已彻底移除浏览器端 IndexedDB 正文缓存与离线编辑；断网即只读，禁止重新引入。
_Avoid_：服务端草稿、已保存版本

**服务与账号命名约定（Deployment Naming）**：
Linux 运行用户、MariaDB 用户名与数据库名统一使用下划线 `ry_collab`；安装目录（`/opt/ry-collab/`）、systemd 服务（`ry-collab.service`）与发布产物包（`ry-collab-app.tar.gz`）统一使用连字符 `ry-collab`。
_Avoid_：`rycollab`（无下划线/连字符）

**已存数据库（Persisted Body）**：
已通过数据库事务写入 MariaDB（`collab_chapters`）的 Yjs 正文与目录状态；广播前必须先提交事务。
_Avoid_：已发布内容、线上正文

**代际（Generation）**：
章节的递增版本号。整章回滚时递增代际，用于拒绝离线旧连接将过期 Yjs 更新写回已恢复正文。
_Avoid_：修订号、锁版本、时间戳版本

**资源批次（Resource Batch）**：
资源替换、删章等批量操作的可续办任务单元，按确认清单逐章提交，失败后凭批次编号续办并跳过已完成章节。
_Avoid_：大事务、全量替换任务

## 快照与公开站发布

**冻结快照（Frozen Snapshot）**：
发布器在一致性数据库事务内冻结的目录、正文与资源输入集合，避免构建期间受实时编辑干扰。
_Avoid_：实时导出、热构建输入

**发布运行（Publication Run）**：
单次快照发布的执行尝试，绑定唯一运行编号与当前公开基线；失败重试须先获发布锁并核对公开基线，防止迟到任务覆盖新版本。
_Avoid_：重试任务、构建缓存

**快照版本产物（Versioned Public Output）**：
协同发布输出到独立目录 `versions/<id>/public-output/` 的静态站点产物，校验通过后原子切换公开指针。
_Avoid_：顶层 `dist/`（顶层 `dist/` 仅属于文件版静态站）

**公开静态资料站（Public Docs Site）**：
由 `src/site/` 基于 Astro + Starlight 构建的对外只读站点（挂载于 `/products/docs/`），构建完成后经 `verifySiteOutput()` 离线只读校验。
_Avoid_：后台预览站、动态站

## 资源存储与预览

**资源交付登记（Resource Delivery Manifest）**：
`content/catalog/resource-delivery.json`，以规范化物理源路径为唯一键，记录七牛云对象核验状态与飞书目录引导信息。
_Avoid_：上传日志、临时清单

**飞书目录引导（Feishu Directory Entry）**：
用于选型与视频页引导的飞书链接，不作为附件文件直链；其可达性、成员可见性与内容一致性与七牛对象核验状态分开建模。
_Avoid_：飞书直链、云盘附件

**预览数据协议（Preview Data Protocol）**：
由 `src/core/content/` 定义的轻量文本、表格与压缩包目录索引结构，受大小/行列上限与 `PREVIEW_DATA_VERSION` 版本号约束。
_Avoid_：原件透传、全量解压数据
