// 手动保存请求的内存补丁，不读写个人草稿。
import { readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { permission } from '../collaboration/auth.mjs'
import { fail } from '../collaboration/state.mjs'
import { chapterSourceFile, chapterDirectory, manualChapterPath, stableId } from '../../../shared/model/schema.mjs'
import { productDirectory, sharedManualDirectory } from '../../../shared/content/layout.mjs'
import { rewriteLinks } from '../../../shared/content/relative-links.mjs'
import { safePath } from '../../../shared/filesystem/resource-files.mjs'
const scopeId = scope => scope.split(':')[1]
const MAX_MARKDOWN = 2 * 1024 * 1024
export function initialPayload(scope) {
  if (scope === 'site') return { site: {}, theme: null, navigation: null, products: {} }
  if (scope.startsWith('manual:')) return { chapters: {} }
  return { blocks: null }
}

export function applyOperation(context) {
  const { operation } = context
  if (!operation || typeof operation !== 'object' || typeof operation.type !== 'string') fail('INVALID_SAVE', '保存变更格式不正确。')
  switch (operation.type) {
    case 'chapter.update':
    case 'chapter.meta':
      return applyChapterContent(context)
    case 'chapter.create':
    case 'chapter.duplicate':
    case 'chapter.move':
    case 'chapter.delete':
    case 'chapter.restore':
      return applyChapterTree(context)
    case 'asset.register':
      return registerAsset(context)
    case 'page.blocks':
      return setPageBlocks(context)
    case 'site.update':
      return updateSite(context)
    case 'category.update':
      return updateCategory(context)
    case 'product.update':
      return updateProduct(context)
    case 'manual.create':
      return createManual(context)
    case 'manual.translate':
      return translateManual(context)
    case 'product.create':
      return createProduct(context)
    default: fail('INVALID_SAVE', `不支持的保存变更类型：${operation.type}`)
  }
}

function applyChapterContent({ user, scope, payload, operation, model, files, root }) {
  const [kind, id] = scope.split(':')
  if (kind !== 'manual') fail('INVALID_SCOPE', '章节变更必须使用 manual:<id> 编辑范围。')
  if (operation.manualId !== id) fail('INVALID_SAVE', '章节变更与编辑范围不一致。')
  const manual = model.manuals[operation.manualId]
  if (!manual) fail('INVALID_SAVE', `手册不存在：${operation.manualId}`)
  const mergedChapter = flatten(mergedModel(model, files, scope, payload).manuals[operation.manualId]?.chapters ?? []).find(item => item.id === operation.chapterId)
  if (!mergedChapter) fail('INVALID_SAVE', `章节不存在：${operation.chapterId}`)
  const chapter = mergedChapter
  if (operation.type === 'chapter.update') {
    if (chapter.fragments) fail('CHAPTER_COMPOSED', '该章节由多个片段组合，暂不能整体覆盖。', 409)
    if (typeof operation.markdown !== 'string') fail('INVALID_SAVE', '章节正文必须是 Markdown 文本。')
    if (operation.markdown.length > MAX_MARKDOWN) fail('TOO_LARGE', '章节正文超过 2 MiB。', 413)
    payload.chapters[chapter.id] = { ...payload.chapters[chapter.id], markdown: operation.markdown }
    return
  }
  const patch = {}
  if (operation.title !== undefined) {
    if (typeof operation.title !== 'string' || !operation.title.trim() || operation.title.length > 200) fail('INVALID_SAVE', '章节标题不能为空且不能超过 200 字。')
    patch.title = operation.title.trim()
  }
  if (operation.hidden !== undefined) {
    if (typeof operation.hidden !== 'boolean') fail('INVALID_SAVE', '章节隐藏状态必须是布尔值。')
    patch.hidden = operation.hidden
  }
  if (operation.navigationTitle !== undefined) {
    if (typeof operation.navigationTitle !== 'string' || operation.navigationTitle.length > 200) fail('INVALID_SAVE', '左侧目录名称不能超过 200 字。')
    patch.navigationTitle = operation.navigationTitle.trim()
  }
  if (operation.navigationGroup !== undefined) {
    if (!['', 'product', 'sdk', 'protocol', 'mechanical', 'faq'].includes(operation.navigationGroup)) fail('INVALID_SAVE', '手册目录分组不支持。')
    patch.navigationGroup = operation.navigationGroup
  }
  if (operation.navigationLabels !== undefined) {
    const labels = operation.navigationLabels
    if (!labels || typeof labels !== 'object' || Array.isArray(labels) || Object.keys(labels).length > 500 || Object.entries(labels).some(([anchor, label]) => !anchor || anchor.length > 500 || typeof label !== 'string' || !label.trim() || label.length > 200)) fail('INVALID_SAVE', '本页目录名称必须是有效锚点与 200 字以内名称的对应表。')
    patch.navigationLabels = structuredClone(labels)
  }
  if (!Object.keys(patch).length) fail('INVALID_SAVE', '章节变更没有实际内容。')
  payload.chapters[chapter.id] = { ...payload.chapters[chapter.id], ...patch }
  return

}

function applyChapterTree({ user, scope, payload, operation, model, files, root }) {
  const [kind, id] = scope.split(':')
  if (kind !== 'manual') fail('INVALID_SCOPE', '章节树变更必须使用 manual:<id> 编辑范围。')
  if (operation.manualId !== id) fail('INVALID_SAVE', '章节树变更与编辑范围不一致。')
  const manual = model.manuals[id]
  if (!manual) fail('INVALID_SAVE', `手册不存在：${id}`)
  if (manual.kind === 'topic') fail('INVALID_SAVE', '专题资料只有一个固定页面，不支持章节树变更。')
  const merged = mergedModel(model, files, scope, payload)
  const mergedManual = merged.manuals[id]
  const flat = flatten(mergedManual.chapters)
  const target = operation.chapterId ? flat.find(item => item.id === operation.chapterId) : null
  if (operation.type === 'chapter.create') {
    if (!stableChapterId(operation.chapterId)) fail('INVALID_SAVE', '新章节标识不正确。')
    if (flat.some(item => item.id === operation.chapterId)) fail('INVALID_SAVE', '章节标识已存在。')
    const title = validTitle(operation.title)
    const parentId = operation.parentId ?? null
    if (parentId && !flat.some(item => item.id === parentId)) fail('INVALID_SAVE', '父章节不存在。')
    const siblings = parentId ? flat.find(item => item.id === parentId).children ?? [] : mergedManual.chapters
    const source = chapterSourceFile(manual, operation.chapterId)
    const markdown = typeof operation.markdown === 'string' && operation.markdown ? operation.markdown : manual.locale === 'en' ? `# ${title}\n\nWrite the chapter content here.\n` : `# ${title}\n\n## 产品介绍\n\n请在编辑器中填写产品介绍。\n`
    payload.chapters[operation.chapterId] = { create: true, title, parentId, order: siblings.length, source, markdown }
    return
  }
  if (operation.type === 'chapter.restore') {
    if (!payload.chapters[operation.chapterId]) fail('INVALID_SAVE', '没有可恢复的章节。')
    payload.chapters[operation.chapterId] = { ...payload.chapters[operation.chapterId], deleted: false }
    return
  }
  if (!target) fail('INVALID_SAVE', '章节不存在。')
  if (operation.type === 'chapter.duplicate') {
    if (!stableChapterId(operation.newChapterId)) fail('INVALID_SAVE', '复制后的章节标识不正确。')
    if (flat.some(item => item.id === operation.newChapterId)) fail('INVALID_SAVE', '章节标识已存在。')
    const { markdown } = chapterMarkdown({ model, files, root, manualId: id, chapterId: operation.chapterId, payload })
    const parentId = target.parentId ?? null
    const siblings = parentId ? flat.find(item => item.id === parentId).children ?? [] : mergedManual.chapters
    const title = validTitle(operation.title ?? `${target.title} 副本`)
    const source = chapterSourceFile(manual, operation.newChapterId)
    payload.chapters[operation.newChapterId] = { create: true, title, parentId, order: siblings.length, source, markdown, navigationGroup: target.navigationGroup ?? '', navigationTitle: target.navigationTitle ?? '', navigationLabels: structuredClone(target.navigationLabels ?? {}) }
    return
  }
  if (operation.type === 'chapter.move') {
    const parentId = operation.parentId === undefined ? (target.parentId ?? null) : operation.parentId
    if (parentId && !flat.some(item => item.id === parentId)) fail('INVALID_SAVE', '父章节不存在。')
    if (parentId && (parentId === target.id || descendants(target).has(parentId))) fail('INVALID_SAVE', '不能把章节移动到自身或子章节下。')
    const siblings = (parentId ? flat.find(item => item.id === parentId)?.children ?? [] : mergedManual.chapters).filter(item => item.id !== target.id)
    const index = Number.isInteger(operation.index) ? Math.max(0, Math.min(operation.index, siblings.length)) : siblings.length
    siblings.splice(index, 0, target)
    siblings.forEach((item, order) => { payload.chapters[item.id] = { ...payload.chapters[item.id], parentId, order } })
    if (parentId !== (target.parentId ?? null)) payload.chapters[target.id] = { ...payload.chapters[target.id], parentId }
    return
  }
  if (operation.type === 'chapter.delete') {
    if (target.id === 'index') fail('INVALID_SAVE', '首页章节不能删除，请先调整章节层级。')
    if ((target.children ?? []).length) fail('INVALID_SAVE', '请先移动或删除子章节。')
    payload.chapters[target.id] = { ...payload.chapters[target.id], deleted: true }
    return
  }
  return

}

function registerAsset({ user, scope, payload, operation, model, files, root }) {
  permission(user, 'write')
  const asset = operation.asset
  if (!asset || typeof asset !== 'object') fail('INVALID_SAVE', '资源格式不正确。')
  if (scope !== 'site' && !scope.startsWith('manual:')) fail('INVALID_SCOPE', '资源登记必须使用 site 或 manual:<id> 编辑范围。')
  if (asset.kind === 'site-image') {
    if (scope !== 'site') fail('INVALID_SAVE', '站点图片必须使用 site 编辑范围。')
    if (!/^site-image-[a-f0-9]{8}$/.test(asset.id ?? '')) fail('INVALID_SAVE', '资源标识不正确。')
    if (typeof asset.source !== 'string' || !asset.source.startsWith('content/model/site-assets/')) fail('INVALID_SAVE', '资源来源必须是上传目录。')
    if (typeof asset.value !== 'string' || !asset.value.startsWith('/site-assets/')) fail('INVALID_SAVE', '资源地址不正确。')
  } else {
    if (!/^asset-[a-f0-9]{8}$/.test(asset.id ?? '')) fail('INVALID_SAVE', '资源标识不正确。')
    if (typeof asset.source !== 'string' || !/^content\/.+\/[Aa]ssets\//.test(asset.source) || asset.source.includes('..')) fail('INVALID_SAVE', '章节资源来源不正确。')
    if (!['image', 'document', 'archive', 'model', 'text', 'video', 'other'].includes(asset.kind)) fail('INVALID_SAVE', '资源类型不支持。')
  }
  payload.assets = { ...(payload.assets ?? {}), [asset.id]: structuredClone(asset) }
  return

}

function setPageBlocks({ user, scope, payload, operation, model, files, root }) {
  const [kind, id] = scope.split(':')
  if (kind !== 'page') fail('INVALID_SCOPE', '页面区块变更必须使用 page:<id> 编辑范围。')
  if (operation.pageId !== id) fail('INVALID_SAVE', '页面变更与编辑范围不一致。')
  if (!Array.isArray(operation.blocks)) fail('INVALID_SAVE', '页面区块必须是数组。')
  assertPatchTargets(model, candidate => {
    const page = candidate.pages.pages.find(item => item.id === operation.pageId)
    if (!page) fail('INVALID_SAVE', `页面不存在：${operation.pageId}`)
    page.blocks = structuredClone(operation.blocks)
  })
  payload.blocks = structuredClone(operation.blocks)
  return

}

function updateSite({ user, scope, payload, operation, model, files, root }) {
  if (scope !== 'site') fail('INVALID_SCOPE', '站点设置必须使用 site 编辑范围。')
  permission(user, 'admin')
  const patch = operation.patch
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) fail('INVALID_SAVE', '站点设置格式不正确。')
  assertPatchTargets(model, candidate => Object.assign(candidate.site.site, structuredClone(patch)))
  payload.site = { ...payload.site, ...structuredClone(patch) }
  return

}

function updateCategory({ user, scope, payload, operation, model, files, root }) {
  if (scope !== 'site') fail('INVALID_SCOPE', '分类变更必须使用 site 编辑范围。')
  permission(user, 'write')
  if (!operation.categoryId) fail('INVALID_SAVE', '缺少分类标识。')
  const patch = operation.patch
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) fail('INVALID_SAVE', '分类变更格式不正确。')
  const allowed = ['name', 'description', 'order', 'status']
  for (const key of Object.keys(patch)) if (!allowed.includes(key)) fail('INVALID_SAVE', `分类不支持字段：${key}`)
  if (patch.name !== undefined && (typeof patch.name !== 'string' || !patch.name.trim() || patch.name.length > 40)) fail('INVALID_SAVE', '分类名称不能为空且不能超过 40 字。')
  if (patch.description !== undefined && (typeof patch.description !== 'string' || patch.description.length > 200)) fail('INVALID_SAVE', '分类描述不能超过 200 字。')
  if (patch.order !== undefined && (!Number.isInteger(patch.order) || patch.order < 0)) fail('INVALID_SAVE', '分类顺序必须是非负整数。')
  if (patch.status !== undefined && !['visible', 'hidden', 'archived'].includes(patch.status)) fail('INVALID_SAVE', '分类状态不支持。')
  assertPatchTargets(model, candidate => {
    const category = candidate.catalog.categories.find(item => item.id === operation.categoryId)
    if (!category) fail('INVALID_SAVE', `分类不存在：${operation.categoryId}`)
    Object.assign(category, structuredClone(patch))
  })
  payload.categories = { ...(payload.categories ?? {}), [operation.categoryId]: { ...(payload.categories?.[operation.categoryId] ?? {}), ...structuredClone(patch) } }
  return

}

