// 阶段五：正式迁移。把现有内容写成 content/site-definitions 与 content/<手册>/章节/*.md。
// 只在全部预演闸门通过时写入；写入前备份将被覆盖的文件，可重复运行。
// 用法：node scripts/runtime/model/migrate.mjs [--dry] [--force]
import { cpSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { projectRoot } from '../../../src/core/filesystem/paths.mjs'
import { validateModel } from '../../../src/core/model/validate.mjs'
import { stableJson, writeFileAtomic } from '../../../src/core/model/model-io.mjs'
import { readWorkspace } from './workspace-read.mjs'
import { materializeManuals } from './chapters.mjs'
import { buildModel } from './build-model.mjs'
import { runParity } from './parity.mjs'

const { values } = parseArgs({ options: { dry: { type: 'boolean' }, force: { type: 'boolean' } } })
const root = projectRoot
const stamp = new Date().toISOString().replace(/[:.]/g, '-')
const backupRoot = path.join(root, '.cache/model-migration/backup', stamp)

const workspace = await readWorkspace({ root, fresh: true })
const materialized = materializeManuals({ root, data: workspace.data, manuals: workspace.manuals })
const built = buildModel({ root, siteConfig: workspace.siteConfig, theme: workspace.theme, data: workspace.data, manuals: workspace.manuals, materialized })
const schemaIssues = validateModel(built.model, { files: new Set(built.files.keys()) })
const parity = await runParity({ root, model: built.model, files: built.files, workspace, materialized })
const gates = [{ id: 'schema', ok: !schemaIssues.length, details: schemaIssues }, ...parity.gates]
const failed = gates.filter(gate => !gate.ok)
if (failed.length) {
  console.error(`迁移被阻断：${failed.length} 个闸门失败`)
  for (const gate of failed) console.error(`- ${gate.id}：${JSON.stringify(gate.details).slice(0, 400)}`)
  process.exitCode = 1
} else {
  const files = [...built.files.entries()].sort(([left], [right]) => left.localeCompare(right))
  const existing = files.filter(([relative]) => existsSync(path.join(root, relative)))
  if (!values.dry) {
    if (existing.length) {
      for (const [relative] of existing) {
        const source = path.join(root, relative)
        const target = path.join(backupRoot, relative)
        mkdirSync(path.dirname(target), { recursive: true })
        cpSync(source, target)
      }
    }
    for (const [relative, content] of files) writeFileAtomic(root, relative, content)
    writeFileSync(path.join(root, '.cache/model-migration', `write-${stamp}.json`), stableJson({ at: new Date().toISOString(), files: files.length, backups: existing.length, backup: path.relative(root, backupRoot), summary: { manuals: Object.keys(built.model.manuals).length, chapters: files.filter(([relative]) => relative.includes('/章节/')).length } }))
  }
  console.log(`正式迁移${values.dry ? '预检' : '完成'}：${files.length} 个文件（${existing.length} 个覆盖，备份 ${existing.length ? path.relative(root, backupRoot) : '无'}）`)
  console.log(`- 模型文档：content/site-definitions；章节文件：content/<手册目录>/章节/<章节>.md`)
  for (const gate of gates) console.log(`通过  ${gate.id}`)
}
