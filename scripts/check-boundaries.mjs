/**
 * 模块单向依赖守卫（`npm run lint:boundaries`）。
 */
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { projectRoot } from '../src/core/filesystem/paths.mjs'

const ROOT = projectRoot
const SCAN_ROOTS = ['src', 'scripts']
const IGNORE_DIRS = new Set(['node_modules', '.astro', 'dist', '.cache'])
const CODE_EXT = /\.[cm]?[jt]sx?$/
const IMPORT_RE = /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)/g

const RULES = [
  {
    from: 'src/core/',
    forbid: ['src/collab/', 'src/site/', 'scripts/', 'legacy/', 'tests/'],
    reason: 'src/core/ 为共用内核，不得反向依赖应用层、脚本、退役或测试目录'
  },
  {
    from: 'src/site/',
    forbid: ['src/collab/', 'scripts/', 'legacy/', 'tests/'],
    reason: 'src/site/ 为公开静态站，不得依赖协同后台、脚本、退役或测试目录'
  },
  {
    from: 'src/collab/',
    forbid: ['scripts/', 'legacy/', 'tests/'],
    reason: 'src/collab/ 不得反向依赖脚本、退役或测试目录'
  },
  {
    from: 'scripts/',
    forbid: ['legacy/', 'tests/'],
    reason: 'scripts/ 不得依赖退役或测试目录'
  }
]

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full, out)
    else if (CODE_EXT.test(entry.name)) out.push(full)
  }
  return out
}

function toPosix(file) {
  return path.relative(ROOT, file).split(path.sep).join('/')
}

const violations = []

for (const root of SCAN_ROOTS) {
  for (const file of walk(path.join(ROOT, root))) {
    const rel = toPosix(file)
    const rule = RULES.find((r) => rel.startsWith(r.from))
    if (!rule) continue

    const source = readFileSync(file, 'utf8')
    IMPORT_RE.lastIndex = 0
    for (let match = IMPORT_RE.exec(source); match; match = IMPORT_RE.exec(source)) {
      const spec = match[1] ?? match[2]
      if (!spec || !spec.startsWith('.')) continue
      const target = toPosix(path.resolve(path.dirname(file), spec))
      const hit = rule.forbid.find((prefix) => target.startsWith(prefix))
      if (hit) violations.push({ rel, spec, target, reason: rule.reason })
    }
  }
}

if (violations.length > 0) {
  console.error('模块依赖边界检查未通过：')
  for (const v of violations) {
    console.error(`  ${v.rel} -> ${v.spec} (${v.target})`)
    console.error(`    原因：${v.reason}`)
  }
  process.exitCode = 1
} else {
  console.log('模块依赖边界检查通过')
}