function updateProduct({ user, scope, payload, operation, model, files, root }) {
  if (scope !== 'site') fail('INVALID_SCOPE', '产品卡片变更必须使用 site 编辑范围。')
  permission(user, 'write')
  if (!operation.productId) fail('INVALID_SAVE', '缺少产品标识。')
  const patch = operation.patch
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) fail('INVALID_SAVE', '产品卡片变更格式不正确。')
  const allowed = ['title', 'description', 'image', 'status', 'tags', 'categoryId', 'order', 'cardTitle', 'cardAction']
  for (const key of Object.keys(patch)) if (!allowed.includes(key)) fail('INVALID_SAVE', `产品卡片不支持字段：${key}`)
  if (patch.order !== undefined && (!Number.isInteger(patch.order) || patch.order < 0)) fail('INVALID_SAVE', '产品顺序必须是非负整数。')
  if (patch.title !== undefined && (typeof patch.title !== 'string' || !patch.title.trim() || patch.title.length > 180)) fail('INVALID_SAVE', '产品名称不能为空且不能超过 180 字。')
  if (patch.description !== undefined && (typeof patch.description !== 'string' || patch.description.length > 2000)) fail('INVALID_SAVE', '产品摘要不能超过 2000 字。')
  for (const key of ['cardTitle', 'cardAction']) if (patch[key] !== undefined && (typeof patch[key] !== 'string' || patch[key].length > 200)) fail('INVALID_SAVE', '卡片标题和按钮文字不能超过 200 字。')
  if (patch.status !== undefined && !['visible', 'hidden', 'archived', 'deleted'].includes(patch.status)) fail('INVALID_SAVE', '产品状态不支持。')
  if (patch.image !== undefined && typeof patch.image !== 'string') fail('INVALID_SAVE', '产品图片必须引用资源 ID。')
  if (patch.tags !== undefined) validateTags(patch.tags)
  if (patch.categoryId !== undefined && !model.catalog.categories.some(category => category.id === patch.categoryId)) fail('INVALID_SAVE', '产品分类不存在。')
  const next = { ...patch }
  if (patch.status === 'deleted') { next.deletedAt = Date.now(); next.deletedFrom = operation.productId }
  else if (patch.status !== undefined) { next.deletedAt = null; next.deletedFrom = null }
  const merged = mergedModel(model, files, scope, payload)
  const existing = merged.catalog.products.find(item => item.id === operation.productId)
  if (!existing) fail('INVALID_SAVE', `产品不存在：${operation.productId}`)
  payload.products = { ...(payload.products ?? {}), [operation.productId]: { ...(payload.products?.[operation.productId] ?? {}), ...structuredClone(next) } }
  return
  payload.products = { ...(payload.products ?? {}), [operation.productId]: { ...(payload.products?.[operation.productId] ?? {}), ...structuredClone(next) } }
  return

}

