// 由现有站点配置、主题、登记与章节物化结果组装正式内容模型（schemaVersion 1）。
import { statSync } from 'node:fs'
import path from 'node:path'
import { assetFile } from '../../../src/core/site/render.mjs'
import { assetPublication } from '../../../src/core/content/asset-publication.mjs'
import { stableId, LEGACY_BLOCK_TYPES, isStableId } from '../../../src/core/model/schema.mjs'
import { modelDocuments } from '../../../src/core/model/model-io.mjs'
import { MigrationError } from './chapters.mjs'

export function buildModel({ root, siteConfig, theme, data, manuals, materialized }) {
  const files = new Map(materialized.files)
  const modelManuals = Object.fromEntries([...materialized.documents.entries()].sort(([left], [right]) => left.localeCompare(right)))
  const assets = buildAssets({ root, siteConfig, data, manuals: modelManuals })
  const catalog = buildCatalog({ siteConfig, assets })
  const pages = buildPages({ siteConfig, materialized, manuals, assets })
  const navigation = buildNavigation(siteConfig.navigation, pages.pathToPageId)
  const site = {
    schemaVersion: 1,
    site: {
      id: 'site',
      title: siteConfig.site.title,
      description: siteConfig.site.description,
      logo: siteConfig.site.logo ? assets.idFor(siteConfig.site.logo) : '',
      icp: siteConfig.site.icp ?? '',
      footer: siteConfig.site.footer ?? '',
      github: siteConfig.site.github ?? '',
      tocTitle: siteConfig.site.tocTitle ?? '本页目录',
      contactLabel: siteConfig.site.contactLabel ?? '联系方式',
      address: siteConfig.site.address ?? '',
      phone: siteConfig.site.phone ?? '',
      email: siteConfig.site.email ?? ''
    },
    theme: {
      id: 'theme',
      colors: theme.colors,
      appearance: theme.appearance,
      layout: Object.fromEntries(Object.entries(siteConfig.layout ?? {}).filter(([key]) => key !== 'sidebarWidth' && key !== 'rightAsideWidth'))
    },
    navigation
  }
  // 侧边与右侧导航宽度属于布局字段，单独保留，避免与样式数值混淆。
  site.theme.layout.sidebarWidth = siteConfig.layout.sidebarWidth
  site.theme.layout.rightAsideWidth = siteConfig.layout.rightAsideWidth
  const model = {
    site,
    pages: pages.document,
    catalog,
    assets: { schemaVersion: 1, assets: assets.registry },
    manuals: modelManuals
  }
  for (const [relative, content] of modelDocuments(model)) files.set(relative, content)
  return { model, files, assets, catalog, pages: pages.document }
}

function buildAssets({ root, siteConfig, data, manuals }) {
  const registry = {}
  const valueToId = new Map()
  const attachmentSha = new Map(Object.values(data.attachments).map(entry => [`content/${entry.source.replace(/^content\//, '')}`, entry.sha256]))
  const assetKind = file => {
    if (file.kind === 'archive' || file.kind === 'image' || file.kind === 'video' || file.kind === 'text') return file.kind
    if (file.kind === 'docx' || file.kind === 'xlsx') return 'document'
    if (/(?:\.step|\.stp)$/i.test(file.filename)) return 'model'
    if (/(?:\.docx?|\.xlsx?|\.pdf|\.pptx?)$/i.test(file.filename)) return 'document'
    return 'other'
  }
  const productIds = new Set(siteConfig.products.map(product => product.slug))
  for (const file of [...Object.values(data.filesByProduct).flat(), ...data.sharedFiles]) {
    const source = `content/${file.source.replace(/^content\//, '')}`
    const sha256 = attachmentSha.get(source)
    if (!sha256) continue
    const locale = file.locale ?? (source.startsWith('content/en/') ? 'en' : 'zh-CN')
    const manualId = file.manualId ?? (file.product && file.product !== 'shared' && !productIds.has(file.product) ? file.product : undefined)
    const productId = file.productId ?? (productIds.has(file.product) ? file.product : undefined)
    // 同一物理文件可供不同语言和手册使用，不能只按路径去重归属。
    const id = stableId('asset', `${locale}\0${manualId ?? productId ?? 'shared'}\0${source}`)
    const asset = {
      id,
      kind: assetKind(file),
      source,
      filename: file.filename,
      size: file.size,
      sha256,
      locale,
      ...(manualId ? { manualId } : {}),
      ...(productId ? { productId } : {}),
      ...(file.image ? { image: { width: file.image.width, height: file.image.height } } : {}),
      ...(file.language ? { language: file.language } : {})
    }
    const { preview } = assetPublication(asset, manuals)
    registry[id] = { ...asset, ...(preview ? { preview } : {}) }
  }
  const siteImage = (value, category = false) => {
    const resolved = category && ['hands', 'grippers'].includes(value) ? `categories/home-${value}.png` : value
    const key = `${category ? 'category' : 'site'}:${value}`
    if (valueToId.has(key)) return valueToId.get(key)
    const absolute = assetFile(root, resolved)
    const relative = path.relative(root, absolute).split(path.sep).join('/')
    const id = stableId('site-image', key)
    registry[id] = { id, kind: 'site-image', source: relative, filename: path.basename(relative), size: statSync(absolute).size, value }
    valueToId.set(key, id)
    return id
  }
  for (const value of [siteConfig.site.logo, ...siteConfig.homepage.blocks.map(block => block.image), ...siteConfig.products.map(product => product.image)]) {
    if (value) siteImage(value)
  }
  for (const value of siteConfig.categories.map(category => category.image)) if (value) siteImage(value, true)
  const idFor = value => valueToId.get(`site:${value}`) ?? valueToId.get(`category:${value}`)
  return { registry, valueToId, siteImage, idFor }
}

