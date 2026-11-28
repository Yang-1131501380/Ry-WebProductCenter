// 内容模型的读取与确定性写入。读取不做默认值合并；
// 默认内容只在迁移/初始化时创建一次。
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { safePath } from '../filesystem/resource-files.mjs'
import { MODEL_FILES, MODEL_ROOT, SCHEMA_VERSION, manualChapterPath, manualDocumentFile, stableId } from './schema.mjs'

export function modelRoot(root) {
  return path.join(root, MODEL_ROOT)
}

export function stableJson(value) {
  return JSON.stringify(value, null, 2) + '\n'
}

export function readJson(root, relative) {
  return JSON.parse(readFileSync(safePath(root, relative), 'utf8'))
}

export function writeFileAtomic(root, relative, content) {
  const target = safePath(root, relative, { optional: true })
  mkdirSync(path.dirname(target), { recursive: true })
  const temporary = `${target}.${randomUUID()}.tmp`
  try {
    writeFileSync(temporary, content, { flag: 'wx' })
    renameSync(temporary, target)
  } finally {
    if (existsSync(temporary)) rmSync(temporary, { force: true })
  }
}

// files: Map<模型内相对路径, string|Buffer>
export function writeModelTree(root, files) {
  for (const [relative, content] of [...files.entries()].sort(([left], [right]) => left.localeCompare(right))) writeFileAtomic(root, relative, content)
  return [...files.keys()].sort()
}

export function loadModel(root) {
  const directory = modelRoot(root)
  const siteFile = path.join(directory, MODEL_FILES.site)
  if (!existsSync(siteFile)) return null
  const site = JSON.parse(readFileSync(siteFile, 'utf8'))
  const chinese = existsSync(path.join(directory, 'zh-CN', MODEL_FILES.pages)) ? path.join(directory, 'zh-CN') : directory
  const pages = readJson(chinese, MODEL_FILES.pages)
  const catalog = readJson(directory, MODEL_FILES.catalog)
  const assets = readJson(chinese, MODEL_FILES.assets)
  const manuals = {}
  const english = path.join(directory, 'en')
  if (existsSync(path.join(english, 'pages.json'))) pages.pages.push(...readJson(english, 'pages.json').pages)
  if (existsSync(path.join(english, 'assets.json'))) Object.assign(assets.assets, readJson(english, 'assets.json').assets)
  const manualsDirectory = path.join(chinese, MODEL_FILES.manuals)
  if (existsSync(manualsDirectory)) {
    for (const name of readdirSync(manualsDirectory).filter(name => name.endsWith('.json')).sort()) {
      const document = JSON.parse(readFileSync(path.join(manualsDirectory, name), 'utf8'))
      manuals[document.id] = document
    }
  }
  const englishManuals = path.join(english, 'manuals')
  if (existsSync(englishManuals)) for (const name of readdirSync(englishManuals).filter(name => name.endsWith('.json')).sort()) {
    const manual = JSON.parse(readFileSync(path.join(englishManuals, name), 'utf8'))
    manuals[manual.id] = manual
  }
  if (existsSync(englishManuals)) {
    // English manuals are edited in the same model, so their chapter pages must
    // exist for the shared renderer instead of the Chinese-route fallback.
    const byPath = new Map(pages.pages.map(page => [page.path, page]))
    for (const manual of Object.values(manuals).filter(manual => manual.locale === 'en')) {
      for (const chapter of flattenChapters(manual.chapters)) {
        const route = manualChapterPath(manual, chapter.id)
        const title = manual.kind === 'product' ? `${manual.title} · ${chapter.title}` : chapter.title
        const page = byPath.get(route)
        if (page) Object.assign(page, { kind: 'manual', title, manualId: manual.id, chapterId: chapter.id, locale: 'en', templateId: 'tpl-manual', blocks: [] })
        else {
          const created = { id: stableId('page', route), kind: 'manual', title, path: route, manualId: manual.id, chapterId: chapter.id, locale: 'en', templateId: 'tpl-manual', blocks: [] }
          pages.pages.push(created)
          byPath.set(route, created)
        }
      }
    }
    const paths = new Set(pages.pages.map(page => page.path))
    const chinesePaths = new Set(pages.pages.filter(page => !page.path.startsWith('/en/')).map(page => page.path))
    // 下载中心按产品自己的页面生成，中文侧没有下载中心的产品不补英文下载页。
    for (const product of catalog.products) {
      const sourcePath = `/products/${product.slug}/downloads.html`
      const route = `/en/products/${product.slug}/downloads.html`
      if (!chinesePaths.has(sourcePath) || paths.has(route)) continue
      pages.pages.push({ id: stableId('page', route), kind: 'download', title: 'Downloads', path: route, locale: 'en', templateId: 'tpl-download', generator: 'english-availability', blocks: [], sourcePath, productId: product.id })
      paths.add(route)
    }
    for (const page of [...pages.pages].filter(page => !page.path.startsWith('/en/'))) {
      const route = page.path === '/' ? '/en/index.html' : `/en${page.path}`
      if (paths.has(route) || page.path.includes('/previews/')) continue
      const manual = manuals[page.manualId]
      pages.pages.push({ id: stableId('page', route), kind: page.kind === 'download' ? 'download' : 'generated', title: 'English Documentation', path: route, locale: 'en', templateId: 'tpl-download', generator: 'english-availability', blocks: [], sourcePath: page.path, sourceManualId: page.manualId, sourceChapterId: page.chapterId, ...(page.manualId && manual?.productId ? { productId: manual.productId } : {}), ...(page.path.match(/^\/products\/([^/]+)\/downloads.html$/) ? { productId: page.path.split('/')[2] } : {}) })
    }
  }
  for (const document of [site, pages, catalog, assets, ...Object.values(manuals)]) {
    if (document?.schemaVersion !== SCHEMA_VERSION) throw new Error(`内容模型版本不受支持：${document?.schemaVersion}`)
  }
  return { site, pages, catalog, assets, manuals }
}