function createManual({ user, scope, payload, operation, model, files, root }) {
  if (scope !== 'site') fail('INVALID_SCOPE', '新增手册必须使用 site 编辑范围。')
  const manualId = operation.manualId
  const english = operation.locale === 'en'
  if (!stableChapterId(manualId)) fail('INVALID_SAVE', '手册标识必须为小写字母、数字和连字符。')
  const merged = mergedModel(model, files, scope, payload)
  if (merged.manuals[manualId] || merged.catalog.products.some(product => product.id === manualId)) fail('INVALID_SAVE', '手册标识已存在。')
  const title = validTitle(operation.title)
  const sourceDirectory = sharedManualDirectory(english ? 'en' : 'zh-CN', manualId)
  const source = `${sourceDirectory}/chapters/index.md`
  payload.createdManuals = { ...(payload.createdManuals ?? {}), [manualId]: { schemaVersion: 1, id: manualId, kind: 'software', title, navigationTitle: title, sourceDirectory, assetBase: sourceDirectory, ...(english ? { locale: 'en' } : {}), chapters: [{ id: 'index', title: english ? 'Introduction' : '手册介绍', path: `${english ? '/en' : ''}/products/${manualId}/index.html`, source, order: 0, hidden: false, children: [] }] } }
  payload.files = { ...(payload.files ?? {}), [`content/${source}`]: english ? `# ${title}\n\n## Introduction\n\nEnter the manual content here.\n` : `# ${title}\n\n## 手册介绍\n\n请填写手册正文。\n` }
  return

}

