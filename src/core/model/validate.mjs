// 正式内容模型校验：结构、稳定 ID、嵌套关系与引用完整性。
// 只做纯数据校验；文件是否存在由迁移与接口层另行检查。
import {
  SCHEMA_VERSION, isStableId, BLOCK_TYPES, CONTAINER_BLOCK_TYPES, LEAF_BLOCK_TYPES,
  BODY_SLOT, MAX_BLOCK_DEPTH, PAGE_KINDS, MANUAL_KINDS, NAV_TARGET_KINDS, STATUSES,
  ASSET_KINDS, STYLE_KEYS, RESPONSIVE_KEYS, BREAKPOINT_KEYS, STYLE_FIELDS, styleValueError,
  chapterSourceFile, chapterDirectory, manualChapterPath, manualIndexPath
} from './schema.mjs'
import { isProductDirectory } from '../content/layout.mjs'
import { layoutIssues } from '../theme/layout.mjs'

export class ModelValidationError extends Error {
  constructor(issues) {
    const first = issues[0]
    super(`内容模型校验失败（${issues.length} 项）：${first.path}：${first.message}`)
    this.name = 'ModelValidationError'
    this.issues = issues
  }
}

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const isText = value => typeof value === 'string' && value.trim().length > 0
const isNumber = value => typeof value === 'number' && Number.isFinite(value)

