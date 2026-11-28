/**
 * 仓库卫生与现行入口文档漂移守卫（`node scripts/check-repo.mjs`）。
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { projectRoot } from '../src/core/filesystem/paths.mjs'

const ACTIVE_DOC_FILES = [
  'AGENTS.md',
  'src/core/AGENTS.md',
  'src/collab/AGENTS.md',
  'src/site/AGENTS.md',
  'scripts/AGENTS.md',
  'docs/agents/domain.md',
  'docs/agents/issue-tracker.md',
  'docs/agents/testing.md',
  'docs/deploy.md',
  'docs/local-deploy.md',
  '.env.example',
]

const BANNED_TERMS = ['rycollab', 'collab:api', 'collab:sync']
const NPM_RUN_RE = /\bnpm run ([a-zA-Z0-9:_-]+)/g

function findNestedNodeModules(dir, found = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const full = path.join(dir, entry.name)
    if (entry.name === 'node_modules') {
      found.push(path.relative(projectRoot, full).split(path.sep).join('/'))
      continue
    }
    if (entry.name === '.astro' || entry.name === 'mariadb') continue
    findNestedNodeModules(full, found)
  }
  return found
}

function checkIgnoredTrackedFiles(errors) {
  const out = execFileSync('git', ['ls-files', '-ci', '--exclude-standard'], {
    cwd: projectRoot,
    encoding: 'utf8',
  }).trim()
  if (!out) return
  const files = out.split(/\r?\n/).filter(Boolean)
  const preview = files.slice(0, 10).join(', ')
  errors.push(`发现 ${files.length} 个匹配 .gitignore 却仍被 Git 跟踪的文件（示例：${preview}）`)
}

function checkActiveDocs(errors) {
  const pkg = JSON.parse(readFileSync(path.join(projectRoot, 'package.json'), 'utf8'))
  const scripts = new Set(Object.keys(pkg.scripts ?? {}))

  for (const rel of ACTIVE_DOC_FILES) {
    const full = path.join(projectRoot, rel)
    if (!existsSync(full)) continue
    const content = readFileSync(full, 'utf8')

    NPM_RUN_RE.lastIndex = 0
    for (let match = NPM_RUN_RE.exec(content); match; match = NPM_RUN_RE.exec(content)) {
      const script = match[1]
      if (!scripts.has(script)) {
        errors.push(`现行文档引用了不存在的 npm 脚本：${rel} -> npm run ${script}`)
      }
    }

    for (const term of BANNED_TERMS) {
      if (content.includes(term)) {
        errors.push(`现行文档包含已废弃命名/脚本：${rel} -> ${term}`)
      }
    }
  }
}

const errors = []

const nested = findNestedNodeModules(path.join(projectRoot, 'src'))
for (const dir of nested) {
  errors.push(`src/ 下禁止存在嵌套依赖目录：${dir}`)
}

checkIgnoredTrackedFiles(errors)
checkActiveDocs(errors)

if (errors.length > 0) {
  console.error('仓库漂移与卫生检查未通过：')
  for (const error of errors) console.error(`  - ${error}`)
  process.exitCode = 1
} else {
  console.log('仓库漂移与卫生检查通过')
}