function translateManual({ user, scope, payload, operation, model, files, root }) {
  if (scope !== 'site') fail('INVALID_SCOPE', 'A translated manual must be created in the site save request.')
  const source = mergedModel(model, files, scope, payload).manuals[operation.sourceManualId]
  if (!source) fail('INVALID_SAVE', 'The source manual does not exist.')
  const id = operation.manualId
  if (!stableChapterId(id)) fail('INVALID_SAVE', 'The translated manual identifier is invalid.')
  const merged = mergedModel(model, files, scope, payload)
  if (merged.manuals[id] || Object.values(merged.manuals).some(manual => manual.locale === 'en' && manual.translationOf === source.id)) fail('INVALID_SAVE', 'An English translation already exists.')
  const product = source.productId ? merged.catalog.products.find(item => item.id === source.productId) : null
  const sourceDirectory = product ? productDirectory('en', product.categoryId, product.slug) : sharedManualDirectory('en', source.translationOf ?? source.id, source.kind)
  const names = { index: 'Product Overview and Quick Start', specifications: 'Specifications and Mechanical Resources', protocol: 'Communication Protocol', sdk: 'SDK and Secondary Development', software: 'Host Computer Software', faq: 'FAQ and Support' }
  const chapters = []
  const createTree = nodes => (nodes ?? []).filter(node => !node.deleted).map(node => {
    const title = names[node.id] ?? `Chapter ${chapters.length + 1}`
    const chapter = { id: node.id, title, ...(node.navigationGroup ? { navigationGroup: node.navigationGroup } : {}), path: `/en/products/${source.productId ?? source.id}/${node.id}.html`, source: `${sourceDirectory}/chapters/${node.id}.md`, order: node.order, hidden: !!node.hidden, children: [] }
    chapters.push(chapter)
    return { ...chapter, children: createTree(node.children) }
  })
  const translated = { schemaVersion: 1, id, kind: source.kind, locale: 'en', translationOf: source.id, title: product ? (names[source.id] ?? `${product.title.replace(/\s+.*$/, '')} Documentation`) : `${source.title.split(/\s+/)[0]} Documentation`, navigationTitle: product ? `${product.title.replace(/\s+.*$/, '')} User Manual` : `${source.title.split(/\s+/)[0]} Manual`, sourceDirectory, assetBase: sourceDirectory, chapters: createTree(source.chapters) }
  if (source.productId) translated.productId = source.productId
  for (const chapter of chapters) payload.files = { ...(payload.files ?? {}), [`content/${chapter.source}`]: `# ${chapter.title}\n\nPlease add the English translation for this section.\n` }
  payload.createdManuals = { ...(payload.createdManuals ?? {}), [id]: translated }
  return

}

