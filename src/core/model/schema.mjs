import { isStandardDocument } from '../content/layout.mjs'
// 正式内容模型（schemaVersion 1）的常量与稳定标识规则。
// 该模型由编辑器、草稿预览与公开站点共用；读取时不做默认值合并，
// 默认内容只在首次初始化（迁移）时创建。

export const SCHEMA_VERSION = 1

export const MODEL_ROOT = 'content/site-definitions'
export const MODEL_FILES = Object.freeze({
  site: 'site.json',
  pages: 'pages.json',
  catalog: 'catalog.json',
  assets: 'assets.json',
  manuals: 'manuals',
  chapters: 'chapters'
})

// 稳定 ID：小写字母、数字与连字符；不使用数组下标、标题或 DOM 位置。
export const STABLE_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export const STABLE_ID_MAX = 96
export function isStableId(value) {
  return typeof value === 'string' && value.length <= STABLE_ID_MAX && STABLE_ID_PATTERN.test(value)
}

// 迁移与新建对象使用的确定性短标识：同一语义输入永远得到同一 ID。
export function stableId(prefix, seed) {
  const text = `${prefix}\0${seed}`
  let hash = 2166136261
  for (const char of text) {
    hash ^= char.codePointAt(0)
    hash = Math.imul(hash, 16777619)
  }
  const value = `${prefix}-${(hash >>> 0).toString(16).padStart(8, '0')}`
  if (!isStableId(value)) throw new Error(`无法生成稳定标识：${value}`)
  return value
}

// 断点固定，不允许按页面覆盖。
export const BREAKPOINT_KEYS = Object.freeze(['mobile', 'tablet', 'desktop'])
export const BREAKPOINTS = Object.freeze({
  mobile: Object.freeze({ min: 0, max: 767 }),
  tablet: Object.freeze({ min: 768, max: 1023 }),
  desktop: Object.freeze({ min: 1024, max: null })
})
export const PREVIEW_WIDTHS = Object.freeze({ mobile: 390, tablet: 834, desktop: 1440 })

export const BLOCK_TYPES = Object.freeze([
  'container', 'row', 'column', 'grid',
  'heading', 'rich-text', 'image', 'button', 'hero',
  'category-list', 'product-list', 'divider', 'spacer',
  'chapter-body-slot', 'raw'
])
export const CONTAINER_BLOCK_TYPES = Object.freeze(['container', 'row', 'column', 'grid'])
export const LEAF_BLOCK_TYPES = Object.freeze(BLOCK_TYPES.filter(type => !CONTAINER_BLOCK_TYPES.includes(type)))
export const BODY_SLOT = 'chapter-body-slot'
export const MAX_BLOCK_DEPTH = 12

export const PAGE_KINDS = Object.freeze(['home', 'download', 'category', 'manual', 'generated', 'redirect'])
export const MANUAL_KINDS = Object.freeze(['product', 'software', 'topic'])
export const NAV_TARGET_KINDS = Object.freeze(['page', 'product-menu', 'category-menu', 'external', 'contact'])
export const STATUSES = Object.freeze(['visible', 'hidden', 'archived', 'deleted'])
export const ASSET_KINDS = Object.freeze(['image', 'video', 'document', 'archive', 'model', 'text', 'other', 'site-image'])

// 旧区块类型到新模型类型的映射（兼容读取；正式模型只写新类型）。
export const LEGACY_BLOCK_TYPES = Object.freeze({
  hero: 'hero',
  heading: 'heading',
  'rich-text': 'rich-text',
  image: 'image',
  'category-grid': 'category-list',
  'product-grid': 'product-list',
  link: 'button',
  divider: 'divider',
  spacer: 'spacer'
})

// 样式字段：数值范围、枚举与颜色。响应式覆盖只允许这些键。
export const STYLE_FIELDS = Object.freeze({
  width: [0, 2000],
  maxWidth: [0, 2000],
  margin: [0, 120],
  padding: [0, 120],
  gap: [0, 96],
  radius: [0, 60],
  height: [0, 800],
  fontSize: [10, 96],
  lineHeight: [1, 2.5],
  imageWidth: [10, 100]
})
export const STYLE_ENUMS = Object.freeze({
  align: Object.freeze(['left', 'center', 'right']),
  weight: Object.freeze([400, 500, 600, 700, 800]),
  fit: Object.freeze(['contain', 'cover']),
  display: Object.freeze(['block', 'inline-block', 'flex', 'none'])
})
export const STYLE_COLORS = Object.freeze(['color', 'background', 'borderColor'])
export const STYLE_KEYS = Object.freeze([...Object.keys(STYLE_FIELDS), ...Object.keys(STYLE_ENUMS), ...STYLE_COLORS])
export const RESPONSIVE_KEYS = STYLE_KEYS

// 全局主题布局字段（沿用现有站点布局语义），与区块样式分开校验。
export { LAYOUT_FIELDS } from '../theme/layout.mjs'

const COLOR_PATTERN = /^#[a-f\d]{6}(?:[a-f\d]{2})?$/i
export function styleValueError(key, value) {
  if (key in STYLE_FIELDS) {
    const [min, max] = STYLE_FIELDS[key]
    if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) return `“${key}”需要 ${min}–${max} 的数字。`
    return null
  }
  if (key in STYLE_ENUMS) return STYLE_ENUMS[key].includes(value) ? null : `“${key}”取值不正确。`
  if (STYLE_COLORS.includes(key)) return typeof value === 'string' && COLOR_PATTERN.test(value) ? null : '颜色必须是 HEX。'
  return `样式包含未知字段：${key}`
}

// 页面、章节与资源的路径约定。
export function manualChapterPath(manual, chapterId) {
  if (manual.kind === 'topic') return `${manual.locale === 'en' ? '/en' : ''}/protocols/${manual.translationOf ?? manual.id}.html`
  if (manual.locale === 'en') return `/en/products/${manual.translationOf ?? manual.id}/${chapterId}.html`
  return `/products/${manual.id}/${chapterId}.html`
}
export function manualIndexPath(manual) {
  if (manual.locale === 'en') return manualChapterPath(manual, 'index')
  return manual.kind === 'topic' ? `/protocols/${manual.id}.html` : `/products/${manual.id}/index.html`
}
// Both locales use the same source layout. Legacy fixtures remain readable.
export function chapterDirectory(manual) {
  if (isStandardDocument(manual.sourceDirectory)) return manual.sourceDirectory
  return `${manual.sourceDirectory}/${/^(?:zh-CN|en)\/(?:products|shared)\//.test(manual.sourceDirectory) ? 'chapters' : manual.locale === 'en' ? 'Chapters' : '章节'}`
}
export function chapterSourceFile(manual, chapterId) {
  return `${chapterDirectory(manual)}/${chapterId}.md`
}
export function manualDocumentFile(manualId) {
  return `${MODEL_FILES.manuals}/${manualId}.json`
}

// 展示状态：隐藏只影响展示，归档只停用管理，删除为可恢复的软删除。
export function isPublicStatus(status) {
  return status === 'visible'
}
export const STATUS_ORDER = Object.freeze({ visible: 0, hidden: 1, archived: 2, deleted: 3 })
