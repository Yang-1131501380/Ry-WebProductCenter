/**
 * Shrink-only Oxlint ratchet (`npm run lint`).
 *
 *   node scripts/lint-ratchet.ts [file...]         校验全部或指定文件不超过基线
 *   node scripts/lint-ratchet.ts --write           收敛基线（只减不增）
 *   node scripts/lint-ratchet.ts --introduce <r>   为新启用规则登记存量基线
 *   node scripts/lint-ratchet.ts --init            首次生成完整基线
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { projectRoot } from '../src/core/filesystem/paths.mjs'

interface Diagnostic {
  code?: string
  filename?: string
  message?: string
  labels?: Array<{ span?: { line?: number; column?: number } }>
}

type Baseline = Record<string, Record<string, number>>

const ROOT = projectRoot
const BASELINE_FILE = path.join(ROOT, 'lint-baseline.json')
const OXLINT_BIN = path.join(ROOT, 'node_modules', 'oxlint', 'bin', 'oxlint')

function parseArgs(argv: readonly string[]) {
  let write = false
  let init = false
  const introduce: string[] = []
  const files: string[] = []
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--write') write = true
    else if (arg === '--init') {
      init = true
      write = true
    } else if (arg === '--introduce') {
      const rule = argv[++i]
      if (!rule || rule.startsWith('--')) throw new Error('--introduce 需要指定规则名')
      introduce.push(rule)
      write = true
    } else if (arg.startsWith('--')) {
      throw new Error(`未知参数：${arg}`)
    } else {
      files.push(arg)
    }
  }
  if (write && files.length > 0) throw new Error('--write / --init / --introduce 不能指定单文件')
  return { write, init, introduce, files }
}

function toRepoPath(file: string): string {
  const abs = path.isAbsolute(file) ? file : path.resolve(ROOT, file)
  return path.relative(ROOT, abs).split(path.sep).join('/')
}

function runOxlint(files: readonly string[]): Diagnostic[] {
  const args = [OXLINT_BIN, '--type-aware', '--format', 'json']
  if (files.length > 0) args.push('--no-error-on-unmatched-pattern', ...files)
  const res = spawnSync(process.execPath, args, {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024
  })
  if (res.error) throw res.error
  const raw = res.stdout.trim()
  if (!raw) {
    if (res.status && res.status !== 0) throw new Error(res.stderr.trim() || `oxlint 异常退出（${res.status}）`)
    return []
  }
  const parsed = JSON.parse(raw) as { diagnostics?: Diagnostic[] }
  return parsed.diagnostics ?? []
}

function countDiagnostics(diagnostics: readonly Diagnostic[]): Baseline {
  const counts: Baseline = {}
  for (const diag of diagnostics) {
    if (!diag.filename || !diag.code) continue
    const file = toRepoPath(diag.filename)
    const rules = (counts[file] ??= {})
    rules[diag.code] = (rules[diag.code] ?? 0) + 1
  }
  return counts
}

function sortBaseline(input: Baseline): Baseline {
  const sorted: Baseline = {}
  for (const file of Object.keys(input).sort()) {
    const entries = Object.entries(input[file])
      .filter(([, count]) => count > 0)
      .sort(([a], [b]) => a.localeCompare(b))
    if (entries.length > 0) sorted[file] = Object.fromEntries(entries)
  }
  return sorted
}

function readBaseline(): Baseline {
  if (!existsSync(BASELINE_FILE)) return {}
  return JSON.parse(readFileSync(BASELINE_FILE, 'utf8')) as Baseline
}

interface Regression {
  file: string
  rule: string
  allowed: number
  found: number
}

function findRegressions(actual: Baseline, baseline: Baseline, introduced: ReadonlySet<string>): Regression[] {
  const regressions: Regression[] = []
  for (const [file, rules] of Object.entries(actual)) {
    for (const [rule, found] of Object.entries(rules)) {
      if (introduced.has(rule)) continue
      const allowed = baseline[file]?.[rule] ?? 0
      if (found > allowed) regressions.push({ file, rule, allowed, found })
    }
  }
  return regressions
}

function reportRegressions(regressions: readonly Regression[], diagnostics: readonly Diagnostic[]) {
  console.error('Oxlint 棘轮检查未通过（以下违例超出 lint-baseline.json）：')
  for (const r of regressions) {
    console.error(`  ${r.file}  ${r.rule}: ${r.found} > 基线 ${r.allowed}`)
  }
  const offending = new Set(regressions.map((r) => `${r.file}\0${r.rule}`))
  for (const diag of diagnostics) {
    if (!diag.filename || !diag.code) continue
    const file = toRepoPath(diag.filename)
    if (!offending.has(`${file}\0${diag.code}`)) continue
    const line = diag.labels?.[0]?.span?.line
    console.error(`    - ${file}${line ? `:${line}` : ''} [${diag.code}] ${diag.message ?? ''}`)
  }
  process.exitCode = 1
}

function writeShrunkBaseline(actual: Baseline, baseline: Baseline, introduced: ReadonlySet<string>) {
  const next: Baseline = {}
  for (const [file, rules] of Object.entries(actual)) {
    for (const [rule, found] of Object.entries(rules)) {
      const prev = baseline[file]?.[rule] ?? 0
      const value = introduced.has(rule) ? found : Math.min(prev, found)
      if (value > 0) (next[file] ??= {})[rule] = value
    }
  }
  writeFileSync(BASELINE_FILE, JSON.stringify(sortBaseline(next), null, 2) + '\n', 'utf8')
  console.log('已更新 lint-baseline.json（只减不增）')
}

function main() {
  const { write, init, introduce, files } = parseArgs(process.argv.slice(2))
  const diagnostics = runOxlint(files)
  const actual = countDiagnostics(diagnostics)

  if (init) {
    const next = sortBaseline(actual)
    writeFileSync(BASELINE_FILE, JSON.stringify(next, null, 2) + '\n', 'utf8')
    const total = Object.values(next).reduce((sum, r) => sum + Object.values(r).reduce((a, b) => a + b, 0), 0)
    console.log(`已初始化 lint-baseline.json（${Object.keys(next).length} 个文件，${total} 条存量违例）`)
    return
  }

  const baseline = readBaseline()
  const introduced = new Set(introduce)
  const regressions = findRegressions(actual, baseline, introduced)
  if (regressions.length > 0) {
    reportRegressions(regressions, diagnostics)
    return
  }

  if (write) {
    writeShrunkBaseline(actual, baseline, introduced)
    return
  }

  console.log(`Oxlint 检查通过（${files.length > 0 ? `${files.length} 个指定目标` : '全仓'}）`)
}

main()