function buildCatalog({ siteConfig, assets }) {
  const categoryByName = new Map(siteConfig.categories.map(category => [category.name, category.id]))
  const status = entry => entry.archived ? 'archived' : entry.visible === false ? 'hidden' : 'visible'
  const categories = siteConfig.categories.map((category, order) => ({
    id: category.id,
    name: category.name,
    folder: category.folder,
    description: category.description ?? '',
    ...(category.image ? { image: assets.idFor(category.image) } : {}),
    ...(category.icon ? { icon: category.icon } : {}),
    status: status(category),
    order
  }))
  const products = siteConfig.products.map((product, order) => {
    const categoryId = categoryByName.get(product.group)
    if (!categoryId) throw new MigrationError(`${product.slug}：产品分组不在分类列表中：${product.group}`)
    return {
      id: product.slug,
      slug: product.slug,
      title: product.title,
      categoryId,
      description: product.description ?? '',
      ...(product.cardTitle ? { cardTitle: product.cardTitle } : {}),
      ...(product.cardAction ? { cardAction: product.cardAction } : {}),
      image: assets.idFor(product.image),
      sourceDirectory: product.sourceDirectory,
      ...(Array.isArray(product.tags) && product.tags.length ? { tags: [...product.tags] } : {}),
      ...(product.software?.length ? { softwareSourceIds: [...product.software] } : {}),
      status: status(product),
      order
    }
  })
  return { schemaVersion: 1, categories, products }
}