function createProduct({ user, scope, payload, operation, model, files, root }) {
  if (scope !== 'site') fail('INVALID_SCOPE', '新增产品必须使用 site 编辑范围。')
  permission(user, 'write')
  const slug = operation.slug
  if (typeof slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug === 'shared') fail('INVALID_SAVE', '产品标识必须是小写字母、数字和连字符，且不能为 shared。')
  const title = validTitle(operation.title)
  if (mergedModel(model, files, scope, payload).catalog.products.some(product => product.slug === slug)) fail('INVALID_SAVE', '产品标识已存在。')
  const category = model.catalog.categories.find(item => item.id === operation.categoryId)
  if (!category) fail('INVALID_SAVE', '产品分类不存在。')
  const sourceManual = operation.copyFrom ? model.manuals[operation.copyFrom] : null
  if (operation.copyFrom && (!sourceManual || sourceManual.kind !== 'product')) fail('INVALID_SAVE', '复制来源产品不存在。')
  const sourceDirectory = productDirectory('zh-CN', category.id, slug)
  if (Object.values(model.manuals).some(manual => manual.sourceDirectory === sourceDirectory) || model.catalog.products.some(product => product.sourceDirectory === sourceDirectory)) fail('INVALID_SAVE', '产品目录已存在。')
  const filesPayload = {}
  let chapters = []
  if (sourceManual) {
    const sourceDir = chapterDirectory(sourceManual)
    const targetDir = `${sourceDirectory}/chapters`
    const copied = []
    const walk = (nodes, parentId) => {
      for (const [index, node] of [...nodes].entries()) {
        if (node.fragments?.length) continue
        copied.push({ ...node, parentId, order: index })
        walk(node.children ?? [], node.id)
      }
    }
    walk(sourceManual.chapters, null)
    for (const node of copied) {
      const source = `${targetDir}/${node.id}.md`
      const { markdown } = chapterMarkdown({ model, files, root, manualId: sourceManual.id, chapterId: node.id })
      const rewritten = rewriteLinks(markdown, { fromDir: sourceDir, toDir: targetDir }).text
      filesPayload[`content/${source}`] = rewritten
      chapters.push({ id: node.id, title: node.title, path: `/products/${slug}/${node.id}.html`, order: node.order, hidden: node.hidden, source, parentId: node.parentId, children: [] })
    }
  } else {
    const source = `${sourceDirectory}/chapters/index.md`
    filesPayload[`content/${source}`] = `# ${title}\n\n## 产品介绍\n\n请在编辑器中填写产品介绍。\n`
    chapters.push({ id: 'index', title: title, path: `/products/${slug}/index.html`, order: 0, hidden: false, source, parentId: null, children: [] })
  }
  const manual = {
    schemaVersion: 1,
    id: slug,
    kind: 'product',
    productId: slug,
    title,
    navigationTitle: title,
    sourceDirectory,
    assetBase: sourceDirectory,
    chapters: rebuildTree(chapters)
  }
  const sourceProduct = operation.copyFrom ? model.catalog.products.find(product => product.id === operation.copyFrom) : null
  const image = operation.image ?? sourceProduct?.image
  const product = {
    id: slug,
    slug,
    title,
    categoryId: category.id,
    description: typeof operation.description === 'string' ? operation.description : sourceProduct?.description ?? '',
    ...(image ? { image } : {}),
    tags: operation.tags !== undefined ? validateTags(operation.tags) : sourceProduct?.tags ?? [],
    sourceDirectory,
    status: 'visible',
    order: model.catalog.products.reduce((max, item) => Math.max(max, item.order ?? 0), 0) + 1
  }
  payload.products = { ...(payload.products ?? {}), [slug]: product }
  payload.createdManuals = { ...(payload.createdManuals ?? {}), [slug]: manual }
  payload.files = { ...(payload.files ?? {}), ...filesPayload }
  return

}

