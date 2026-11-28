# 协同后台重构：决策交接文档

> 状态：需求已对齐（grill 四轮，Q1–Q37），**尚未实施**。
> 核心原则：尽可能简单——少脚本、少概念、易维护；旧实现（双进程、`.cache/collab-ui`、`collab:*` 命令、旧依赖版本）不必照搬。
> 唯一不可动的业务边界：**协同编辑实时落库** 与 **定时发布到公开站** 解耦；编辑保存永不直接改动线上公开站。

---

## 1. 数据源与同步（Q1–Q4、Q13–Q15、Q19）

| 决策 | 内容 |
| :--- | :--- |
| 唯一数据源 | MariaDB。正文（Yjs）、产品、下载项全部以数据库为准；发布只读数据库快照。 |
| 本次同步方式 | 以当前 `content/` 为准**全量覆盖**本地库：先备份 → 清空内容类表（保留用户/会话）→ 补传资源到七牛 → 全量导入正文、产品、下载项。库内不保留 `content/` 之外的内容，协同历史一并清空。 |
| `content/` 的角色 | 同步后退出运行链路，仅作两种用途：①「从文件重置」的种子；② 单向导出留档。**不做双向同步**（ADR-0002 不变）。 |
| 单向导出 | `npm run admin -- export-content`：DB → Markdown 覆盖本地 `content/`，用于 git 留档 / diff。改 `content/` 不会回流数据库，只能通过 reset 全量覆盖。 |
| 二进制资源 | 继续按 `docs/content-storage-spec.md` 存七牛 `ruiyanrobot` 桶 `ProductsCenter/` 前缀；DB 只存引用。同步时自动补传新增/变更文件，删除旧的预演报告、SHA 授权、qshell 试传流程。 |
| 产品/下载配置 | 公开站构建不再 import `content/site-definitions/*.mjs`、`content/publishing/*.mjs`，改为从发布快照读取。服务器上**不放** `content/`。 |
| 迁移到服务器 | 本地验收通过后 `mysqldump` 导出 → 服务器导入；线上现有测试数据直接清空。 |

**删除的增量导入机制**：预演指纹 / `plan.json`、`--authorize-sha256`、旧路径别名表、`collab:route`、`collab:assets`、`migrate --products --downloads` 独立步骤。确定性 ID 若无其他依赖一并去掉（实施时核对）。

## 2. 后端进程与脚本（Q5、Q16、Q17、Q33）

- **单进程单端口**：API + Hocuspocus（WebSocket `/sync`）+ 工作台静态资源 + `/batches/` 合并到一个 Node 进程，监听 `127.0.0.1:18300`。
- **启动即建表**：保留幂等 DDL，服务启动时自动执行；删除 `collab:migrate`。
- **工作台前端**：Vite 产物改到常规目录（如 `dist-collab/`），本地构建后随包上传。
- **上传**：浏览器拿服务端签发的凭证**直传七牛**，文件不经过 ECS；单文件 > 200 MB 只做**提醒**，不硬拦截。
- **发布精简**：保留「快照冻结 + 指纹无变化跳过 + Astro 堆上限 768 MiB」；删除 `/proc` RSS 看门狗、`--retry <runId>` 基线、`current/previous` 双软链。

**目标 npm 脚本（业务 5 个）**：

| 脚本 | 用途 |
| :--- | :--- |
| `npm run dev` | 本地开发（后端 + Vite 前端） |
| `npm run build` | 构建工作台前端 |
| `npm start` | 生产启动单进程（含自动建表） |
| `npm run publish` | 从数据库快照构建公开站并 rsync 到目标目录 |
| `npm run admin -- <cmd>` | 运维入口：`reset-from-content`、`export-content`、`revoke-user` |

静态门禁（`typecheck` / `lint` / `lint:boundaries` / `check:static`）保留。旧 `collab:*`、`storage:*`、`model:*` 脚本删除；`docs:*` 若仅被发布内部使用则并入 `publish`（实施时核对）。

