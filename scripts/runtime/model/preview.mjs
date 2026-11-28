// 阶段一入口：迁移预演。不修改 content/，只把候选模型与报告写入 .cache/。
// 用法：node scripts/runtime/model/preview.mjs [--out <目录>] [--fresh] [--quiet]
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { performance } from 'node:perf_hooks'
import { collectFiles } from '../../../src/core/filesystem/resource-files.mjs'
import { projectRoot } from '../../../src/core/filesystem/paths.mjs'
import { validateModel } from '../../../src/core/model/validate.mjs'
import { stableJson, writeModelTree } from '../../../src/core/model/model-io.mjs'
import { readWorkspace } from './workspace-read.mjs'
import { materializeManuals } from './chapters.mjs'
import { buildModel } from './build-model.mjs'
import { runParity } from './parity.mjs'
import { buildReport } from './report.mjs'

const { values } = parseArgs({ options: { out: { type: 'string' }, fresh: { type: 'boolean' }, quiet: { type: 'boolean' } } })
const root = projectRoot
const out = path.resolve(root, values.out ?? '.cache/model-migration/latest')

function contentManifest() {
  const entries = []
  for (const file of collectFiles(path.join(root, 'content'))) {
    const filename = path.join(root, 'content', file.path)
    const stat = statSync(filename)
    entries.push({ path: file.path, size: file.size, mtime: `${stat.size}:${stat.mtimeMs}` })
  }
  entries.sort((left, right) => left.path.localeCompare(right.path))
  return entries
}

async function main() {
  const started = performance.now()
  const before = contentManifest()
  const workspace = await readWorkspace({ root, fresh: values.fresh })
  const materialized = materializeManuals({ root, data: workspace.data, manuals: workspace.manuals })
  const built = buildModel({ root, siteConfig: workspace.siteConfig, theme: workspace.theme, data: workspace.data, manuals: workspace.manuals, materialized })

  // 可重复性：同样的输入必须得到字节一致的模型与章节文件。
  const materializedAgain = materializeManuals({ root, data: workspace.data, manuals: workspace.manuals })
  const builtAgain = buildModel({ root, siteConfig: workspace.siteConfig, theme: workspace.theme, data: workspace.data, manuals: workspace.manuals, materialized: materializedAgain })
  const differences = compareFiles(built.files, builtAgain.files)

  const schemaIssues = validateModel(built.model, { files: new Set(built.files.keys()) })
  const parity = await runParity({ root, model: built.model, files: built.files, workspace, materialized })
  const after = contentManifest()
  const sourceChanges = compareManifests(before, after)
  const gates = [
    { id: 'schema', title: '正式模型通过 schema 校验', ok: !schemaIssues.length, details: { issues: schemaIssues.length } },
    ...parity.gates,
    { id: 'determinism', title: '迁移可重复运行（稳定 ID）', ok: !differences.length, details: { differences: differences.length } },
    { id: 'sources', title: '预演未改动源内容', ok: !sourceChanges.length, details: { changes: sourceChanges.length } }
  ]
  const issues = [
    ...schemaIssues.map(issue => ({ gate: 'schema', ...issue })),
    ...parity.issues,
    ...differences.map(item => ({ gate: 'determinism', path: item, message: '两次预演结果不一致。' })),
    ...sourceChanges.map(item => ({ gate: 'sources', path: item, message: '预演期间源内容发生变化。' }))
  ]
  const report = buildReport({ gates, issues, model: built.model, materialized, workspace, compared: parity.compared, determinism: { differences }, sources: { changes: sourceChanges } })

  mkdirSync(out, { recursive: true })
  const workspaceRoot = path.join(out, 'workspace')
  writeModelTree(workspaceRoot, built.files)
  writeFileSync(path.join(out, 'report.json'), stableJson(report.report))
  writeFileSync(path.join(out, 'report.md'), report.markdown)
  const elapsed = ((performance.now() - started) / 1000).toFixed(1)
  if (!values.quiet) {
    const summary = report.report.summary
    console.log(`迁移预演完成（${elapsed}s）：${summary.manuals} 份手册、${summary.chapters} 个章节、${summary.contentAssets} 个内容资源、${summary.siteImages} 张站点图片。`)
    for (const gate of report.report.gates) console.log(`${gate.ok ? '通过' : '失败'}  ${gate.title}`)
    if (report.report.issues.length) {
      console.error(`存在 ${report.report.issues.length} 个阻断项，详见 ${path.relative(root, path.join(out, 'report.md'))}`)
      for (const issue of report.report.issues.slice(0, 20)) console.error(`- [${issue.gate}] ${issue.path}：${issue.message}`)
    } else console.log(`报告：${path.relative(root, path.join(out, 'report.md'))}；候选模型：${path.relative(root, workspaceRoot)}`)
  }
  if (!report.report.gates.every(gate => gate.ok)) process.exitCode = 1
}

function compareFiles(left, right) {
  const differences = []
  for (const key of new Set([...left.keys(), ...right.keys()])) if (left.get(key) !== right.get(key)) differences.push(key)
  return differences.sort()
}

function compareManifests(before, after) {
  const changes = []
  const map = new Map(after.map(item => [item.path, item]))
  for (const item of before) {
    const next = map.get(item.path)
    if (!next) { changes.push(item.path); continue }
    if (next.size !== item.size || next.mtime !== item.mtime) changes.push(item.path)
    map.delete(item.path)
  }
  for (const key of map.keys()) changes.push(key)
  return changes.sort()
}

await main()