// 这里只检查目标存在性；完整合并结果由手动保存边界统一校验一次。
function assertPatchTargets(model, mutate) {
  mutate(structuredClone(model))
}

function flatten(items, result = []) {
  for (const item of items ?? []) {
    result.push(item)
    if (item.children?.length) flatten(item.children, result)
  }
  return result
}

function applyPatchAssets(model, assets = {}) {
  for (const [id, asset] of Object.entries(assets)) {
    const published = model.assets.assets[id]
    // 仅同源同版本可以继承正式登记中已补齐的图片元数据。
    const sameVersion = published && published.source === asset.source && published.kind === asset.kind && published.size === asset.size && (!asset.sha256 || published.sha256 === asset.sha256)
    model.assets.assets[id] = structuredClone(sameVersion ? { ...published, ...asset } : asset)
  }
}

// 将本次手动保存的内存补丁合并到最新正式模型。
export function mergePatchesIntoModel(model, baseFiles, patches) {
  const merged = structuredClone(model)
  const files = new Map(baseFiles ?? [])
  const applied = []
  // 先应用本次新增的手册定义，再合并其章节补丁。
  for (const requestPatch of [...patches].sort((left, right) => Number(right.scope === 'site') - Number(left.scope === 'site') || left.updated - right.updated)) {
    const scope = requestPatch.scope
    if (scope.startsWith('manual:')) {
      applyManualPatch(merged, files, scopeId(scope), requestPatch.payload)
      applyPatchAssets(merged, requestPatch.payload.assets)
      applied.push(scope)
      continue
    }
    if (scope.startsWith('page:')) {
      const page = merged.pages.pages.find(item => item.id === scopeId(scope))
      if (!page) continue
      if (requestPatch.payload.blocks) page.blocks = structuredClone(requestPatch.payload.blocks)
      applied.push(scope)
      continue
    }
    if (scope === 'site') {
      if (requestPatch.payload.site) Object.assign(merged.site.site, structuredClone(requestPatch.payload.site))
      if (requestPatch.payload.theme) merged.site.theme = structuredClone(requestPatch.payload.theme)
      if (requestPatch.payload.navigation) merged.site.navigation = structuredClone(requestPatch.payload.navigation)
      for (const [id, patch] of Object.entries(requestPatch.payload.products ?? {})) {
        const product = merged.catalog.products.find(item => item.id === id)
        if (product) Object.assign(product, structuredClone(patch))
        else if (patch && patch.id === id) merged.catalog.products.push(structuredClone(patch))
      }
      for (const [id, manual] of Object.entries(requestPatch.payload.createdManuals ?? {})) {
        if (!merged.manuals[id]) merged.manuals[id] = structuredClone(manual)
      }
      for (const [id, patch] of Object.entries(requestPatch.payload.categories ?? {})) {
        const category = merged.catalog.categories.find(item => item.id === id)
        if (category) Object.assign(category, structuredClone(patch))
      }
      for (const [relative, content] of Object.entries(requestPatch.payload.files ?? {})) files.set(relative, content)
      applyPatchAssets(merged, requestPatch.payload.assets)
      applied.push(scope)
    }
  }
  syncManualPages(merged)
  return { model: merged, files, applied }
}

