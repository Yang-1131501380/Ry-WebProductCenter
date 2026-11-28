# ADR-0001：生产校验解耦与显式资源交付边界

- **状态**：Accepted
- **日期**：2026-11-12
- **来源**：沉淀自 `.agents/notes/implemented/architecture/2026-11-12-production-boundaries.md`

## 背景

早期整站检查脚本混杂了内容准备、生产产物校验、测试夹具断言与临时 HTTP 服务，且文件后台维护了独立持久化草稿流，导致生产运行与测试耦合、编辑状态与正式文件分叉。

## 决定

1. **生产校验解耦**：模型校验统一收口至 `src/core/model/validate.mjs`；静态产物校验收口至 `src/site/build/verify-site-output.mjs` 的 `verifySiteOutput({ root, outDir })`，保持离线只读，在 `dist/` 切换前执行。
2. **显式资源交付**：以规范化物理源路径为资源唯一标识，站点构建与上传脚本共享 `content/catalog/resource-delivery.json`；构建期对实际引用的七牛云对象执行匿名只读核验（大小与 `qetag`），按核验状态分级展示而不阻断本地构建。
3. **离线上传保护**：`storage:upload` 默认离线预演，真实上传须凭显式候选清单与 `--authorize-sha256` 授权，禁止覆盖或删除已有云端对象。

## 放弃的方案

- **将测试检查脚本并入生产构建目录**：夹具断言污染构建链路。
- **云端核验失败时自动回退本地或阻断构建**：自动回退掩盖外链异常并膨胀静态包体积，阻断构建会导致离线环境无法编译站点。

## 影响与验证

- 站点构建统一经 `npm run docs:build`；存储规划与校验经 `npm run storage:check`、`npm run storage:plan`。
