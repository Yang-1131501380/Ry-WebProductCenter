# 测试与验证运行手册

遵循 [RULE.md](../../RULE.md) 的分级验证策略：**局部改动优先跑 ≤30s 的单文件测试或针对性静态检查**，不把全量慢测试当日常迭代默认动作。

## 1. 快速静态门禁

```bash
npm run check:static                        # typecheck + lint（棘轮）+ lint:boundaries + check-repo
npm run typecheck                           # TypeScript 7 类型检查（--noEmit）
npm run lint                                # Oxlint + oxlint-tsgolint（对照 lint-baseline.json）
node scripts/lint-ratchet.ts <changed-files> # 仅检查改动文件（局部迭代优先）
npm run lint:boundaries                     # 模块单向依赖守卫
```

## 2. 按文件运行测试（Node 24 原生 `node:test`）

```bash
# 快速纯本地单测（无 DB / 无浏览器）
node --test tests/site-definitions.test.mjs
node --test tests/collab/hand-software-links.test.mjs
node --test tests/collab/image-width.test.mjs
node --test tests/collab/attachment-preview.test.mjs

# 协同后端与数据库集成测试（需可用的测试 MariaDB 环境）
node --test tests/collab/backend.test.mjs
node --test tests/collab/product-management.test.mjs
node --test tests/collab/published-site.test.mjs

# 浏览器验收测试（需 Chromium / playwright-core 与测试 MariaDB）
node --test tests/collab/browser.test.mjs
node --test tests/collab/editor-journey.test.mjs
```

## 3. 按模块选择最小构建验证

- **`src/core/`**：跑受影响的单测；涉及协同再跑 `npm run build:collab`，涉及快照发布跑 `node --test tests/collab/published-site.test.mjs`。
- **`src/collab/`**：工作台前端改动跑 `npm run build:collab`；服务端、同步协议或诊断命令改动追加对应 `tests/collab/*.test.mjs`。
- **`src/site/`**：跑 `npm run check:static` 及 `node --test tests/collab/published-site.test.mjs`（完整发布验证跑 `npm run publish`）。
- **`scripts/`**：静态门禁脚本改动跑 `npm run check:static`；`scripts/runtime/` 工具按需直接以 `node scripts/runtime/...` 预演验收。