function applyManualPatch(merged, files, manualId, payload) {
  const manual = merged.manuals[manualId]
  if (!manual) return
  const patches = payload.chapters ?? {}
  const nodes = new Map(flatten(manual.chapters).map(node => [node.id, { ...node, parentId: node.parentId ?? null }]))
  for (const [id, patch] of Object.entries(patches)) {
    if (!patch.create) continue
    const path = manualChapterPath(manual, id)
    nodes.set(id, { id, title: patch.title, path, order: patch.order ?? Number.MAX_SAFE_INTEGER, hidden: false, source: patch.source, parentId: patch.parentId ?? null, children: [] })
    if (patch.markdown !== undefined) files.set(`content/${patch.source}`, patch.markdown)
  }
  for (const [id, patch] of Object.entries(patches)) {
    const node = nodes.get(id)
    if (!node) continue
    if (patch.title !== undefined && !patch.create) node.title = patch.title
    if (patch.hidden !== undefined) node.hidden = patch.hidden
    for (const key of ['navigationTitle', 'navigationGroup', 'navigationLabels']) if (patch[key] !== undefined) node[key] = structuredClone(patch[key])
    if (patch.parentId !== undefined) node.parentId = patch.parentId
    if (patch.order !== undefined) node.order = patch.order
    if (patch.deleted !== undefined) node.deleted = patch.deleted
    if (patch.markdown !== undefined && node.source && !patch.create) files.set(`content/${node.source}`, patch.markdown)
  }
  const visible = [...nodes.values()].filter(node => !node.deleted)
  const children = new Map()
  const position = new Map(visible.map((node, index) => [node.id, index]))
  for (const node of visible) {
    const parentId = node.parentId && visible.some(parent => parent.id === node.parentId) ? node.parentId : null
    node.parentId = parentId
    const key = parentId ?? ''
    if (!children.has(key)) children.set(key, [])
    children.get(key).push(node)
  }
  for (const list of children.values()) list.sort((left, right) => (left.order ?? 0) - (right.order ?? 0) || (position.get(left.id) ?? 0) - (position.get(right.id) ?? 0))
  const build = parentId => (children.get(parentId ?? '') ?? []).map(node => ({ ...node, children: build(node.id) }))
  manual.chapters = build(null)
}

