# 编码规范（CODING_STANDARDS）

写代码与评审时必须遵守的核心约束。每条规则保持简短；测试细则见 [docs/TESTING_STANDARDS.md](./docs/TESTING_STANDARDS.md)，全局红线见 [RULE.md](./RULE.md)。

## 类型与静态安全

- **禁止裸 `any`**：已知结构写具名 `interface`/`type`，未知外部输入用 `unknown` 并做运行时收窄。由 `oxlint`（`typescript/no-explicit-any`）拦截。
- **避免非空断言 `!`**：用显式判空、守卫函数或提前返回替代 `!`。由 `typescript/no-non-null-assertion` 拦截。
- **禁止无理由绕过检查**：不随手添加 `@ts-ignore`、`@ts-nocheck` 或宽泛的 `oxlint-disable`。由 `typescript/ban-ts-comment`、`unicorn/no-abusive-eslint-disable` 与 `reportUnusedDisableDirectives` 拦截。

## 控制流与复杂度

- **联合类型 `switch` 必须穷举**：列出每个成员的 `case`，避免 `default` 静默吞掉未来新增的分支。由 `typescript/switch-exhaustiveness-check` 拦截。
- **函数圈复杂度 ≤ 15**：超过上限时拆分具名辅助函数或状态映射，不用注释绕过。由 `oxlint` `complexity`（`modified` 模式）拦截。
- **审慎使用可选参数**：易导致调用方漏传而产生隐性 bug；核心路径优先显式传参，以正确性优先于向后兼容。

## 错误处理与异步

- **只抛出 `Error` 实例**：禁止 `throw` 字符串或普通对象，确保堆栈和 `instanceof Error` 有效。由 `typescript/only-throw-error` 拦截。
- **每个 Promise 必须处置**：`await`、`.catch()`，或明确写 `void promise` 表示有意 fire-and-forget；不要把 `async` 函数传给期望 `void` 返回的回调。由 `typescript/no-floating-promises`、`typescript/no-misused-promises` 与 `typescript/await-thenable` 拦截。
- **不静默吞错**：`catch` 必须按 `error.code`（如 `ENOENT`）显式分支处理，其余带上下文记录或重新抛出；禁止裸 `catch {}` 或 `catch { return null }` 吞掉权限与解析错误；CLI 脚本出错须说明原因并以非零状态退出。

## 模块边界与路径

- **严守单向依赖**：`src/core/` 不依赖 `src/collab/`、`src/site/`、`scripts/`；`src/site/` 不依赖 `src/collab/`；`src/` 不依赖 `scripts/`；生产代码不依赖 `legacy/` 或 `tests/`。由 `npm run lint:boundaries` 拦截。
- **路径统一走入口**：仓库与内容路径通过 `src/core/filesystem/paths.mjs` 解析，不依赖调用者的当前工作目录。
- **配置在入口校验**：启动或 CLI 入口尽早校验必需环境变量，缺失时立即明确报错。

## 持久化、并发与运行约束

- **先落库再广播**：修改 Yjs 持久化、章节历史或回滚逻辑时，必须等 MariaDB 事务提交成功后再向外广播；同章并发修改顺序排队。
- **原子写入与受限解析**：文件模型写入走原子替换；Office/表格/压缩包解析严格受大小、行列与超时上限约束，协议变更同步递增 `PREVIEW_DATA_VERSION`。
- **1.6 GiB 内存意识**：生产 ECS 内存约 1.6 GiB，上传缓冲、并发构建与批处理须控制峰值内存；协同前端包优先本地构建后部署。

## 测试原则摘要

- **只测公共接口的可观察行为**，不绑死私有实现细节或静态快照。
- **只在系统边界做替换**（外部 HTTP/飞书 OAuth/时钟），不 mock 内部协作者；数据库测试须连隔离 MariaDB 实例，禁止 `t.mock.method(pool, ...)` 替换真实查询或事务。
- 详细编写规范见 [docs/TESTING_STANDARDS.md](./docs/TESTING_STANDARDS.md)，运行方式见 [docs/agents/testing.md](./docs/agents/testing.md)。
