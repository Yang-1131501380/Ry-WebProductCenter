# ADR-0003：以冻结快照发布协同手册

- **状态**：Accepted（软链切换与重试基线：Superseded by [ADR-0006](./0006-single-process-rsync-publish-and-db-single-source.md)）
- **日期**：2026-11-22
- **来源**：沉淀自 `.agents/notes/implemented/architecture/2026-11-22-snapshot-publication.md`

> 以下保留历史决策。事务内冻结、指纹跳过与产物校验继续有效；线上目录同步与回滚以 ADR-0006 为准。

## 背景

构建期间编辑可能持续进行。若构建逐章读取实时数据，同一份公开手册会混入不同时间点的目录、正文与资源引用；失败的旧发布任务也可能在更新版本上线后才收到重试请求。

## 决定

1. **事务内冻结输入**：发布器（`src/collab/publish/run.ts`）在一致性事务内冻结**冻结快照（Frozen Snapshot）**。
2. **指纹与运行编号分离**：内容指纹用于跳过无变化构建；**发布运行（Publication Run）**编号标识一次具体尝试及其公开基线。失败重试须先取得发布锁并核对公开基线，拒绝迟到的旧任务覆盖新版本。
3. **共享构建与原子切换**：快照与文件资料复用同一生产构建入口、共享渲染与 `verifySiteOutput()` 校验；产物输出至独立 `versions/<id>/public-output/`，校验通过后才原子切换公开指针，不写顶层 `dist/`。

## 放弃的方案

- **每次保存即发布**：数据库已提交与页面已上线是两个独立事实，实时保存不应直接触发公开构建。
- **独立维护协同站渲染与校验链路**：双链路会导致原站校验通过无法证明协同发布的 HTML 正确。
- **仅凭内容指纹重试**：无法阻止迟到的失败任务覆写后来已上线的版本。

## 影响与验证

- 构建或校验失败时，当前与前一版本指针及编辑数据均保持不变。
- 发布链路行为由 `tests/collab/published-site.test.mjs`、`tests/collab/snapshot-product-entries.test.mjs` 覆盖。
