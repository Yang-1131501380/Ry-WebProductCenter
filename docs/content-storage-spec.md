# ProductCenter 本地内容、七牛云存储与 `dist/` 构建产物统一规范

本文档是 `ProductCenter` 的**唯一统一规范**，涵盖：
1. 本地 `ProductCenter/content` 目录结构与命名规则
2. 七牛云 `ProductsCenter/` 对象映射与校验规则
3. `ProductCenter/dist` 静态站点构建产物目录与路由规范

---

## 1. 核心原则与存储边界

1. **渠道唯一化（飞书彻底退役）**
   - 彻底取消飞书作为产品中心附件与视频的托管渠道（旧 `feishu-videos.json` 已移除）。
   - 所有非 Markdown 的二进制资源统一托管至七牛云 Bucket `ruiyanrobot`（分发域名 `img.ruiyanrobot.com`）下的 `ProductsCenter/` 前缀。
2. **本地与七牛云路径完全一致（镜像映射）**
   - 本地 `ProductCenter/content/{locale}/products/...` 去掉 `content/` 前缀并加上 `ProductsCenter/`，即与七牛云对象键 **100% 一一对应**（对象键不带开头 `/`）。
3. **本地 vs 七牛云分工**
   - **本地 Git 仓库**：
     - 保留网页在线阅读的 Markdown 文档（`.md`）。
     - 保留非产品内容的站点配置目录：`ProductCenter/content/publishing/` 与 `ProductCenter/content/site-definitions/`（纯本地，不进入七牛云产品对象树）。
     - `.gitignore` 仅放行产品树中的 `documents/*/*.md`，屏蔽大体积二进制附件与图片。
   - **七牛云 `ProductsCenter/`**：
     - 托管所有二进制资源：图片（`images/`）、视频（`videos/`）、机械模型（`mechanical/`）、SDK（`sdk/`）、软件与驱动（`software/`）、配置与固件（`config/`）、动作文件（`actions/`）以及独立可下载文档（`documents/` 下的 `.pdf` / `.docx` / `.xlsx` 等）。
     - **独立下载文档保留站点在线预览功能**：PDF 使用七牛 CDN 原件预览，DOCX 由浏览器读取七牛原件渲染，XLSX 与文本使用构建期生成的轻量预览 JSON，压缩包使用归档索引 JSON；下载按钮统一指向七牛原件并附带 `?attname=<文件名>`。

---

## 2. 顶层路径与多语言复用规则

### 2.1 统一路径格式

- **本地路径**：`ProductCenter/content/{locale}/products/{category}/{product-or-common}/{asset-type}/...`
- **七牛云对象键**：`ProductsCenter/{locale}/products/{category}/{product-or-common}/{asset-type}/...`
- **产品品类（`category`）**：`ecosystem`、`grippers`、`hands`、`servos`
- **品类公共资源（`common`）**与单产品目录完全同构：
  - `{locale}/products/{category}/common/{asset-type}/...`

### 2.2 多语言复用规则

- 顶层保留 `zh-CN/` 与 `en/`，不额外引入 `shared/` 层。
- **语言无关的二进制资源**（机械 STEP/URDF、固件 `.bin`、ESI `.xml`、动作 `.txt`、通用驱动与工具软件、无语言差异的 SDK 等）只维护在主语言 `zh-CN` 下，英文站（`en`）直接引用 `ProductsCenter/zh-CN/...`。
- **存在独立英文版的内容**（英文手册 `.md`、英文界面截图、英文 PDF/DOCX/XLSX、内容不同的英文 SDK 包等）放入 `en` 对应路径下。
- **去重校验**：校验脚本拒绝同品类、同归属、同资源类型下与中文原件 **SHA-256 完全相同** 的英文副本。

---

## 3. 八大标准分类目录白名单

每个产品目录以及每个品类的 `common` 目录下，**严格只允许出现以下 8 个一级分类目录**（按需创建，没有对应内容则不建目录）：

