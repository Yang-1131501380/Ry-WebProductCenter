import { createHash, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { safePath } from '../../../shared/filesystem/resource-files.mjs'
import { modelDocuments } from '../../../shared/model/model-io.mjs'
import { validateModel } from '../../../shared/model/validate.mjs'
import { SiteOutputError, updateSiteOutput } from '../../../site/build/site-output.mjs'
import { atomic, fail } from '../collaboration/state.mjs'
import { assertSaveTarget } from './leases.mjs'
import { applyOperation, initialPayload, mergePatchesIntoModel } from './patches.mjs'
import { loadEditorModel, flatten, resetEditorModelCache } from './model-source.mjs'
import { compatibilityFiles } from './compatibility.mjs'
import { deliveryFile, readDeliveryPolicy, registerDeliveredAssets } from '../../../site/build/resource-delivery.mjs'
import { pendingUpload, forgetUpload } from './pending-uploads.mjs'

export function formalRevision(root, loaded, target) {
  const [kind, id] = target.split(':')
  if (kind !== 'chapter' && kind !== 'manual') return loaded.revision
  const [manualId, chapterId] = id.split('/')
  const manual = loaded.model.manuals[manualId]
  const nodes = flatten(manual?.chapters)
  const chapter = chapterId && nodes.find(node => node.id === chapterId)
  if (!manual || (chapterId && !chapter)) fail('NOT_FOUND', '编辑范围不存在。', 404)
  const { chapters, ...metadata } = manual
  const serial = chapter ? { ...chapter, children: undefined } : chapters
  const hash = createHash('sha256').update(JSON.stringify([metadata, serial]))
  for (const node of chapter ? [chapter] : nodes) {
    for (const source of [node.source, ...(node.fragments ?? []).filter(part => part.kind === 'markdown').map(part => part.file)].filter(Boolean)) {
      const relative = `content/${source}`
      hash.update(`\0${relative}\0`).update(loaded.origin === 'legacy' && loaded.files.has(relative) ? loaded.files.get(relative) : readFileSync(safePath(root, relative)))
    }
  }
  return hash.digest('hex')
}

// 全部文件先准备完成；替换出错时按逆序恢复，原字节不经重新序列化。
export function writeFormalFiles(root, changes) {
  const items = []
  let retainBackups = false
  try {
    for (const [relative, bytes] of changes) {
      if (!relative.startsWith('content/')) throw new Error(`正式保存路径超出范围：${relative}`)
      const target = safePath(root, relative, { optional: true })
      const hadFile = existsSync(target)
      const original = hadFile ? readFileSync(target) : null
      if (original?.equals(Buffer.from(bytes))) continue
      mkdirSync(path.dirname(target), { recursive: true })
      const temporary = `${target}.${randomUUID()}`
      const item = { target, next: `${temporary}.new`, backup: `${temporary}.bak`, hadFile, installed: false }
      items.push(item)
      writeFileSync(item.next, bytes, { flag: 'wx' })
      if (hadFile) writeFileSync(item.backup, original, { flag: 'wx' })
    }
    try {
      for (const item of items) { renameSync(item.next, item.target); item.installed = true }
    } catch (error) {
      const restoreErrors = []
      for (const item of items.reverse().filter(item => item.installed)) {
        try { if (item.hadFile) renameSync(item.backup, item.target); else rmSync(item.target) }
        catch (restoreError) { restoreErrors.push(restoreError) }
      }
      if (restoreErrors.length) { retainBackups = true; throw new AggregateError([error, ...restoreErrors], '无法完整回滚正式文件，已保留恢复副本。') }
      throw error
    }
  } finally {
    for (const item of items) for (const filename of [item.next, ...(retainBackups ? [] : [item.backup])]) {
      try { rmSync(filename, { force: true }) } catch (error) { console.warn('临时文件未清理：', filename, error.code) }
    }
  }
  return items.length
}

function validateSaveInput(scope, input) {
  if (!/^(?:site|(?:manual|page):[a-z0-9]+(?:-[a-z0-9]+)*)$/.test(scope) || !/^[a-f0-9]{64}$/.test(input?.baseRevision ?? '')) fail('INVALID_SAVE', '需要有效的编辑范围与正式基线修订。')
  if (!Array.isArray(input.operations) || !input.operations.length || input.operations.length > 200) fail('INVALID_SAVE', '每次保存应包含 1 至 200 项变更。')
}

// 在工作区锁和身份原子检查内准备正式变更，兼容整本仅从章节重建。
function prepareFormalChanges({ root, user, scope, input, authority }, loaded) {
  assertSaveTarget(user, scope, input, authority)
  if (loaded.origin !== 'model') fail('MODEL_REQUIRED', '请先将资料迁移到正式模型。', 409)
  if (formalRevision(root, loaded, authority.target) !== input.baseRevision) fail('FORMAL_CONFLICT', '本编辑范围的正式内容已更新；未写入，请重新载入后合并修改。', 409)
  const payload = initialPayload(scope)
  const uploads = []
  for (const operation of input.operations) {
    applyOperation({ user, scope, payload, operation, model: loaded.model, files: loaded.files, root })
    if (operation.type === 'asset.register') uploads.push(pendingUpload(user, authority, operation.asset.id))
  }
  const { model, files } = mergePatchesIntoModel(loaded.model, loaded.files, [{ scope, payload }])
  const issues = validateModel(model)
  if (issues.length) fail('INVALID_SAVE', `正式模型校验失败：${issues[0].path}：${issues[0].message}`)
  const changes = new Map([...files].filter(([name, value]) => !loaded.files.has(name) || value !== loaded.files.get(name)))
  for (const [name, content] of modelDocuments(model)) if (loaded.files.get(name) !== content) changes.set(name, content)
  const manualIds = scope.startsWith('manual:') ? [scope.slice(7)] : Object.keys(payload.createdManuals ?? {})
  for (const [name, content] of compatibilityFiles(model, files, root, manualIds)) changes.set(name, content)
  for (const upload of uploads) {
    const target = safePath(root, upload.asset.source, { optional: true })
    if (existsSync(target) && !upload.bytes.equals(readFileSync(target))) fail('ASSET_CONFLICT', '同名资源内容不同，未覆盖原文件。', 409)
    changes.set(upload.asset.source, upload.bytes)
  }
  if (uploads.length) changes.set(deliveryFile, JSON.stringify(registerDeliveredAssets(readDeliveryPolicy({ root }), uploads.map(upload => upload.asset)), null, 2) + '\n')
  return { changes, uploads }
}

function persistFormalChanges(context, loaded) {
  const { root, user, scope, input, authority } = context
  const { changes, uploads } = prepareFormalChanges(context, loaded)
  assertSaveTarget(user, scope, input, authority)
  const count = writeFormalFiles(root, changes)
  resetEditorModelCache()
  for (const upload of uploads) forgetUpload(upload)
  return { filesSaved: true, files: count }
}

export async function saveFormal({ root, user, scope, input, authority }) {
  validateSaveInput(scope, input)
  let saved
  try {
    await updateSiteOutput(root, async () => {
      const loaded = await loadEditorModel({ root, refresh: true })
      saved = atomic(() => {
        return persistFormalChanges({ root, user, scope, input, authority }, loaded)
      }, { readOnly: true })
    })
  } catch (error) {
    if (!saved || !(error instanceof SiteOutputError)) throw error
    console.error(error)
    return { ...saved, build: 'failed', message: error.message }
  }
  return { ...saved, build: 'ready' }
}