export function validateModel(model, { files } = {}) {
  const issues = []
  const issue = (path, message, code = 'INVALID') => issues.push({ code, path, message })
  const seen = { pages: new Map(), templates: new Map(), blocks: new Map(), chapters: new Map(), assets: new Map(), categories: new Map(), products: new Map(), manuals: new Map(), paths: new Map() }
  const claim = (bucket, id, path) => {
    if (!isStableId(id)) return issue(`${path}.id`, '稳定标识必须为小写字母、数字和连字符。', 'INVALID_ID')
    if (seen[bucket].has(id)) return issue(`${path}.id`, `标识重复：${id}`, 'DUPLICATE_ID')
    seen[bucket].set(id, path)
  }
  const fileExists = relative => !files || files.has(relative) || files.has(`content/${relative}`)
  const flatten = items => flattenChapters(items)

  if (!isObject(model)) { issue('model', '内容模型必须是对象。', 'INVALID_MODEL'); return issues }
  const { site, pages, catalog, assets, manuals } = model

  const version = (value, path) => {
    if (!isObject(value) || value.schemaVersion !== SCHEMA_VERSION) issue(`${path}.schemaVersion`, `文档版本必须为 ${SCHEMA_VERSION}。`, 'SCHEMA_VERSION')
  }

  // ---- Site / Theme / Navigation ----
  if (!isObject(site)) issue('site', '缺少站点文档。', 'MISSING_DOCUMENT')
  else {
    version(site, 'site')
    if (!isObject(site.site)) issue('site.site', '缺少站点信息。', 'MISSING_FIELD')
    else {
      if (site.site.id !== 'site') issue('site.site.id', '站点稳定 ID 必须为 site。', 'INVALID_ID')
      for (const key of ['title', 'description']) if (!isText(site.site[key])) issue(`site.site.${key}`, '站点信息不能为空。', 'MISSING_FIELD')
      const allowed = new Set(['id', 'title', 'description', 'logo', 'icp', 'footer', 'github', 'tocTitle', 'contactLabel', 'address', 'phone', 'email'])
      for (const key of Object.keys(site.site)) if (!allowed.has(key)) issue(`site.site.${key}`, '站点信息包含未知字段。', 'UNKNOWN_FIELD')
    }
    if (!isObject(site.theme)) issue('site.theme', '缺少主题文档。', 'MISSING_FIELD')
    else {
      if (site.theme.id !== 'theme') issue('site.theme.id', '主题稳定 ID 必须为 theme。', 'INVALID_ID')
      if (!isObject(site.theme.colors)) issue('site.theme.colors', '缺少颜色主题。', 'MISSING_FIELD')
      if (!isObject(site.theme.appearance)) issue('site.theme.appearance', '缺少排版设置。', 'MISSING_FIELD')
      for (const problem of layoutIssues(site.theme.layout)) issue(`site.theme.layout${problem.key ? `.${problem.key}` : ''}`, problem.message, problem.code)
    }
    validateNavigation(site.navigation, issue)
  }

  // ---- Assets ----
  if (!isObject(assets)) issue('assets', '缺少资源登记文档。', 'MISSING_DOCUMENT')
  else {
    version(assets, 'assets')
    if (!isObject(assets.assets)) issue('assets.assets', '资源登记必须是对象。', 'INVALID_VALUE')
    else for (const [id, asset] of Object.entries(assets.assets)) {
      const path = `assets.assets.${id}`
      claim('assets', id, path)
      if (!isObject(asset)) { issue(path, '资源必须是对象。', 'INVALID_VALUE'); continue }
      const fields = new Set(['id', 'kind', 'source', 'filename', 'size', 'sha256', 'productId', 'manualId', 'locale', 'preview', 'image', 'language', 'value'])
      for (const key of Object.keys(asset)) if (!fields.has(key)) issue(`${path}.${key}`, '资源包含未知字段。', 'UNKNOWN_FIELD')
      if (asset.id !== id) issue(`${path}.id`, '资源 ID 与登记键不一致。', 'INVALID_ID')
      if (!ASSET_KINDS.includes(asset.kind)) issue(`${path}.kind`, '资源类型不支持。', 'INVALID_VALUE')
      if (typeof asset.source !== 'string' || !asset.source || asset.source.includes('\\') || asset.source.split('/').some(segment => !segment || segment === '.' || segment === '..')) issue(`${path}.source`, '资源路径不正确。', 'INVALID_VALUE')
      if (asset.sha256 !== undefined && !/^[a-f0-9]{64}$/.test(asset.sha256)) issue(`${path}.sha256`, '资源哈希格式错误。', 'INVALID_VALUE')
      if (asset.size !== undefined && (!Number.isInteger(asset.size) || asset.size < 0)) issue(`${path}.size`, '资源大小必须是非负整数。', 'INVALID_VALUE')
      if (asset.image !== undefined && (!isObject(asset.image) || !Number.isInteger(asset.image.width) || !Number.isInteger(asset.image.height) || asset.image.width <= 0 || asset.image.height <= 0)) issue(`${path}.image`, '图片尺寸格式不正确。', 'INVALID_VALUE')
      if (asset.preview !== undefined && (typeof asset.preview !== 'string' || !asset.preview.startsWith('/'))) issue(`${path}.preview`, '预览地址不正确。', 'INVALID_VALUE')
    }
  }

  // ---- Catalog ----
  if (!isObject(catalog)) issue('catalog', '缺少分类与产品文档。', 'MISSING_DOCUMENT')
  else {
    version(catalog, 'catalog')
    if (!Array.isArray(catalog.categories)) issue('catalog.categories', '分类必须是数组。', 'INVALID_VALUE')
    else catalog.categories.forEach((category, index) => {
      const path = `catalog.categories[${index}]`
      if (!isObject(category)) { issue(path, '分类必须是对象。', 'INVALID_VALUE'); return }
      claim('categories', category.id, path)
      if (!isText(category.name)) issue(`${path}.name`, '分类名称不能为空。', 'MISSING_FIELD')
      if (!isText(category.folder) || /[\\/:\u0000-\u001f]/.test(category.folder)) issue(`${path}.folder`, '分类目录名不合法。', 'INVALID_VALUE')
      if (category.status !== undefined && !STATUSES.includes(category.status)) issue(`${path}.status`, '分类状态不支持。', 'INVALID_VALUE')
      if (category.order !== undefined && (!Number.isInteger(category.order) || category.order < 0)) issue(`${path}.order`, '顺序必须是非负整数。', 'INVALID_VALUE')
      if (category.image !== undefined && category.image !== '') checkAssetRef(category.image, `${path}.image`, issue)
    })
    if (!Array.isArray(catalog.products)) issue('catalog.products', '产品必须是数组。', 'INVALID_VALUE')
    else {
      const sources = new Set()
      catalog.products.forEach((product, index) => {
        const path = `catalog.products[${index}]`
        if (!isObject(product)) { issue(path, '产品必须是对象。', 'INVALID_VALUE'); return }
        claim('products', product.id, path)
        if (!isStableId(product.slug)) issue(`${path}.slug`, '产品 slug 必须是稳定标识。', 'INVALID_ID')
        if (product.id !== product.slug) issue(`${path}.id`, '产品稳定 ID 必须与 slug 相同。', 'INVALID_ID')
        for (const key of ['cardTitle', 'cardAction']) if (product[key] !== undefined && (typeof product[key] !== 'string' || product[key].length > 200)) issue(`${path}.${key}`, '卡片文字必须为不超过 200 字的文本。', 'INVALID_VALUE')
        if (!isText(product.title)) issue(`${path}.title`, '产品名称不能为空。', 'MISSING_FIELD')
        if (!seen.categories.has(product.categoryId)) issue(`${path}.categoryId`, '产品必须属于有效分类。', 'MISSING_REF')
        if (!STATUSES.includes(product.status)) issue(`${path}.status`, '产品状态不支持。', 'INVALID_VALUE')
        if (product.status === 'deleted' && (!isNumber(product.deletedAt) || !isStableId(product.deletedFrom))) issue(`${path}.deletedAt`, '软删除必须记录删除时间与来源。', 'MISSING_FIELD')
        if (product.order !== undefined && (!Number.isInteger(product.order) || product.order < 0)) issue(`${path}.order`, '顺序必须是非负整数。', 'INVALID_VALUE')
        if (typeof product.sourceDirectory === 'string' && ((!product.sourceDirectory.startsWith('Products/') && !isProductDirectory(product.sourceDirectory)) || product.sourceDirectory.split('/').some(segment => !segment || segment === '.' || segment === '..' || /[\\:\u0000-\u001f]/.test(segment)))) issue(`${path}.sourceDirectory`, '产品来源目录不正确。', 'INVALID_VALUE')
        else if (typeof product.sourceDirectory === 'string') {
          const key = product.sourceDirectory.toLowerCase()
          if (sources.has(key)) issue(`${path}.sourceDirectory`, '产品来源目录重复。', 'DUPLICATE_PATH')
          sources.add(key)
        }
        if (product.softwareSourceIds !== undefined && (!Array.isArray(product.softwareSourceIds) || product.softwareSourceIds.some(id => !isStableId(id)))) issue(`${path}.softwareSourceIds`, '上位机来源标识格式错误。', 'INVALID_ID')
        if (product.image !== undefined && product.image !== '') checkAssetRef(product.image, `${path}.image`)
      })
    }
  }

  // ---- Manuals / Chapters ----
  if (!isObject(manuals)) issue('manuals', '缺少手册文档集合。', 'MISSING_DOCUMENT')
  else for (const [id, manual] of Object.entries(manuals)) {
    const path = `manuals.${id}`
    claim('manuals', id, path)
    if (!isObject(manual)) { issue(path, '手册必须是对象。', 'INVALID_VALUE'); continue }
    const fields = new Set(['schemaVersion', 'id', 'kind', 'title', 'sourceDirectory', 'assetBase', 'chapters', 'productId', 'navigationTitle', 'hiddenAnchors', 'locale', 'translationOf'])
    for (const key of Object.keys(manual)) if (!fields.has(key)) issue(`${path}.${key}`, '手册包含未知字段。', 'UNKNOWN_FIELD')
    version(manual, path)
    if (manual.id !== id) issue(`${path}.id`, '手册 ID 与登记键不一致。', 'INVALID_ID')
    if (!MANUAL_KINDS.includes(manual.kind)) issue(`${path}.kind`, '手册类型不支持。', 'INVALID_VALUE')
    if (!isText(manual.title)) issue(`${path}.title`, '手册标题不能为空。', 'MISSING_FIELD')
    if (manual.kind === 'product' && !isStableId(manual.productId)) issue(`${path}.productId`, '产品手册必须关联产品。', 'MISSING_REF')
    if (manual.productId && !seen.products.has(manual.productId)) issue(`${path}.productId`, '关联产品不存在。', 'MISSING_REF')
    if (typeof manual.assetBase !== 'string' || !manual.assetBase || manual.assetBase.includes('\\') || manual.assetBase.split('/').some(segment => segment === '..')) issue(`${path}.assetBase`, '资源基准目录不正确。', 'INVALID_VALUE')
    if (manual.navigationTitle !== undefined && !isText(manual.navigationTitle)) issue(`${path}.navigationTitle`, '导航标题不能为空。', 'INVALID_VALUE')
    if (!Array.isArray(manual.chapters) || !manual.chapters.length) issue(`${path}.chapters`, '手册至少需要一个章节。', 'MISSING_FIELD')
    else validateChapters(manual, path)
    if (manual.hiddenAnchors !== undefined && (!Array.isArray(manual.hiddenAnchors) || manual.hiddenAnchors.some(anchor => typeof anchor !== 'string'))) issue(`${path}.hiddenAnchors`, '隐藏标题必须是字符串数组。', 'INVALID_VALUE')
  }
  for (const [id, manual] of Object.entries(manuals ?? {})) {
    if (!isObject(manual) || !Array.isArray(manual.chapters)) continue
    const manualPaths = new Set()
    for (const chapter of flatten(manual.chapters)) {
      if (!isObject(chapter) || !isStableId(chapter.id)) continue
      const expected = manualChapterPath(manual, chapter.id)
      if (chapter.path !== expected) issue(`manuals.${id}.chapters.${chapter.id}.path`, `章节地址应为 ${expected}。`, 'INVALID_VALUE')
      if (manualPaths.has(chapter.path)) issue(`manuals.${id}.chapters.${chapter.id}.path`, `章节地址重复：${chapter.path}`, 'DUPLICATE_PATH')
      manualPaths.add(chapter.path)
      if (chapter.id === 'index' && chapter.path !== manualIndexPath(manual)) issue(`manuals.${id}.chapters.${chapter.id}.path`, '首页章节地址不正确。', 'INVALID_VALUE')
    }
  }

  // ---- Pages / Templates ----
  // 页面可以按任意顺序引用重定向目标，先收集全部页面标识再做存在性校验。
  const declaredPages = isObject(pages) && Array.isArray(pages.pages)
    ? new Set(pages.pages.filter(page => isObject(page) && isStableId(page.id)).map(page => page.id))
    : new Set()
  if (!isObject(pages)) issue('pages', '缺少页面文档。', 'MISSING_DOCUMENT')
  else {
    version(pages, 'pages')
    if (!Array.isArray(pages.templates)) issue('pages.templates', '模板必须是数组。', 'INVALID_VALUE')
    else pages.templates.forEach((template, index) => validatePageLike(template, `pages.templates[${index}]`, true))
    if (!Array.isArray(pages.pages)) issue('pages.pages', '页面必须是数组。', 'INVALID_VALUE')
    else pages.pages.forEach((page, index) => validatePageLike(page, `pages.pages[${index}]`, false))
  }

  // 导航的站内目标必须在页面存在之后才能校验。
  if (isObject(site?.navigation?.areas)) {
    const check = (items, path) => items.forEach((item, index) => {
      if (!isObject(item)) return
      if (item.target?.kind === 'page' && !seen.pages.has(item.target.pageId)) issue(`${path}[${index}].target.pageId`, '导航目标页面不存在。', 'MISSING_REF')
      if (item.target?.kind === 'category-menu' && !seen.categories.has(item.target.categoryId)) issue(`${path}[${index}].target.categoryId`, '导航目标分类不存在。', 'MISSING_REF')
      if (Array.isArray(item.children)) check(item.children, `${path}[${index}].children`)
    })
    for (const [area, items] of Object.entries(site.navigation.areas)) if (Array.isArray(items)) check(items, `site.navigation.areas.${area}`)
  }

  return issues

  // ---- helpers ----
  function checkAssetRef(value, path) {
    if (!isStableId(value)) issue(path, '图片必须引用稳定资源 ID。', 'INVALID_ID')
    else if (!seen.assets.has(value)) issue(path, '图片资源不存在。', 'MISSING_REF')
  }

  function validatePageLike(entry, path, isTemplate) {
    if (!isObject(entry)) { issue(path, '页面或模板必须是对象。', 'INVALID_VALUE'); return }
    claim(isTemplate ? 'templates' : 'pages', entry.id, path)
    if (!isText(entry.title)) issue(`${path}.title`, '页面标题不能为空。', 'MISSING_FIELD')
    const kind = isTemplate ? entry.kind : entry.kind
    if (!Array.isArray(entry.blocks)) issue(`${path}.blocks`, '区块必须是数组。', 'INVALID_VALUE')
    else validateBlocks(entry.blocks, path, isTemplate, kind)
    if (isTemplate) {
      if (!['home', 'category', 'manual', 'download'].includes(kind)) issue(`${path}.kind`, '模板类型不支持。', 'INVALID_VALUE')
      return
    }
    if (!PAGE_KINDS.includes(entry.kind)) issue(`${path}.kind`, '页面类型不支持。', 'INVALID_VALUE')
    if (typeof entry.path !== 'string' || !entry.path.startsWith('/')) issue(`${path}.path`, '页面地址必须以 / 开头。', 'INVALID_VALUE')
    else if (seen.paths.has(entry.path)) issue(`${path}.path`, `页面地址重复：${entry.path}`, 'DUPLICATE_PATH')
    else seen.paths.set(entry.path, entry.id)
    if (entry.kind !== 'redirect' && !seen.templates.has(entry.templateId)) issue(`${path}.templateId`, '页面模板不存在。', 'MISSING_REF')
    if (entry.kind === 'category' && !seen.categories.has(entry.categoryId)) issue(`${path}.categoryId`, '分类页面必须关联有效分类。', 'MISSING_REF')
    if (entry.kind === 'manual' && !seen.manuals.has(entry.manualId)) issue(`${path}.manualId`, '手册页面必须关联有效手册。', 'MISSING_REF')
    if (entry.kind === 'redirect') {
      if (!isStableId(entry.targetPageId) || (!seen.pages.has(entry.targetPageId) && !declaredPages.has(entry.targetPageId))) issue(`${path}.targetPageId`, '重定向页面必须指向有效页面。', 'MISSING_REF')
      if (entry.redirectId !== undefined && !isStableId(entry.redirectId)) issue(`${path}.redirectId`, '重定向标识不正确。', 'INVALID_ID')
      if (entry.preserveHash !== undefined && typeof entry.preserveHash !== 'boolean') issue(`${path}.preserveHash`, '保留锚点必须是布尔值。', 'INVALID_VALUE')
      if (entry.anchorTargets !== undefined) {
        if (!isObject(entry.anchorTargets)) issue(`${path}.anchorTargets`, '锚点目标必须是对象。', 'INVALID_VALUE')
        else for (const [anchor, target] of Object.entries(entry.anchorTargets)) {
          if (!anchor.trim()) issue(`${path}.anchorTargets`, '锚点名称不能为空。', 'INVALID_VALUE')
          if (typeof target !== 'string' || !target.startsWith('/') || target.startsWith('//')) issue(`${path}.anchorTargets.${anchor}`, '锚点目标必须是站内绝对路径。', 'INVALID_VALUE')
        }
      }
      if (Array.isArray(entry.blocks) && entry.blocks.length) issue(`${path}.blocks`, '重定向页面不能包含区块。', 'INVALID_VALUE')
    }
    if (entry.kind === 'generated' && typeof entry.generator !== 'string') issue(`${path}.generator`, '生成页面必须声明生成器。', 'MISSING_FIELD')
  }

  function validateBlocks(blocks, path, isTemplate, templateKind) {
    const slots = []
    const visit = (items, base, depth) => {
      if (!Array.isArray(items)) { issue(base, '子区块必须是数组。', 'INVALID_VALUE'); return }
      if (depth > MAX_BLOCK_DEPTH) { issue(base, `区块嵌套不能超过 ${MAX_BLOCK_DEPTH} 层。`, 'INVALID_VALUE'); return }
      items.forEach((block, index) => {
        const blockPath = `${base}[${index}]`
        if (!isObject(block)) { issue(blockPath, '区块必须是对象。', 'INVALID_VALUE'); return }
        claim('blocks', block.id, blockPath)
        if (!BLOCK_TYPES.includes(block.type)) { issue(`${blockPath}.type`, '区块类型不支持。', 'INVALID_VALUE'); return }
        if (block.type === BODY_SLOT) slots.push(blockPath)
        if (LEAF_BLOCK_TYPES.includes(block.type) && Array.isArray(block.children) && block.children.length) issue(`${blockPath}.children`, '叶子区块不能包含子区块。', 'INVALID_VALUE')
        if (block.type === 'row' && Array.isArray(block.children) && block.children.some(child => child?.type !== 'column')) issue(`${blockPath}.children`, '行列区块只能包含列。', 'INVALID_VALUE')
        if (block.type === 'column' && depth === 0) issue(`${blockPath}.type`, '列只能放在行列区块内。', 'INVALID_VALUE')
        if (Array.isArray(block.children) && block.children.length && !CONTAINER_BLOCK_TYPES.includes(block.type)) issue(`${blockPath}.children`, '该区块类型不能包含子区块。', 'INVALID_VALUE')
        validateStyle(block.styles, `${blockPath}.styles`)
        if (block.responsive !== undefined) {
          if (!isObject(block.responsive)) issue(`${blockPath}.responsive`, '响应式覆盖必须是对象。', 'INVALID_VALUE')
          else for (const [breakpoint, overrides] of Object.entries(block.responsive)) {
            if (!BREAKPOINT_KEYS.includes(breakpoint)) issue(`${blockPath}.responsive.${breakpoint}`, '断点固定为手机、平板和桌面。', 'INVALID_VALUE')
            else if (!isObject(overrides)) issue(`${blockPath}.responsive.${breakpoint}`, '断点覆盖必须是对象。', 'INVALID_VALUE')
            else for (const [key, value] of Object.entries(overrides)) {
              if (!RESPONSIVE_KEYS.includes(key)) issue(`${blockPath}.responsive.${breakpoint}.${key}`, '响应式字段不允许。', 'UNKNOWN_FIELD')
              else { const error = styleValueError(key, value); if (error) issue(`${blockPath}.responsive.${breakpoint}.${key}`, error, 'INVALID_VALUE') }
            }
          }
        }
        if (block.type === 'image' && block.props?.assetId !== undefined) checkAssetRef(block.props.assetId, `${blockPath}.props.assetId`)
        if (block.type === 'hero' && block.props?.imageAssetId !== undefined) checkAssetRef(block.props.imageAssetId, `${blockPath}.props.imageAssetId`)
        if (block.type === 'button' && block.props?.target !== undefined && !NAV_TARGET_KINDS.includes(block.props.target)) issue(`${blockPath}.props.target`, '按钮目标类型不正确。', 'INVALID_VALUE')
        if (block.type === 'raw' && typeof block.props?.html !== 'string') issue(`${blockPath}.props.html`, '原文块必须保留原始内容。', 'MISSING_FIELD')
        if (block.type === 'container' && block.props?.loop === true) issue(`${blockPath}.props.loop`, '不允许循环嵌套。', 'INVALID_VALUE')
        if (Array.isArray(block.children) && block.children.length) visit(block.children, `${blockPath}.children`, depth + 1)
      })
    }
    visit(blocks, `${path}.blocks`, 0)
    if (isTemplate) {
      if (templateKind === 'manual' && slots.length !== 1) issue(`${path}.blocks`, '手册模板必须恰好保留一个章节正文槽位。', 'INVALID_VALUE')
      if (templateKind !== 'manual' && slots.length) issue(`${path}.blocks`, '只有手册模板可以使用章节正文槽位。', 'INVALID_VALUE')
    } else if (slots.length) issue(`${path}.blocks`, '页面区块不能使用章节正文槽位。', 'INVALID_VALUE')
  }

  function validateStyle(styles, path) {
    if (styles === undefined) return
    if (!isObject(styles)) { issue(path, '样式必须是对象。', 'INVALID_VALUE'); return }
    for (const [key, value] of Object.entries(styles)) {
      if (!STYLE_KEYS.includes(key)) issue(`${path}.${key}`, '样式包含未知字段。', 'UNKNOWN_FIELD')
      else { const error = styleValueError(key, value); if (error) issue(`${path}.${key}`, error, 'INVALID_VALUE') }
    }
  }

  function validateChapters(manual, path) {
    const ids = chapterIdSet(manual)
    const claimed = new Set()
    const visit = (items, base) => {
      items.forEach((chapter, index) => {
        const chapterPath = `${base}[${index}]`
        if (!isObject(chapter)) { issue(chapterPath, '章节必须是对象。', 'INVALID_VALUE'); return }
        const fields = new Set(['id', 'title', 'path', 'source', 'order', 'hidden', 'children', 'parentId', 'deleted', 'fragments', 'navigationTitle', 'navigationGroup', 'navigationLabels', 'headingsMeta'])
        for (const key of Object.keys(chapter)) if (!fields.has(key)) issue(`${chapterPath}.${key}`, '章节包含未知字段。', 'UNKNOWN_FIELD')
        if (!isStableId(chapter.id)) issue(`${chapterPath}.id`, '稳定标识必须为小写字母、数字和连字符。', 'INVALID_ID')
        else if (claimed.has(chapter.id)) issue(`${chapterPath}.id`, `章节标识重复：${chapter.id}`, 'DUPLICATE_ID')
        else claimed.add(chapter.id)
        if (!ids.has(chapter.id)) issue(`${chapterPath}.id`, '章节标识缺失。', 'INVALID_ID')
        if (!isText(chapter.title)) issue(`${chapterPath}.title`, '章节标题不能为空。', 'MISSING_FIELD')
        if (!Number.isInteger(chapter.order) || chapter.order < 0) issue(`${chapterPath}.order`, '章节顺序必须是非负整数。', 'INVALID_VALUE')
        if (typeof chapter.hidden !== 'boolean') issue(`${chapterPath}.hidden`, '章节隐藏状态必须是布尔值。', 'INVALID_VALUE')
        if (chapter.navigationTitle !== undefined && (typeof chapter.navigationTitle !== 'string' || chapter.navigationTitle.length > 200)) issue(`${chapterPath}.navigationTitle`, '目录名称不能超过 200 字。', 'INVALID_VALUE')
        if (chapter.navigationGroup !== undefined && !['', 'product', 'sdk', 'protocol', 'mechanical', 'faq'].includes(chapter.navigationGroup)) issue(`${chapterPath}.navigationGroup`, '手册目录分组不支持。', 'INVALID_VALUE')
        if (chapter.navigationLabels !== undefined && (!isObject(chapter.navigationLabels) || Object.keys(chapter.navigationLabels).length > 500 || Object.entries(chapter.navigationLabels).some(([anchor, label]) => !anchor || anchor.length > 500 || !isText(label) || label.length > 200))) issue(`${chapterPath}.navigationLabels`, '本页目录名称必须是有效锚点与 200 字以内名称的对应表。', 'INVALID_VALUE')
        if (chapter.headingsMeta !== undefined && typeof chapter.headingsMeta !== 'boolean') issue(`${chapterPath}.headingsMeta`, '标题元数据标记必须是布尔值。', 'INVALID_VALUE')
        if (chapter.source !== undefined) {
          if (typeof chapter.source !== 'string' || chapter.source !== chapterSourceFile(manual, chapter.id)) issue(`${chapterPath}.source`, '章节正文必须位于手册目录内的章节 Markdown 文件。', 'INVALID_VALUE')
          else if (!fileExists(chapter.source)) issue(`${chapterPath}.source`, `章节正文文件缺失：${chapter.source}`, 'MISSING_FILE')
        }
        if (chapter.fragments !== undefined) {
          if (!Array.isArray(chapter.fragments) || !chapter.fragments.length) issue(`${chapterPath}.fragments`, '章节片段必须是非空数组。', 'INVALID_VALUE')
          else chapter.fragments.forEach((fragment, fragmentIndex) => {
            const fragmentPath = `${chapterPath}.fragments[${fragmentIndex}]`
            if (!isObject(fragment) || !['markdown', 'include'].includes(fragment.kind)) { issue(fragmentPath, '片段类型不支持。', 'INVALID_VALUE'); return }
            if (fragment.kind === 'markdown') {
              if (typeof fragment.file !== 'string' || !fragment.file.startsWith(`${chapterDirectory(manual)}/`)) issue(`${fragmentPath}.file`, '片段必须位于手册章节目录内。', 'INVALID_VALUE')
              else if (!fileExists(fragment.file)) issue(`${fragmentPath}.file`, `片段文件缺失：${fragment.file}`, 'MISSING_FILE')
            } else {
              if (!seen.manuals.has(fragment.manualId)) issue(`${fragmentPath}.manualId`, '引用手册不存在。', 'MISSING_REF')
              if (!isStableId(fragment.chapterId)) issue(`${fragmentPath}.chapterId`, '引用章节标识不正确。', 'INVALID_ID')
              if (!isObject(fragment.group) || !isStableId(fragment.group.id) || !isText(fragment.group.title)) issue(`${fragmentPath}.group`, '引用片段必须声明分组标题。', 'MISSING_FIELD')
              if (fragment.toAnchor !== undefined && typeof fragment.toAnchor !== 'string') issue(`${fragmentPath}.toAnchor`, '引用片段结束锚点不正确。', 'INVALID_VALUE')
              if (!isObject(fragment.transform)) issue(`${fragmentPath}.transform`, '引用片段必须声明标题与锚点变换。', 'MISSING_FIELD')
            }
          })
          if (chapter.source !== undefined) issue(`${chapterPath}.source`, '章节不能同时声明 source 与 fragments。', 'INVALID_VALUE')
        } else if (typeof chapter.source !== 'string') issue(`${chapterPath}.source`, '章节必须声明正文 Markdown 或片段。', 'MISSING_FIELD')
        if (chapter.children !== undefined) {
          if (!Array.isArray(chapter.children)) issue(`${chapterPath}.children`, '子章节必须是数组。', 'INVALID_VALUE')
          else visit(chapter.children, `${chapterPath}.children`)
        }
      })
    }
    visit(manual.chapters, `${path}.chapters`)
  }
}

