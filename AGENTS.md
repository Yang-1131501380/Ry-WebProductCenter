# RY-WebDataCenter-B

瑞研产品资料中心仓库，包含共用内核、生产协同编辑后台与公开静态资料站。

## 先读这些

- **全局红线与验证策略**：[RULE.md](./RULE.md)（禁止自动提交、≤30s 局部验证、协作风格）
- **提交规范**：[docs/commit-conventions.md](./docs/commit-conventions.md)
- **领域术语**：[GLOSSARY.md](./GLOSSARY.md) 与 [docs/agents/domain.md](./docs/agents/domain.md)
- **架构决策**：[docs/adr/](./docs/adr/)（改动若与既有 ADR 冲突，先显式指出再讨论）
- **编码与测试规范**：[CODING_STANDARDS.md](./CODING_STANDARDS.md)、[docs/TESTING_STANDARDS.md](./docs/TESTING_STANDARDS.md)

## 仓库布局与模块边界

| 目录 | 定位 | 模块说明 |
| :--- | :--- | :--- |
| `src/core/` | 共用内核（模型、路径、Markdown、预览协议、主题、页面框架） | [src/core/AGENTS.md](./src/core/AGENTS.md) |
| `src/collab/` | 生产协同后台（React 工作台、Hocuspocus/Yjs 同步、MariaDB、快照发布） | [src/collab/AGENTS.md](./src/collab/AGENTS.md) |
| `src/site/` | 公开静态资料站（Astro + Starlight + Vue，输出 `dist/`） | [src/site/AGENTS.md](./src/site/AGENTS.md) |
| `scripts/` | 运行与运维脚本（构建、迁移、七牛存储、静态检查） | [scripts/AGENTS.md](./scripts/AGENTS.md) |
| `tests/` | `node:test` + `playwright-core` 验收与回归测试 | [docs/agents/testing.md](./docs/agents/testing.md) |
| `legacy/` | 已退役的历史代码，生产代码禁止引用，静态检查默认忽略 | — |

**单向依赖铁律**（由 `npm run lint:boundaries` 强制检查）：
- `src/core/` 不依赖 `src/collab/`、`src/site/`、`scripts/`
- `src/site/` 不依赖 `src/collab/`
- `src/` 不反向依赖 `scripts/`
- 生产代码不依赖 `legacy/` 或 `tests/`

## 运行与环境指针

| 项目 | 位置 / 约定 | 说明 |
| :--- | :--- | :--- |
| **本机 MariaDB 11.4** | `src/collab/mariadb/`（`127.0.0.1:3307`，库/用户 `ry_collab`） | 持久数据目录，**禁止放 `.cache/`**，打包上传时须排除 |
| **本机 / 云端部署手册** | [docs/local-deploy.md](./docs/local-deploy.md) / [docs/deploy.md](./docs/deploy.md) | 统一使用 `ry_collab`（账号/库名）与 `ry-collab`（路径/服务名） |
| **配置模板与建库** | [.env.example](./.env.example) / [docs/local-db-init.sql](./docs/local-db-init.sql) | 启动前复制 `.env.example` 为 `.env` |
| **内容运行锁** | [src/collab/server/runtime-lock.ts](./src/collab/server/runtime-lock.ts) | `reset-from-content` 前须停止协同服务释放 `ry:content:*` 锁 |
| **只读现场诊断** | `npm run admin -- doctor` / `status` / `audit-assets` | 检查环境、锁归属、发布状态与资源对象键冲突 |

## 常用命令

```bash
# 静态门禁（类型检查 + Oxlint 棘轮 + 模块边界 + 仓库漂移检查）
npm run check:static
npm run typecheck
npm run lint
npm run lint:boundaries

# 协同后台与快照发布（见 package.json）
npm run dev                    # 协同后台开发（127.0.0.1:18300）
npm run build:collab           # 协同工作台前端构建（输出 dist-collab/）
npm run start                  # 生产单进程启动并自动建表
npm run publish                # 冻结 MariaDB 快照、构建并同步公开资料站
npm run admin -- doctor        # 只读环境与锁诊断（另有 status / audit-assets / reset-from-content / export-content / revoke-user）

# 局部验证（优先按单文件运行，详见 docs/agents/testing.md）
node scripts/lint-ratchet.ts <changed-files>
node --test tests/site-definitions.test.mjs
```

## Lint 棘轮说明

`npm run lint` 通过 [scripts/lint-ratchet.ts](./scripts/lint-ratchet.ts) 运行 Oxlint（含类型感知规则），按 `(文件, 规则)` 计数与 [lint-baseline.json](./lint-baseline.json) 比对：
- 新增代码不允许引入违例；修复存量违例可直接通过。
- 清理存量违例后运行 `node scripts/lint-ratchet.ts --write` 收敛基线（只减不增）。
- 开启新规则时运行 `node scripts/lint-ratchet.ts --introduce <rule>` 登记历史基线。
