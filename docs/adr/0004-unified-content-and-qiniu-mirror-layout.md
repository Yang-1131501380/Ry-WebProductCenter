# ADR-0004：本地内容与七牛云镜像目录统一及飞书渠道退役

- **状态**：Accepted
- **日期**：2026-11-26
- **关联**：延续 [ADR-0001](./0001-production-boundaries-and-resource-delivery.md)；配套规范见 [`docs/content-storage-spec.md`](../content-storage-spec.md)

## 背景

产品中心此前同时存在本地静态文件、七牛云与飞书（机械附件、视频）三套托管渠道，且本地 `ProductCenter/content/` 目录风格严重分裂：单产品目录下混杂 `attachments/`、`manual/assets/*`、`host-software/assets/*`、产品根级 `images/`、`source/` 原始底稿、`chapters/` 嵌套及 12 位随机 hash 子目录，与 `hands/common/` 风格不一致；同时七牛云旧对象键顺序与本地路径不对应，导致排查断链、同步上传和多语言维护成本极高。

## 决定

1. **彻底退役飞书渠道，二进制资源统一托管七牛云**：
   - 废除飞书托管（移除 `feishu-videos.json` 及相关引用），所有非 Markdown 二进制资源统一托管至七牛云 Bucket `ruiyanrobot`（分发域名 `img.ruiyanrobot.com`）的 `ProductsCenter/` 前缀下。
2. **本地与七牛云严格 1:1 镜像路径**：
   - 本地 `ProductCenter/content/{locale}/products/{category}/{product-or-common}/{asset-type}/...` 去掉 `content/` 并加上 `ProductsCenter/` 即为七牛云对象键（不带开头 `/`）。
   - `content/publishing/` 与 `content/site-definitions/` 保持纯本地站点配置，不进入七牛云产品对象树。
3. **Git 与七牛云存储边界**：
   - Git 仓库仅保留网页在线阅读的 Markdown 文档（`documents/<doc-slug>/*.md`）与站点配置；`.gitignore` 屏蔽产品树中的二进制资源与图片，避免仓库与构建产物膨胀。
   - 独立可下载文档（`.pdf` / `.docx` / `.xlsx`）平铺于对应产品的 `documents/` 根目录并托管至七牛云，同时保留站点在线预览能力（PDF 使用 CDN 原件预览，DOCX 浏览器读取原件渲染，XLSX/文本使用轻量预生成 JSON）与 `?attname=` 下载文件名。
4. **八大标准分类白名单与旧结构废除**：
   - 每个产品及每个品类的 `common` 下严格只允许按需出现 8 个一级目录：`actions`、`config`、`documents`、`images`、`mechanical`、`sdk`、`software`、`videos`。
   - 彻底废除 `attachments/`、一切嵌套 `assets/`、产品根级 `manual/` 与 `host-software/`、`source/` 原始底稿、`chapters/` 嵌套层及 12 位随机 hash 子目录。
   - 所有网页文档统一收进 `documents/<doc-slug>/` 并直接平铺 `.md`；所有图片统一收进 `images/`、仅保留 `.webp`，并按 `images/<doc-slug>/` 与文档一一对应防重名。
   - 二级子目录最多 1 层：`actions/` 与 `videos/` 强制平铺；`sdk/` 固定白名单 `common/windows/linux/arm/examples/tools`；`software/` 允许 `drivers/repair`；`mechanical/` 允许 `urdf/simulation`（及按需 `cad`）。
5. **多语言复用与命名规范**：
   - 顶层仅保留 `zh-CN/` 与 `en/`，不引入额外 `shared/` 层；语言无关的二进制附件只维护在 `zh-CN/` 下由英文站直接复用，校验脚本拒绝同路径类别下与中文原件 SHA-256 相同的英文副本。
   - 目录名与内部资源强制纯 ASCII 小写 `kebab-case`；面向用户下载的附件允许保留清晰可读文件名（可含中文），严禁空格与无意义 hash。

## 放弃的方案

- **继续保留飞书托管视频与机械附件**：多套外部托管源导致权限、防盗链、同步清单和校验链路长期割裂。
- **在顶层新增独立 `shared/` 语言无关目录**：会破坏 `{locale}/products/...` 的单一路径规则，增加本地与云端目录映射分支；改由英文站复用 `zh-CN/` 并用 SHA-256 防重更简洁。
- **保留产品根级 `manual/` 与 `source/` 底稿**：导致单产品目录与 `common` 不对称，且编辑章节后 `source/` 极易失同步。
- **将文档图片（`.webp`）留在 Git 并随站点打包**：数百张图片仍会造成仓库与部署包膨胀，不如统一走七牛云 CDN 分发。

## 影响与验证

- 交付清单统一收口至 `content/publishing/resource-delivery.json`；本地校验与云端一致性通过 `npm run storage:check`（覆盖 49 个在线文档目录、1,021 个产品对象）和正式构建的匿名 HEAD + `qetag` 核验保障。
- 旧大写前缀 `ProductCenter/` 的远端对象需待线上站切换至新产物并确认不再请求后再清理。