export function flattenChapters(items, result = []) {
  for (const chapter of items ?? []) {
    result.push(chapter)
    if (chapter?.children?.length) flattenChapters(chapter.children, result)
  }
  return result
}
function chapterIdSet(manual) {
  return new Set(flattenChapters(manual.chapters ?? []).map(chapter => chapter?.id))
}
function validateNavigation(navigation, issue) {
  const path = 'site.navigation'
  if (!isObject(navigation)) { issue(path, '缺少公共导航。', 'MISSING_FIELD'); return }
  if (navigation.id !== 'nav') issue(`${path}.id`, '导航稳定 ID 必须为 nav。', 'INVALID_ID')
  if (!isObject(navigation.areas)) { issue(`${path}.areas`, '导航必须按区域组织。', 'INVALID_VALUE'); return }
  const ids = new Set()
  for (const [area, items] of Object.entries(navigation.areas)) {
    if (!['primary', 'utility', 'sidebar'].includes(area)) { issue(`${path}.areas.${area}`, '导航区域不支持。', 'UNKNOWN_FIELD'); continue }
    if (!Array.isArray(items)) { issue(`${path}.areas.${area}`, '导航项必须是数组。', 'INVALID_VALUE'); continue }
    const visit = (entries, base, depth) => {
      if (depth > 5) { issue(base, '导航最多支持六层。', 'INVALID_VALUE'); return }
      entries.forEach((item, index) => {
        const itemPath = `${base}[${index}]`
        if (!isObject(item)) { issue(itemPath, '导航项必须是对象。', 'INVALID_VALUE'); return }
        if (!isStableId(item.id)) issue(`${itemPath}.id`, '导航稳定标识不正确。', 'INVALID_ID')
        else if (ids.has(item.id)) issue(`${itemPath}.id`, `导航标识重复：${item.id}`, 'DUPLICATE_ID')
        else ids.add(item.id)
        if (typeof item.label !== 'string' || !item.label.trim()) issue(`${itemPath}.label`, '导航文字不能为空。', 'MISSING_FIELD')
        if (typeof item.visible !== 'boolean') issue(`${itemPath}.visible`, '导航可见状态必须是布尔值。', 'INVALID_VALUE')
        if (!isObject(item.target) || !NAV_TARGET_KINDS.includes(item.target.kind)) issue(`${itemPath}.target`, '导航目标类型不支持。', 'INVALID_VALUE')
        else if (item.target.kind === 'external' && !/^https?:\/\/[^/]+/i.test(item.target.href ?? '')) issue(`${itemPath}.target.href`, '外部导航必须是完整的 HTTP(S) 地址。', 'INVALID_VALUE')
        if (item.children !== undefined && !Array.isArray(item.children)) issue(`${itemPath}.children`, '子导航必须是数组。', 'INVALID_VALUE')
        else if (item.children?.length) visit(item.children, `${itemPath}.children`, depth + 1)
      })
    }
    visit(items, `${path}.areas.${area}`, 0)
  }
}
