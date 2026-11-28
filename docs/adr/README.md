# 架构决策记录（ADR）

`docs/adr/` 记录影响架构边界、数据流或运维底线的不可轻易逆转的决策。改动若与既有 ADR 冲突，先显式指出再讨论是否推翻。

## 命名与编号

使用 4 位递增编号与短横线英文名：`NNNN-short-kebab-title.md`。已有 ADR 不原地覆写历史决定；若被替代，在原文档标注 `Superseded by ADR-XXXX` 并新建一篇。

## 模板

```markdown
# ADR-NNNN：标题

- **状态**：Proposed | Accepted | Superseded by ADR-XXXX
- **日期**：YYYY-MM-DD

## 背景

需要解决的核心问题与约束。

## 决定

采用的具体方案与边界。

## 放弃的方案

曾考虑但未采纳的替代路径及原因。

## 影响与验证

对模块、运维或测试的具体影响及验证方式。
```

## 决策索引

- [ADR-0006：单进程协同后台、rsync 发布与数据库单一数据源](./0006-single-process-rsync-publish-and-db-single-source.md)（部分取代 [ADR-0003](./0003-frozen-snapshot-publication.md)）
- [ADR-0007：协同后台改为仅在线编辑、移除浏览器本地缓存](./0007-online-only-collab-no-local-cache.md)（部分取代 [ADR-0002](./0002-separate-collab-state-from-file-content.md)）
