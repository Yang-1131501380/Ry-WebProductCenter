// 编辑器的模型来源：优先读取 content/model；尚未正式迁移时按需从现有内容构建并缓存。
// 构建结果只存在内存，正式写入 content/model 留到发布/切换阶段。
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { MODEL_ROOT } from '../../../shared/model/schema.mjs'
import { loadModel, modelDocuments } from '../../../shared/model/model-io.mjs'
import { collectFiles } from '../../../shared/filesystem/resource-files.mjs'
import { stamp } from '../../../shared/filesystem/generation-cache.mjs'
import { readSiteConfig } from '../../../shared/site/site-config.mjs'
import { readThemeSettings } from '../theme-settings.mjs'
import { discoverManuals } from '../manuals.mjs'

const cache = new Map()
const CACHE_LIMIT = 4

export function resetEditorModelCache() {
  cache.clear()
}

export function modelDirectory(root) {
  return path.join(root, MODEL_ROOT)
}

export function hasFormalModel(root) {
  return existsSync(path.join(modelDirectory(root), 'site.json'))
}

export async function loadEditorModel({ root, refresh = false } = {}) {
  if (!root) throw new Error('载入编辑模型需要工作区路径。')
  const signature = modelSignature(root)
  const cached = cache.get(root)
  if (!refresh && cached?.signature === signature) return cached.result
  const result = (async () => (hasFormalModel(root) ? loadFormalModel(root) : loadWorkspaceModel(root)))()
  cache.set(root, { signature, result })
  trimCache()
  try {
    return await result
  } catch (error) {
    if (cache.get(root)?.result === result) cache.delete(root)
    throw error
  }
}

function trimCache() {
  while (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value)
}

function modelSignature(root) {
  const hash = createHash('sha256')
  if (hasFormalModel(root)) {
    const directory = modelDirectory(root)
    for (const file of collectFiles(directory)) hash.update(`${file.path}:${stamp(path.join(directory, file.path))}\n`)
    try {
      const model = loadModel(root)
      for (const manual of Object.values(model.manuals)) for (const chapter of flatten(manual.chapters)) {
        for (const file of chapterFiles(chapter)) {
          const filename = path.join(root, 'content', file)
          hash.update(`${file}:${existsSync(filename) ? stamp(filename) : 'missing'}\n`)
        }
      }
    } catch { /* 损坏的模型交给读取阶段报错 */ }
    return `model:${hash.digest('hex')}`
  }
  hash.update(`site:${readSiteConfig(root).version}\n`)
  try { hash.update(`theme:${readThemeSettings(root).version}\n`) } catch { hash.update('theme:missing\n') }
  const catalog = path.join(root, 'content/model')
  if (existsSync(catalog)) for (const name of readdirSync(catalog).sort()) hash.update(`catalog/${name}:${stamp(path.join(catalog, name))}\n`)
  for (const manual of discoverManuals(root)) hash.update(`${manual.source}:${stamp(path.join(root, manual.source))}\n`)
  return `legacy:${hash.digest('hex')}`
}

async function loadFormalModel(root) {
  const model = loadModel(root)
  const files = new Map()
  for (const [relative, content] of modelDocuments(model)) files.set(relative, content)
  return { model, files, revision: revisionOf(model, root), origin: 'model' }
}

async function loadWorkspaceModel(root) {
  const [{ readWorkspace }, { materializeManuals }, { buildModel }] = await Promise.all([
    import('../../../../scripts/runtime/model/workspace-read.mjs'),
    import('../../../../scripts/runtime/model/chapters.mjs'),
    import('../../../../scripts/runtime/model/build-model.mjs')
  ])
  const workspace = await readWorkspace({ root })
  const materialized = materializeManuals({ root, data: workspace.data, manuals: workspace.manuals })
  const built = buildModel({ root, siteConfig: workspace.siteConfig, theme: workspace.theme, data: workspace.data, manuals: workspace.manuals, materialized })
  return { model: built.model, files: built.files, revision: hashFiles(built.files), origin: 'legacy' }
}

function revisionOf(model, root) {
  const hash = createHash('sha256')
  for (const [relative, content] of [...modelDocuments(model)].sort(([left], [right]) => left.localeCompare(right))) hash.update(`${relative}\0${content}\n`)
  const files = new Set()
  for (const manual of Object.values(model.manuals)) for (const chapter of flatten(manual.chapters)) for (const file of chapterFiles(chapter)) files.add(file)
  for (const file of [...files].sort()) {
    const filename = path.join(root, 'content', file)
    hash.update(`${file}\0${existsSync(filename) ? readFileSync(filename) : ''}\n`)
  }
  return hash.digest('hex')
}

export function hashFiles(files) {
  const hash = createHash('sha256')
  for (const [relative, content] of [...files.entries()].sort(([left], [right]) => left.localeCompare(right))) hash.update(`${relative}\0${content}\n`)
  return hash.digest('hex')
}

function chapterFiles(chapter) {
  if (chapter.source) return [chapter.source]
  return (chapter.fragments ?? []).filter(fragment => fragment.kind === 'markdown').map(fragment => fragment.file)
}

export function flatten(items, result = []) {
  for (const item of items ?? []) {
    result.push(item)
    if (item.children?.length) flatten(item.children, result)
  }
  return result
}
