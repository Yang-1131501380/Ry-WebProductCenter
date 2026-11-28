# 运行脚本工具链（scripts/）

## 模块定位与依赖边界

`scripts/runtime/` 提供站点构建、后台启停、模型迁移、资源交付与图片维护的 ESM CLI 编排，主要消费 `src/core/`、`src/site/` 和 `content/`。应用业务不反向依赖这些 CLI 入口；常用命令与验证方式见 [`../AGENTS.md`](../AGENTS.md) 与 [`../docs/agents/testing.md`](../docs/agents/testing.md)。

## 关键目录与核心入口

现行日常入口由 [package.json](../package.json) 暴露（`lint` / `lint:boundaries` / `check:static`）；`scripts/runtime/` 下为按需直接通过 `node scripts/runtime/...` 调用的运维与历史迁移工具（不再挂接旧 npm 脚本）：

| 路径 | 职责 | 入口 |
| :--- | :--- | :--- |
| `lint-ratchet.ts`、`check-boundaries.mjs`、`check-repo.mjs` | 静态门禁：Oxlint 棘轮、模块单向依赖、文档与二进制漂移检查 | `npm run check:static` |
| `runtime/ry-collab.service` | 生产单进程协同服务 systemd 模板 | `docs/deploy.md` |
| `runtime/site/build-docs.mjs`、`runtime/site/serve-docs.mjs` | 文件版站点本地构建与静态预览（历史兼容） | `node scripts/runtime/site/build-docs.mjs` |
| `runtime/model/`、`runtime/storage/`、`runtime/images/` | 离线模型迁移、七牛交付核对与图片压缩工具 | `node scripts/runtime/...` |

## 模块专属硬约束

1. 脚本采用 ESM，通过 `src/core/filesystem/paths.mjs` 解析仓库路径，不依赖调用者的当前工作目录；CLI 入口和参数以 `package.json` 与脚本解析器为准。
2. `runtime/storage/upload.mjs` 默认离线预演；真实上传须人工复核清单并传 `--apply` 与 `--authorize-sha256`，坚持只新增、同内容跳过、同键异内容中止。
3. 临时报告和中间数据写入 `.cache/`；CLI 错误说明原因并以非零状态退出。

## 修改与最小验证

按 [`../docs/agents/testing.md`](../docs/agents/testing.md) 选择验证：静态门禁脚本改动直接运行 `npm run check:static`；构建或存储工具改动对受影响脚本执行只读预演并在隔离副本验收。