## 3. 工作台 UI 重设计（Q11、Q22–Q30）

**范围**：功能不变，重做信息架构、布局、视觉与交互；只做桌面端，界面中文，只做浅色主题。风格参考 [impeccable](https://github.com/pbakaus/impeccable)。

| 项 | 决策 |
| :--- | :--- |
| 视觉 | 中性灰白底 + 单一品牌强调色（沿用资料站主题主色）；无渐变、无玻璃拟态、无大面积卡片阴影。 |
| 正文排版 | 与公开资料站对齐（字体、字号、宽度、标题/表格/代码样式一致）。 |
| 布局 | 三栏：左文档树 / 中正文 / 右大纲·历史·替换面板（右栏可收起）。 |
| 顶栏 | 常驻「本地草稿 / 已存数据库 / 已公开发布」三态 + 在线协作者头像 + 语言切换 + 分类型号导航。 |
| 导航 | 复用 `src/core/site/page-frame.mjs`：顶栏 `renderSiteNavigation`（分类下拉 → 型号）；左栏 `renderManualNavigation`（手册 → 章节 → 小节），与公开站结构一致；章节旁圆点标记「有未发布改动」。 |
| 中英文切换 | 顶栏切换，交互与资料站一致；有对应章节则跳到对应章节，否则落到该型号手册首页。 |
| 替换图片/附件 | 点中资源 → 小型浮动工具条「替换 / 下载 / 删除」→「替换」在**右栏**打开面板：旧/新预览并排、拖拽上传区、范围单选「仅这一处 / 本手册全部引用（N 处）」→ 确认。不弹模态框；旧文件保留在七牛便于回滚。 |
| 替换链接 | 点中链接 → 浮动框编辑文字 / URL / 取消链接。批量查找替换**不做**。 |
| 上一页 / 下一页 | 编辑区**不显示**（由章节顺序生成，本就不在正文中）。 |

## 4. 阿里云 ECS + 1Panel 部署（Q6–Q10、Q12、Q20、Q21、Q31–Q36）

环境：Ubuntu 24.04、宿主机 Node.js 24、1Panel、OpenResty（容器）、MariaDB 11.4（容器）、内存约 1.6 GiB。

### 4.1 文件放哪里 / 权限边界

| 路径 | 内容 | 运行时权限（服务用户 `rycollab`） |
| :--- | :--- | :--- |
| `/opt/ry-collab/app/` | 程序代码 + `node_modules` + 前端产物 | 只读（root 所有） |
| `/opt/ry-collab/.env` | 配置与密钥 | `600`，仅 `rycollab` 可读 |
| `/opt/ry-collab/work/` | 发布构建临时目录 + 最近 3 份产物（回滚用） | 可写 |
| `/opt/1panel/apps/openresty/openresty/www/sites/www.ruirobot.cn/index/products/docs/` | 公开资料站产物 | **仅此子目录**可写（`rycollab` 所有，文件 644 / 目录 755 供容器读取） |
| `index/` 下其他内容（官网等） | — | 不可写，发布任务绝不触碰 |

服务进程本身只连 MariaDB、七牛、飞书，**不写任何本地文件**；只有发布任务会写 `work/` 和 `products/docs/`。

### 4.2 启动与托管

- systemd 单个 unit `ry-collab.service`：`User=rycollab`，`WorkingDirectory=/opt/ry-collab/app`，`ExecStart=/usr/bin/node --env-file=/opt/ry-collab/.env <入口>`，`Restart=always`。
- 不使用 1Panel「运行环境 → Node.js」（容器化会增加挂载、数据库连接和目录写入的复杂度）。
- 加 2 GB swap 文件兜底凌晨构建。

### 4.3 OpenResty 反代（1Panel 网站 `editor.ruirobot.cn`）

- HTTPS：1Panel 申请 Let's Encrypt 证书，自动续期，HTTP 强制跳转 HTTPS。
- 单一上游：`proxy_pass http://127.0.0.1:18300;`（`/` 与 `/sync` 同一上游）。
- WebSocket：`proxy_http_version 1.1`、`Upgrade` / `Connection "upgrade"` 头，`/sync` 读超时调长（如 3600s）。
- 上传：文件直传七牛，`client_max_body_size 10m` 即可。
- 转发 `Host`、`X-Forwarded-Proto` 等头，保证 Secure cookie 与飞书回调正确。
- 飞书开放平台回调地址改为 `https://editor.ruirobot.cn/api/auth/feishu/callback`；仅瑞研飞书企业成员可登录，踢人用 `npm run admin -- revoke-user`。

### 4.4 定时任务（1Panel 计划任务）

| 时间 | 任务 | 说明 |
| :--- | :--- | :--- |
| 每天 02:30 | 备份数据库 | 1Panel 内置「备份数据库」，保留 7 天 |
| 每天 03:00 | Shell 脚本：以 `rycollab` 身份运行 `npm run publish` | 冻结快照 → 无改动则跳过 → 在 `work/` 构建并校验 → `rsync --delete` 到 `index/products/docs/` → 保留最近 3 份产物 |

- 工作台**不提供**发布按钮；急发时在 1Panel 手动点「执行」。
- 回滚：把 `work/` 中上一份产物 rsync 回 `products/docs/`。
- 构建 base path 固定 `/products/docs`。

### 4.5 上线清单（由 `docs/deploy.md` 落地为可照做步骤）

1. 本地：`npm run build`，打包代码 + 前端产物（不含 `content/`、`.env`）。
2. 服务器：建 `rycollab` 用户、目录与权限；加 swap；上传解压到 `/opt/ry-collab/app/`，`npm ci --omit=dev`。
3. 1Panel MariaDB：建库与专用账号；导入本地 `mysqldump`。
4. 写 `/opt/ry-collab/.env`（数据库、端口、Origin、飞书、七牛、发布目录、构建堆上限）。
5. 安装并启动 `ry-collab.service`（启动时自动建表）。
6. 1Panel：配置 `editor.ruirobot.cn` 反代 + HTTPS；更新飞书回调地址。
7. 1Panel：添加 02:30 备份、03:00 发布两个计划任务；手动执行一次发布。
8. 验收：飞书登录 → 编辑 → 保存 → 刷新不丢 → 两浏览器协同可见 → 手动发布后 `www.ruirobot.cn/products/docs` 更新、官网其他路径不受影响。

## 5. 本地开发环境（Q31）

- 本地安装 **MariaDB 11.4**（与线上一致；不使用现有 MySQL）。
- 提供 `.env` 模板与一键建库 SQL。

## 6. 实施顺序（Q37、Q18）

1. **数据与后端**：本地 MariaDB、单进程合并、脚本精简、`admin reset-from-content` 同步 `content/` 入库，跑通「编辑 → 保存 → 刷新」。→ 用户验收
2. **UI 重设计**。→ 用户验收
3. **发布与部署文档**：`publish`（rsync 到 `products/docs`）、`docs/deploy.md`，本地模拟目录走通。→ 用户验收
4. **上线**：前置条件是用户先将当前 871 条未提交改动（ADR-0004 目录重构等）提交为基线（用户另行委派）；然后按 `docs/deploy.md` 上线，`.scratch/` 旧交接文档作废。

## 7. 需同步更新的既有文档

- `src/collab/AGENTS.md`：双进程入口、`collab:*` 命令描述改为单进程与新脚本。
- `.env.example`：删除 `COLLAB_SYNC_PORT`、`COLLAB_PUBLISH_ROOT` 等旧变量，加入发布目标目录与工作目录。
- `docs/adr/`：新增一条 ADR 记录「单进程 + rsync 发布 + DB 单一数据源（含产品/下载）」；ADR-0003 中软链切换部分标记为被取代。
