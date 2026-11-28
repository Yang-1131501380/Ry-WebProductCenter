# ADR-0005：静态构建产物 `dist/` 分类布局与分类打包 ZIP 七牛云托管

- **状态**：Accepted
- **日期**：2026-11-26
- **关联**：延续 [ADR-0003](./0003-frozen-snapshot-publication.md)、[ADR-0004](./0004-unified-content-and-qiniu-mirror-layout.md)；配套规范见 [`docs/content-storage-spec.md`](../content-storage-spec.md)

## 背景

原 `ProductCenter/dist/` 构建产物存在三类问题：
1. 根目录散落 `_astro/`、`pagefind/`、`file-previews/`、`archive-indexes/` 等 4 个系统/运行时资产目录，与页面目录混放。
2. `dist/products/` 下将所有产品手册、上位机说明（`*-software`）、公共专题文档（如 `ros-1621`、`haptic-16`）与公共预览页（`shared/`）全部平铺在同一层，缺乏品类结构。
3. 分类打包 ZIP 直接输出到 `dist/assets/bundles/`（67 个 ZIP 合计约 6.65 GB），导致静态部署包体积膨胀至 6.74 GB，且每次构建与部署成本极高。

## 决定

1. **系统/运行时非页面资产统一收口至 `dist/assets/`**：
   - 根目录仅保留 `assets/`、`categories/`、`products/`、`protocols/`、`en/` 及标准站点根文件（`index.html`、`404.html`、`downloads.html`、`favicon.png`、`robots.txt`、`sitemap*.xml`）。
   - `dist/assets/` 下严格划分为 4 个职责清晰的子目录：`bundle/`（原 `_astro/`）、`search/`（原 `pagefind/`）、`previews/`（原 `file-previews/` 轻量 JSON）、`archives/`（原 `archive-indexes/` 轻量 JSON）。
   - `verify-site-output.mjs` 禁止根目录出现旧资产目录或 `attachments/`，并禁止 `dist/assets/bundles/`。
2. **`dist/products/` 与 `dist/en/products/` 按产品品类分层**：
   - 中文继续位于根路径（`/`），英文位于 `en/`，挂载前缀保持 `base: '/products/docs'`（与官网 `/products/docs/` 入口兼容）。
   - 产品页与 `content/` 保持同构，按 `hands/`、`grippers/`、`ecosystem/`、`servos/` 四大品类分层：
     - 产品手册：`products/{category}/{product}/`
     - 产品上位机说明：`products/{category}/{product}/host-software/index.html`
     - 品类公共专题与公共预览：`products/{category}/common/<doc-slug>/` 与 `products/{category}/common/previews/`
   - 全站导航、侧边栏、分类页、下载页、双语切换、Pagefind 搜索与 Sitemap 全部切换为新分层路径。
3. **分类打包 ZIP 全面迁移至七牛云，与日常构建解耦**：
   - 全部 67 个分类打包 ZIP 托管至七牛云规范对象键：`ProductsCenter/bundles/{category}/{product}/{bundle-id}.zip`（纯 ASCII 小写，无随机 hash 子目录、无空格），下载链接通过 `?attname=<本地化可读文件名>.zip` 控制浏览器保存名。
   - 分类包元数据（对象键、字节数、SHA-256、`qetag`）登记于 `content/publishing/category-bundles.json`，独立发包入口为 `npm run storage:bundles -- --publish`。
   - 日常 `npm run docs:build` 不再在本地或 `dist/` 生成分类 ZIP，仅读取清单、生成七牛下载链接并做远端核验。

## 放弃的方案

- **仅收口 `assets/` 而保留 `dist/products/<slug>/` 扁平路由**：虽无需考虑旧 URL 跳转，但 `products/` 下 28+ 个目录与 `*-software`、`shared` 继续混杂，无法与 `content/` 模型同构。
- **将中文站整体移入 `dist/zh-CN/`**：会改变根路径直接访问中文站的默认体验并增加 URL 长度。
- **继续在 `dist/assets/bundles/` 保留分类 ZIP**：会使静态站点产物长期维持在 ~6.7 GB，严重拖慢构建、传输与部署，违背“大体积二进制走七牛云 CDN”的存储边界。

## 影响与验证

- **产物瘦身**：`ProductCenter/dist/` 从 **6.74 GB** 缩减至 **84.76 MiB（88.88 MB）**，体积减少 **98.68%**，`dist/` 内 `.zip` 文件数为 0。
- **兼容性边界**：新版 `dist/` 不保留旧平铺公开 URL（如生产需兼容历史外部链接，应在 Nginx 层配置 301 重定向）；`site-definitions` 逻辑路径与冻结快照发布链路（ADR-0003）保持兼容。
- **自动化验证**：
  - `npm run storage:check` 同时校验 49 个在线文档目录、1,021 个产品对象及 67 个七牛分类包（匿名 HEAD HTTP 200、字节数与 `qetag` 一致）。
  - `npm run docs:build` 与 `npm run check:static` 覆盖 356 页、10,664 条站内链接 0 断链，以及 TypeScript、Oxlint 与模块边界检查。