export function modelDocuments(model) {
  const documents = new Map([
    [`${MODEL_ROOT}/site.json`, stableJson(model.site)],
    [`${MODEL_ROOT}/zh-CN/pages.json`, stableJson({ ...model.pages, pages: model.pages.pages.filter(page => !page.path.startsWith('/en/')) })],
    [`${MODEL_ROOT}/catalog.json`, stableJson(model.catalog)],
    [`${MODEL_ROOT}/zh-CN/assets.json`, stableJson({ ...model.assets, assets: Object.fromEntries(Object.entries(model.assets.assets).filter(([, asset]) => !(asset.locale === 'en' || (asset.locale === undefined && asset.source.startsWith('content/en/'))))) })]
  ])
  const englishPages = model.pages.pages.filter(page => page.path.startsWith('/en/'))
  const englishAssets = Object.fromEntries(Object.entries(model.assets.assets).filter(([, asset]) => asset.locale === 'en' || (asset.locale === undefined && asset.source.startsWith('content/en/'))))
  if (englishPages.length) documents.set(`${MODEL_ROOT}/en/pages.json`, stableJson({ schemaVersion: SCHEMA_VERSION, pages: englishPages }))
  if (Object.keys(englishAssets).length) documents.set(`${MODEL_ROOT}/en/assets.json`, stableJson({ schemaVersion: SCHEMA_VERSION, assets: englishAssets }))
  for (const manual of Object.values(model.manuals).sort((left, right) => left.id.localeCompare(right.id))) documents.set(`${MODEL_ROOT}/${manual.locale === 'en' ? 'en/' : 'zh-CN/'}${manualDocumentFile(manual.id)}`, stableJson(manual))
  return documents
}

export function chapterFiles(files) {
  return [...files.entries()].filter(([relative]) => relative.startsWith('chapters/'))
}

function flattenChapters(items, result = []) {
  for (const chapter of items ?? []) {
    result.push(chapter)
    flattenChapters(chapter.children, result)
  }
  return result
}