// 章节树变化后同步手册页面：新增章节建页，删除章节移除页面。
export function syncManualPages(model) {
  const expected = new Map()
  for (const manual of Object.values(model.manuals)) {
    for (const chapter of flatten(manual.chapters)) {
      const route = manualChapterPath(manual, chapter.id)
      expected.set(route, { manual, chapter })
    }
  }
  const pages = model.pages.pages
  for (let index = pages.length - 1; index >= 0; index--) {
    const page = pages[index]
    if (page.kind === 'manual' && !expected.has(page.path)) pages.splice(index, 1)
  }
  const existing = new Set(pages.map(page => page.path))
  for (const [route, { manual, chapter }] of expected) {
    if (existing.has(route)) {
      const page = pages.find(item => item.path === route)
      if (manual.locale === 'en' && page?.kind === 'generated') Object.assign(page, { kind: 'manual', title: manual.kind === 'product' ? `${manual.title} · ${chapter.title}` : chapter.title, manualId: manual.id, chapterId: chapter.id, locale: 'en', templateId: 'tpl-manual', blocks: [] })
      continue
    }
    pages.push({ id: stableId('page', route), kind: 'manual', title: manual.kind === 'product' ? `${manual.title} · ${chapter.title}` : chapter.title, path: route, manualId: manual.id, chapterId: chapter.id, templateId: 'tpl-manual', blocks: [] })
    existing.add(route)
  }
}

export function chapterMarkdown({ model, files, root, manualId, chapterId, payload }) {
  const merged = payload ? mergePatchesIntoModel(model, files, [{ scope: `manual:${manualId}`, payload, updated: 0 }]) : { model, files }
  const manual = merged.model.manuals[manualId]
  if (!manual) fail('INVALID_SAVE', `手册不存在：${manualId}`)
  const chapter = flatten(manual.chapters).find(item => item.id === chapterId)
  if (!chapter?.source) fail('INVALID_SAVE', `章节不存在：${chapterId}`)
  const relative = `content/${chapter.source}`
  if (merged.files?.has(relative)) return { chapter, markdown: merged.files.get(relative) }
  const filename = path.join(root, relative)
  return { chapter, markdown: readFileSync(filename, 'utf8') }
}

function mergedModel(model, files, scope, payload) {
  return mergePatchesIntoModel(model, files, [{ scope, payload, updated: 0 }]).model
}


function stableChapterId(value) {
  return typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && !/^chapter-[a-f0-9]{10}$/.test(value) && value.length <= 96
}

function validTitle(value) {
  if (typeof value !== 'string' || !value.trim()) fail('INVALID_SAVE', '名称不能为空。')
  const title = value.trim()
  if (title.length > 200) fail('INVALID_SAVE', '名称不能超过 200 字。')
  return title
}

function validateTags(value) {
  if (!Array.isArray(value) || value.length > 6) fail('INVALID_SAVE', '产品标签必须是不超过 6 个的数组。')
  const tags = value.map(tag => String(tag).trim()).filter(Boolean)
  if (tags.some(tag => tag.length > 40)) fail('INVALID_SAVE', '单个标签不能超过 40 字。')
  return tags
}

function descendants(node, result = new Set()) {
  for (const child of node.children ?? []) {
    result.add(child.id)
    descendants(child, result)
  }
  return result
}

function rebuildTree(flat) {
  const children = new Map()
  for (const node of flat) {
    const key = node.parentId ?? ''
    if (!children.has(key)) children.set(key, [])
    children.get(key).push(node)
  }
  for (const list of children.values()) list.sort((left, right) => (left.order ?? 0) - (right.order ?? 0))
  const build = parentId => (children.get(parentId ?? '') ?? []).map(node => ({ id: node.id, title: node.title, path: node.path, order: node.order, hidden: node.hidden, source: node.source, children: build(node.id) }))
  return build(null)
}