| 一级目录 | 归属存储 | 承载内容 | 允许的二级语义子目录（最多 1 层，默认平铺） |
| --- | --- | --- | --- |
| `actions` | 七牛云 | 动作序列文件（`.txt` 等） | **强制平铺**（不允许子目录） |
| `config` | 七牛云 | 配置文件、ESI `.xml`、固件 `.bin`、`.realman` 等 | 默认平铺 |
| `documents` | 混合（见下） | 1. 网页在线 Markdown 文档（本地）<br>2. 独立可下载文档 `.pdf`/`.docx`/`.xlsx`（七牛云，保留预览） | 网页文档：`documents/<doc-slug>/`（直接平铺 `.md`）<br>独立下载文档：直接平铺在 `documents/` 根目录 |
| `images` | 七牛云 | 所有图片，格式统一 `.webp` | 与文档一一对应：`images/<doc-slug>/`；通用/产品主图直接放 `images/` 根目录 |
| `mechanical` | 七牛云 | 机械 CAD（`.step`/`.stp`）、URDF / 仿真模型（`.zip`） | 默认平铺，允许 `urdf/`、`simulation/`（及按需 `cad/`） |
| `sdk` | 七牛云 | SDK 压缩包、动态/静态库、头文件、示例代码、工具脚本 | 默认平铺，固定白名单：`common/`、`windows/`、`linux/`、`arm/`、`examples/`、`tools/` |
| `software` | 七牛云 | 上位机安装包（`.zip`/`.deb`）、驱动、修复/辅助工具 | 默认平铺，允许 `drivers/`、`repair/` |
| `videos` | 七牛云 | 产品演示/使用教程视频（`.mp4` 等） | **强制平铺**（不允许子目录） |

### 3.1 明确废除的旧结构
- ❌ `attachments/`
- ❌ 任何嵌套 `assets/`
- ❌ 产品根目录一级下的独立 `manual/`、`host-software/`
- ❌ 文档目录下的 `source/` 原始底稿与 `chapters/` 嵌套层
- ❌ 所有无意义的 12 位随机 hash 子目录

---

## 4. 命名与格式规范

1. **目录名**：强制纯 ASCII 小写 `kebab-case`（如 `ry-h2-a1`、`host-software`、`modbus-rtu`）。
2. **内部资源文件**（图片、视频、固件、配置文件、动作文件等）：
   - 强制纯 ASCII 小写 `kebab-case`，禁止中文、空格与无意义 hash 后缀。
   - **图片统一仅保留 `.webp`**，并通过校验验证真实 WebP 格式。
3. **面向用户下载的附件**（STEP / URDF / PDF / DOCX / XLSX / SDK zip / 软件安装包）：
   - 允许保留面向用户的可读文件名（可含清晰中文名），**严禁空格与无意义 hash**。
4. **子目录深度限制**：8 大分类目录下默认平铺，最多允许 **1 层** 规范白名单内的语义子目录。

---

## 5. 七牛云校验与发布约束

- **本地校验**：`npm run storage:check` 核验所有在线文档目录与本地二进制原件（目录白名单、命名、大小、SHA-256、WebP 格式、双语 SHA-256 去重）与 `content/publishing/resource-delivery.json` 清单一致。
- **构建验云**：正式文件版构建对清单中的全部七牛对象执行匿名 HEAD 校验并比对本地 qetag，确保远端对象齐备且一致。

---

## 6. `dist/` 构建产物目录与路由规范

静态站点构建产物 `ProductCenter/dist`（对外挂载前缀 `base: '/products/docs'`）必须结构清晰、职责分明，彻底消除根目录杂乱与 `products/` 平铺混乱。

### 6.1 顶层目录结构

- **中文默认位于根路径（`/`）**，**英文位于 `en/`**（保持域名根访问直接进入中文站，且与官网 `https://www.ruirobot.cn/products/docs/` 入口兼容）。
- **所有系统/运行时静态资产统一收口至 `dist/assets/`**，根目录不再散落 `_astro/`、`pagefind/`、`file-previews/`、`archive-indexes/`、`bundles/`：

```text
dist/
├── index.html                  # 中文首页
├── 404.html                    # 404 页面
├── downloads.html              # 中文总下载页
├── favicon.png                 # 站点图标
├── robots.txt                  # 爬虫规则
├── sitemap-index.xml           # 站点地图（及 sitemap-*.xml）
├── assets/                     # 所有系统/构建/运行时非页面资产统一归口
│   ├── bundle/                 # 原 _astro/（Astro 构建产物 JS/CSS）
│   ├── search/                 # 原 pagefind/（全文搜索索引）
│   ├── previews/               # 原 file-previews/（XLSX/文本在线预览 JSON）
│   └── archives/               # 原 archive-indexes/（压缩包目录索引 JSON）
├── categories/                 # 中文分类页（hands.html, grippers.html, ...）
├── protocols/                  # 中文协议总览页
├── products/                   # 中文产品与文档页（按品类分层，见 6.2）
└── en/                         # 英文站（与中文页面结构完全对称）
    ├── index.html
    ├── downloads.html
    ├── categories/
    ├── protocols/
    └── products/
```