function mapBlock(block, assets) {
  const type = LEGACY_BLOCK_TYPES[block.type]
  if (!type) throw new MigrationError(`不支持的区块类型：${block.type}`)
  const props = {}
  if (type === 'hero') {
    props.title = block.title ?? ''
    props.subtitle = block.subtitle ?? ''
    props.text = block.text ?? ''
    if (block.image) props.imageAssetId = assets.idFor(block.image)
  } else if (type === 'heading') props.text = block.title ?? ''
  else if (type === 'rich-text') props.text = block.text ?? ''
  else if (type === 'image') {
    if (block.image) props.assetId = assets.idFor(block.image)
    props.alt = block.text ?? ''
  } else if (type === 'button') {
    props.label = block.text || block.title || ''
    const href = block.href ?? ''
    if (/^https?:\/\//i.test(href)) { props.target = 'external'; props.href = href }
    else { props.target = 'page'; props.href = href }
  } else if (type === 'category-list') props.columns = block.columns ?? 4
  else if (type === 'product-list') { props.columns = block.columns ?? 2; if (block.categoryId) props.categoryId = block.categoryId }
  return {
    id: isStableId(block.id) ? block.id : stableId('block', JSON.stringify(block)),
    type,
    visible: block.visible !== false,
    props,
    styles: { ...(block.style ?? {}) },
    responsive: {},
    children: []
  }
}

function buildPages({ siteConfig, materialized, manuals, assets }) {
  const softwareSource = new Set(manuals.filter(manual => manual.parentSlug).map(manual => manual.slug))
  const homeBlocks = siteConfig.homepage.blocks.map(block => mapBlock(block, assets))
  const templates = [
    { id: 'tpl-home', kind: 'home', title: '首页模板', blocks: [] },
    { id: 'tpl-category', kind: 'category', title: '分类模板', blocks: [{ id: 'blk-category-list', type: 'category-list', visible: true, props: { columns: 2, showDescription: true }, styles: {}, responsive: {}, children: [] }] },
    { id: 'tpl-manual', kind: 'manual', title: '手册模板', blocks: [{ id: 'blk-manual-body', type: 'chapter-body-slot', visible: true, props: {}, styles: {}, responsive: {}, children: [] }] },
    { id: 'tpl-download', kind: 'download', title: '下载模板', blocks: [] }
  ]
  const pages = [
    { id: 'page-home', kind: 'home', title: siteConfig.site.title, path: '/', templateId: 'tpl-home', blocks: homeBlocks },
    { id: 'page-categories-software', kind: 'generated', title: '上位机使用说明', path: '/categories/software.html', templateId: 'tpl-download', generator: 'software-index', blocks: [] }
  ]
  const pathToPageId = new Map(pages.map(page => [page.path, page.id]))
  for (const category of siteConfig.categories) {
    const page = { id: stableId('page', `/categories/${category.id}.html`), kind: 'category', title: `${category.name}资料`, path: `/categories/${category.id}.html`, categoryId: category.id, templateId: 'tpl-category', blocks: [] }
    pages.push(page)
    pathToPageId.set(page.path, page.id)
  }
  for (const manual of materialized.documents.values()) {
    for (const chapter of manual.chapters) {
      const page = {
        id: stableId('page', chapter.path),
        kind: 'manual',
        title: manual.kind === 'product' ? `${manual.title} · ${chapter.title}` : chapter.title,
        path: chapter.path,
        manualId: manual.id,
        chapterId: chapter.id,
        templateId: 'tpl-manual',
        blocks: []
      }
      pages.push(page)
      pathToPageId.set(page.path, page.id)
    }
  }
  // 每个型号保留独立的阅读式下载页。
  const downloadPages = []
  for (const product of siteConfig.products.filter(item => item.visible !== false && !item.archived)) {
    const page = { id: `page-downloads-${product.slug}`, kind: 'download', title: `${product.title} · 下载中心`, path: `/products/${product.slug}/downloads.html`, templateId: 'tpl-download', blocks: [] }
    pages.push(page)
    downloadPages.push(page)
    pathToPageId.set(page.path, page.id)
  }
  // 全局下载入口仅为当前型号提供导航，并保留默认落点。
  if (downloadPages.length) {
    const anchorTargets = Object.fromEntries(downloadPages.map(page => [page.path.split('/')[2], page.path]))
    const page = { id: 'page-downloads', kind: 'redirect', title: '下载中心', path: '/downloads.html', targetPageId: downloadPages[0].id, anchorTargets, blocks: [] }
    pages.push(page)
    pathToPageId.set(page.path, page.id)
  }
  for (const product of siteConfig.products) {
    for (const sourceSlug of product.software ?? []) {
      if (!softwareSource.has(sourceSlug)) continue
      const manual = materialized.documents.get(product.slug)
      if (!manual) continue
      const softwareChapter = manual.chapters.find(chapter => chapter.id === 'software')
      if (!softwareChapter) continue
      const target = pathToPageId.get(softwareChapter.path)
      const page = {
        id: stableId('page', `/products/${sourceSlug}/index.html`),
        kind: 'redirect',
        title: `${product.title} · 上位机说明`,
        path: `/products/${sourceSlug}/index.html`,
        targetPageId: target,
        blocks: []
      }
      pages.push(page)
      pathToPageId.set(page.path, page.id)
    }
  }
  return { document: { schemaVersion: 1, templates, pages }, pathToPageId }
}

function buildNavigation(navigation, pathToPageId) {
  const convert = (items, base) => items.map((item, index) => {
    const path_ = item.href ?? ''
    let target
    if (item.type === 'product-menu') target = { kind: 'product-menu' }
    else if (item.type === 'contact') target = { kind: 'contact' }
    else if (item.type === 'external' || /^https?:\/\//i.test(path_)) target = { kind: 'external', href: path_ }
    else {
      const pageId = pathToPageId.get(path_)
      if (!pageId) throw new MigrationError(`导航目标缺少对应页面：${item.label} → ${path_}`)
      target = { kind: 'page', pageId }
    }
    return {
      id: isStableId(item.id) ? item.id : stableId('nav', `${base}/${index}`),
      label: item.label,
      visible: item.visible !== false,
      target,
      children: convert(item.children ?? [], `${base}/${item.id ?? index}`)
    }
  })
  return {
    id: 'nav',
    areas: {
      primary: convert(navigation.primary ?? [], 'primary'),
      utility: convert(navigation.utility ?? [], 'utility'),
      sidebar: convert(navigation.sidebar ?? [], 'sidebar')
    }
  }
}
