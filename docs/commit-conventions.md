# Git 提交规范（Commit Conventions）

本规范约束本地 `main` 分支上的新提交，不改写已推送的远程历史。遵循**原子提交（Atomic Commit）**：每次提交对应一件可独立回滚的变更，紧密耦合的代码、现行文档与架构决策记录随同一笔提交合入。

## 一、提交边界与暂存流程

1. 提交前运行 `git status --short` 与 `git diff --stat`，区分工作区既有修改和本次任务改动。
2. 按明确路径暂存：`git add <path>`；不使用 `git add .` 混入无关文件或未追踪产物。
3. 紧密耦合的实现、文档与 ADR 放在同一提交；独立的格式整理、依赖升级或批量资料调整拆分提交。
4. 只有用户明确要求时才执行 `git commit`。提交授权不等于 `git push` 或云端资源上传授权。
5. 提交前执行：

   ```bash
   git diff --cached --check
   git diff --cached --stat
   git log --oneline -5
   ```

提交信息的实际撰写步骤见 [`commit-writing`](../.agents/skills/commit-writing/SKILL.md)。

## 二、标题格式（Header）

```text
type(scope): 摘要
type(scope)!: 摘要   # 破坏性变更；正文说明迁移方式
```

标题使用中文，以动词开头描述可观察结果；产品型号、命令、文件名和接口名保留英文原文。句末不加句号，不使用 Emoji，总宽度控制在 72 个半角字符（约 36 个汉字）以内。

### `type` 词表

| `type` | 适用场景 |
| :--- | :--- |
| `feat` | 用户或调用方可见的新功能 |
| `fix` | 缺陷修复或可见异常修复 |
| `refactor` | 不改变外部行为的代码重构 |
| `perf` | 构建耗时、运行内存或产物体积优化 |
| `docs` | 工程文档、`AGENTS.md`、代码注释或 ADR 更新 |
| `style` | 纯代码格式调整，不影响运行行为 |
| `chore` | 依赖维护、目录清理与日常杂项 |
| `build` | 构建脚本或打包配置变更 |
| `release` | 版本发布与基线更新 |
| `revert` | 回滚既有提交 |

### `scope` 词表

限定在以下模块名中选择：`admin`、`site`、`reading`、`shared`、`content`、`scripts`、`docs`、`build`、`harness`。跨模块变更取核心归属，难以归类时省略 `(scope)`。

## 三、正文三段式与验证留痕

除纯格式整理或机械重命名外，正文采用三段式；段间空行，每段保持单物理行，交由终端软换行：

1. **背景与原因**：原有行为、触发条件及待解决的问题。
2. **变更与边界**：本次可观察变化，以及明确保持不变的约束；破坏性变更在此补充迁移步骤。
3. **验证结果**：按 [`docs/development.md`](development.md) 的最小验证矩阵记录实际命令和结果；未执行的检查注明原因。

```text
fix(site): 切换 dist 前执行产物只读校验

原整站检查将生产构建与外部测试目录耦合，移除测试目录后正式构建中断。

正式构建改为在暂存目录完成后调用只读 verifySiteOutput 校验，校验失败时保留上一版完整 dist，原有构建命令入口不变。

验证：运行 npm run docs:build 通过，并在本地预览站抽查首页与产品章节路由正常。
```