### 6.2 `products/` 按品类分层规则（与 `content/` 同构）

彻底废除原 `dist/products/` 下将所有产品、上位机文档（`*-software`）、专题文档（`ros-1621`、`haptic-16` 等）平铺混放的结构，改为与 `content/` 一致的品类分层：

```text
dist/products/                                # 英文站为 dist/en/products/
├── hands/
│   ├── common/                               # 灵巧手公共专题文档 & 公共预览页
│   │   ├── hand-software/index.html
│   │   ├── ethercat-host/index.html
│   │   ├── haptic-6/index.html
│   │   ├── haptic-16/index.html
│   │   ├── modbus-rtu/index.html
│   │   ├── ros-0611/index.html
│   │   ├── ros-1621/index.html
│   │   └── previews/<文件名>.html            # 品类公共附件预览页
│   ├── ry-h1-16/
│   │   ├── index.html                        # 产品主手册
│   │   ├── specifications.html / protocol.html / sdk.html / software.html / faq.html
│   │   ├── downloads.html                    # 产品下载页
│   │   ├── host-software/index.html          # 产品上位机说明书（不再平铺为 ry-h1-16-software）
│   │   └── previews/<文件名>.html            # 产品附件预览页
│   ├── ry-h1-16-a2/
│   ├── ry-h2/
│   ├── ry-h2-a1/
│   ├── ry-h2-w0611/
│   ├── ry-h5/
│   └── ry-h6/
├── grippers/
│   ├── common/
│   ├── ry-j1-0102-90/
│   ├── ry-j1-0102-110/
│   └── ry-j1-0102-120/
├── ecosystem/
│   ├── ethercat/
│   ├── ethercat-dual/
│   └── ry-e1/
└── servos/
    ├── aq-servo/
    └── ar-servo/
```

### 6.3 路由、预览与构建校验要求

1. **站内链接全面切换**：首页、导航栏、侧边栏、分类页、总下载页、产品下载页、全文搜索（Pagefind）、站点地图（Sitemap）、中英文语言切换以及文件预览页链接，全部统一生成并指向新的分层路径与 `assets/` 资产路径。
2. **禁止原始附件与分类大包落盘到 `dist/`**：
   - `dist/` 中不得出现 `attachments/`、原始二进制下载附件或 `assets/bundles/` 分类 ZIP 大包；`assets/previews/` 与 `assets/archives/` 仅包含轻量 JSON。
   - **分类打包 ZIP 全部走七牛云**：对象键统一规范为 `ProductsCenter/bundles/{category}/{product}/{bundle-id}.zip`（纯 ASCII 小写，无随机 hash 子目录、无空格），下载链接通过 `?attname=<可读文件名>.zip` 指定浏览器保存名；打包上传至七牛云后不留存在本地或 `dist/` 目录中。
3. **预览与搜索功能完整可用**：
   - Pagefind 索引输出至 `dist/assets/search/` 且前端搜索组件从 `/products/docs/assets/search/` 正确加载。
   - 预览页从 `/products/docs/assets/previews/` 与 `/products/docs/assets/archives/` 正确加载数据，PDF/DOCX/XLSX 在线预览与七牛云原件下载正常。
4. **验证脚本与本地预览同步适配**：
   - 更新 `verify-site-output.mjs`、`serve-docs.mjs --dist` 及相关单元测试，按新目录结构进行完整性、断链与资产校验。
   - 若影响冻结快照（`--snapshot`）共享模块，需保证静态检查与现有测试全部通过，不破坏冻结快照链路。

---

## 7. 验收检查清单

- [ ] `npm run storage:check` 与 `npm run check:static` 全部通过。
- [ ] `ProductCenter/dist` 根目录不再存在 `_astro/`、`pagefind/`、`file-previews/`、`archive-indexes/`、`attachments/`，且 `dist/assets/bundles/` 不存在（分类打包 ZIP 全部托管于七牛云 `ProductsCenter/bundles/...`，不留存本地）。
- [ ] `dist/assets/` 下清晰划分为 `bundle/`、`search/`、`previews/`、`archives/`。
- [ ] `dist/products/` 与 `dist/en/products/` 严格按 `hands/`、`grippers/`、`ecosystem/`、`servos/` 四大品类分层，无平铺的 `*-software/` 或散落产品/专题目录。
- [ ] `npm run docs:build` 构建成功，所有站内链接校验 0 断链，Pagefind 搜索、中英文切换、下载页及 PDF/DOCX/XLSX 在线预览均正常工作。
