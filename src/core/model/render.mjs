import { chapterMarkdownPart } from './chapter-markdown.mjs'
// 模型驱动的共用渲染：编辑器画布、草稿预览与公开站点使用同一套页面/章节渲染。
// 调用方传入站点 Markdown 渲染器（含正文插件）与本模型内容，避免为编辑态另写页面。
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { flattenChapters } from './validate.mjs'
import { createHeadingParser, headingsFromHtml, headingTree } from './markdown.mjs'
import { escapeHtml, renderHomepage, renderProductCards, renderCategoryProductGrid, renderHomeCategoryCard, assetData } from '../site/render.mjs'
import { safeLink } from '../site/config-model.mjs'
import { groupManualChapters, manualDownloadPath, manualPagerPages } from '../site/manual-groups.mjs'
import { assetPublications } from '../content/asset-publication.mjs'
import { resourceSource, resourceUnavailable, resourceDownloadUrl, resourceStatusMessage, resourcePlaceholder, withResourceDelivery, resourceDeliveryForPage } from '../content/resource-state.mjs'
import { englishPath, englishProductTitle, englishUi, isEnglish, localizedConfig } from '../site/localization.mjs'
import { renderEnglishPage, renderDownloadPage } from '../site/english-pages.mjs'
import { softwareIndexContent } from '../site/downloads-page.mjs'
import { manualChapterPath, manualIndexPath } from './schema.mjs'

const RELATIVE_ASSET = /^(?:\.\/)?(?:[Aa]ssets\/|\.\.\/)/
const QINIU_VIDEO_PREFIX = /^https:\/\/img\.ruiyanrobot\.com\/(?:productCenter|ProductsCenter)\//
const VIDEO_EXTENSION = /\.(?:mp4|mov|webm|ogv)$/i
const CONFIGURED = Symbol.for('ruiyan.model-render.assets')
const htmlAttribute = (tag, name, value) => tag.replace(/(\s*\/?>)$/, ` ${name}="${escapeHtml(value)}"$1`)
// 容错渲染时替代缺失图片的占位图，避免浏览器发起失效请求。
const MISSING_ASSET = `data:image/svg+xml;charset=utf-8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="360" height="120"><rect width="360" height="120" fill="#f6f6f8" stroke="#c8c8d0" stroke-dasharray="8 6"/></svg>')}`

// files 可以是 Map<仓库相对路径, string>（迁移预演/测试），缺省时从 root 读取磁盘。
// assetIssues 是可选的问题收集数组：传入后缺资源降级为占位，不传则按正式站点要求直接报错。
export function createModelRenderer({ root, model, files, markdown, headingParser, categoryBundles, assetIssues, assetUrls = {}, resourceDeliveries = {} }) {
  if (!markdown) throw new Error('共用渲染器需要传入 Markdown 渲染器。')
  const read = relative => {
    if (files?.has(relative)) return files.get(relative)
    if (files?.has(`content/${relative}`)) return files.get(`content/${relative}`)
    for (const candidate of [relative, `content/${relative}`]) {
      try { return readFileSync(path.join(root, candidate), 'utf8') } catch { /* 继续尝试 */ }
    }
    throw new Error(`缺少模型文件：${relative}`)
  }
  const registeredAssets = Object.values(model.assets.assets).filter(asset => asset.kind !== 'site-image')
  const publications = assetPublications(registeredAssets.map(asset => {
    const status = resourceDeliveries[resourceSource(asset.source)]
    return status ? { ...asset, originalName: status.originalName, publicationLocale: status.publicationLocale } : asset
  }), model.manuals)
  const assetsByPath = new Map()
  const assetsByUrl = new Map()
  for (const asset of registeredAssets) {
    const source = asset.source.replace(/^content\//, '')
    const publication = publications.get(resourceSource(source))
    const status = resourceDeliveries[resourceSource(source)]
    const routed = withResourceDelivery({ ...asset, ...publication, preview: publication.preview, filename: publication.originalName ?? asset.filename, ...(assetUrls[asset.source] ? { externalUrl: assetUrls[asset.source] } : {}) }, status)
    const registered = assetsByPath.get(source) ?? []
    registered.push(routed)
    assetsByPath.set(source, registered)
    assetsByUrl.set(publication.url, routed)
    if (routed.externalUrl) assetsByUrl.set(routed.externalUrl, routed)
  }
  // 原始 HTML 与 Markdown 使用同一资源身份；下载不能绕过站内原名预览。
  const externalizePage = page => {
    if (typeof page?.content !== 'string') return page
    const english = isEnglish(page)
    const content = page.content.replace(/<(?:img|a)\b[^>]*>/gi, tag => {
      const attribute = /^<img\b/i.test(tag) ? 'src' : 'href'
      const match = tag.match(new RegExp(`\\b${attribute}=(['"])(.*?)\\1`, 'i'))
      if (!match) return tag
      const href = match[2].replaceAll('&amp;', '&')
      const asset = assetsByUrl.get(href.split(/[?#]/, 1)[0])
      if (!asset) return tag
      const pageAsset = { ...asset, resourceDelivery: resourceDeliveryForPage(asset.resourceDelivery, { relativePath: page.path, locale: page.locale }) }
      const unavailable = resourceUnavailable(pageAsset.resourceDelivery)
      const suffix = href.slice(href.split(/[?#]/, 1)[0].length)
      const mediaUrl = resourceDownloadUrl(pageAsset) + suffix
      const target = attribute === 'src' ? unavailable ? resourcePlaceholder(pageAsset.resourceDelivery, page.locale) : mediaUrl
        : /\sdownload(?:=|\s|>)/i.test(tag) ? (unavailable ? '' : mediaUrl) : asset.preview ?? (unavailable ? '' : mediaUrl)
      let result = tag.replace(match[0], target ? `${attribute}="${escapeHtml(target)}"` : 'aria-disabled="true" role="link"')
      if (!/\bdata-resource-source=/.test(result)) result = htmlAttribute(result, 'data-resource-source', resourceSource(asset.source))
      if (pageAsset.resourceDelivery && !/\bdata-resource-verification=/.test(result)) result = htmlAttribute(result, 'data-resource-verification', pageAsset.resourceDelivery.verification)
      const message = resourceStatusMessage(pageAsset.resourceDelivery, english ? 'en' : 'zh-CN')
      if (message && !/\btitle=/.test(result)) result = htmlAttribute(result, 'title', message)
      if (attribute === 'src' && unavailable) result = htmlAttribute(result, 'data-resource-unavailable', 'true')
      return result
    })
    return content === page.content ? page : { ...page, content }
  }
  configureAssetRouting(markdown, assetsByPath)
  const parser = headingParser ?? createHeadingParser()
  const chapterCache = new Map()
  const manualOf = id => {
    const manual = model.manuals[id]
    if (!manual) throw new Error(`手册不存在：${id}`)
    return manual
  }
  const chapterOf = (manual, id) => {
    const chapter = flattenChapters(manual.chapters).find(item => item.id === id)
    if (!chapter) throw new Error(`章节不存在：${manual.id}/${id}`)
    return chapter
  }

  function renderFragment(fragment, manual, chapter, media) {
    const env = mediaState => ({ relativePath: `products/${manual.id}/${chapter.id}.md`, modelBase: '', modelManualId: manual.id, modelMedia: mediaState, modelAssetIssues: assetIssues, frontmatter: {}, locale: manual.locale === 'en' ? 'en' : 'zh-CN' })
    const { file, text } = chapterMarkdownPart(fragment, (manualId, id) => chapterOf(manualOf(manualId), id), read, parser)
    return markdown.render(text, { ...env(media), modelBase: path.posix.dirname(file) })
  }

  function renderChapter(manualId, chapterId) {
    const key = `${manualId}/${chapterId}`
    if (chapterCache.has(key)) return chapterCache.get(key)
    const manual = manualOf(manualId)
    const chapter = chapterOf(manual, chapterId)
    const fragments = chapter.fragments ?? [{ kind: 'markdown', file: chapter.source }]
    const media = { imageIndex: 0, videos: [], videoIds: new Set() }
    const html = fragments.map(fragment => renderFragment(fragment, manual, chapter, media)).join('\n')
    const labels = chapter.navigationLabels ?? {}
    const labelled = html.replace(/<h([1-6])\b([^>]*)>/g, (match, level, attributes) => {
      const id = /\bid="([^"]*)"/.exec(attributes)?.[1]
      return id && Object.hasOwn(labels, id) ? `<h${level}${attributes} data-navigation-label="${escapeHtml(labels[id])}">` : match
    })
    const result = { manual, chapter, html: labelled, headings: headingsFromHtml(labelled) }
    chapterCache.set(key, result)
    return result
  }

  function renderManualPage(manualId, chapterId) {
    const manual = manualOf(manualId)
    const chapter = chapterOf(manual, chapterId)
    const chapters = flattenChapters(manual.chapters)
    const product = model.catalog.products.find(product => product.slug === (manual.productId ?? manual.id))
    const locale = manual.locale === 'en' ? 'en' : 'zh-CN'
    const productTitle = product && locale === 'en' ? englishProductTitle(product) : product?.title
    // 下载中心是独立页面，模型里删掉该页面后手册不再生成入口。
    const downloadsRoute = locale === 'en' ? `/en/products/${manual.productId}/downloads.html` : manualDownloadPath(manual.productId ?? manual.id)
    const downloadsPath = product?.status === 'visible' && model.pages.pages.some(page => page.path === downloadsRoute) ? downloadsRoute : undefined
    const translation = locale === 'en'
      ? model.manuals[manual.translationOf]
      : Object.values(model.manuals).find(item => item.locale === 'en' && item.translationOf === manual.id)
    const translationChapter = translation && flattenChapters(translation.chapters).find(item => item.id === chapter.id)
    const languageHref = translation
      ? translationChapter ? manualChapterPath(translation, translationChapter.id) : manualIndexPath(translation)
      : locale === 'en' ? (manual.translationOf && model.manuals[manual.translationOf] ? manualIndexPath(model.manuals[manual.translationOf]) : '/') : englishPath(chapter.path)
    const hidden = new Set(manual.hiddenAnchors ?? [])
    const multi = chapters.length > 1
    const rendered = new Map(chapters.map(item => [item.id, renderChapter(manual.id, item.id)]))
    const current = rendered.get(chapter.id)
    const translated = translationChapter ? renderChapter(translation.id, translationChapter.id) : null
    const languageAnchorMap = translated
      ? pairedLanguageAnchors(current.headings.filter(heading => !hidden.has(heading.slug)), translated.headings.filter(heading => !(translation.hiddenAnchors ?? []).includes(heading.slug)))
      : undefined
    const normalize = nodes => nodes.filter(node => !hidden.has(node.anchor)).map(node => ({ ...node, children: normalize(node.children ?? []) }))
    let manualNavigation
    if (multi) {
      const chapters = flattenChapters(manual.chapters).filter(item => !item.hidden).map(item => {
        const page = rendered.get(item.id)
        const root = page.headings[0]
        return {
          id: item.id,
          level: 1,
          text: item.navigationTitle || item.title,
          navigationTitle: item.navigationTitle,
          navigationGroup: item.navigationGroup,
          anchor: root?.slug ?? '',
          children: withHref(normalize(headingTree(page.headings.slice(1), hidden)), manualChapterPath(manual, item.id)),
          href: item.id === 'index' ? manualChapterPath(manual, item.id) : `${manualChapterPath(manual, item.id)}#${encodeURIComponent(root?.slug ?? '')}`
        }
      })
      manualNavigation = {
        title: manual.navigationTitle ?? manual.title,
        ...(manual.kind === 'product' ? { productTitle: locale === 'en' ? productTitle ?? manual.title : manual.title, productHref: manualChapterPath(manual, manual.chapters[0].id) } : {}),
        chapters: manual.kind === 'product' ? groupManualChapters(chapters, { downloadsPath, locale }) : chapters
      }
    } else if (manual.kind === 'product') {
      // 单章产品手册也使用分组目录与型号下载页入口。
      const root = current.headings[0]
      const chapterEntry = {
        id: chapter.id,
        level: 1,
        text: chapter.navigationTitle || chapter.title,
        navigationTitle: chapter.navigationTitle,
        navigationGroup: chapter.navigationGroup,
        anchor: root?.slug ?? '',
        children: withHref(normalize(headingTree(current.headings.slice(1), hidden)), manualChapterPath(manual, chapter.id)),
        href: manualChapterPath(manual, chapter.id)
      }
      manualNavigation = {
        title: manual.title,
        productTitle: locale === 'en' ? productTitle ?? manual.title : manual.title,
        productHref: manualChapterPath(manual, chapter.id),
        chapters: groupManualChapters(chapter.hidden ? [] : [chapterEntry], { downloadsPath, locale })
      }
    } else {
      manualNavigation = {
        title: current.headings[0]?.text ?? manual.title,
        ...(chapter.navigationTitle && !chapter.hidden ? { productTitle: chapter.navigationTitle, productHref: manualChapterPath(manual, chapter.id), customTitle: true } : {}),
        chapters: chapter.hidden ? [] : normalize(headingTree(current.headings.slice(1), hidden))
      }
    }
    const pagerPages = manualPagerPages(manualNavigation)
    const position = pagerPages.findIndex(item => item.id === chapter.id)
    const previous = position > 0 ? pagerPages[position - 1] : null
    const next = position >= 0 && position + 1 < pagerPages.length ? pagerPages[position + 1] : null
    const page = {
      kind: 'manual',
      manualId: manual.id,
      chapterId: chapter.id,
      path: manualChapterPath(manual, chapter.id),
      languageHref,
      ...(languageAnchorMap ? { languageAnchorMap } : {}),
      title: manual.kind === 'product' ? `${manual.title} · ${chapter.title}` : chapter.title,
      description: locale === 'en' ? `${manual.title}: product information, technical documentation and supporting resources.` : manual.kind === 'product' ? `${manual.title}：${chapter.title}。` : `${manual.title}使用说明、技术资料及本地文件下载。`,
      content: current.html,
      headings: current.headings.filter(heading => !hidden.has(heading.slug)),
      pageClass: multi ? 'manual-page manual-chapter-page' : 'manual-page manual-full-page',
      manualNavigation,
      prev: previous ? { text: previous.text, link: previous.link } : false,
      next: next ? { text: next.text, link: next.link } : false,
      manualSlug: manual.id,
      ...(manual.productId ? { manualProductId: manual.productId } : {}),
      ...(multi ? { chapterAnchor: chapter.id } : {}),
      ...(manual.kind === 'product' ? { currentProduct: productTitle ?? manual.title } : manual.kind === 'software' ? { currentProduct: manual.title } : {}),
      ...(locale === 'en' ? { locale } : {}),
      ...(manual.kind === 'software' ? { search: false, noindex: true } : {}),
      ...(chapter.headingsMeta ? { softwareHeadings: current.headings.filter(heading => !hidden.has(heading.slug)) } : {})
    }
    return externalizePage(page)
  }

  function renderSoftwareIndex(page) {
    const english = isEnglish(page)
    const locale = english ? 'en' : 'zh-CN'
    const content = softwareIndexContent(model, locale)
    return { kind: 'generated', pageId: page.id, path: page.path, title: english ? 'Software documentation' : page.title, description: page.title, content, pageClass: 'manual-page manual-full-page', search: false, noindex: true, sidebar: false, outline: false, prev: false, next: false, ...(english ? { locale: 'en' } : {}) }
  }

  function renderPage(pageId) {
    const page = model.pages.pages.find(item => item.id === pageId)
    if (!page) throw new Error('页面不存在：' + pageId)
    return externalizePage(dispatchPage(page))
  }

  // 固定类型分发；英文兼容页保留原来的优先级，不提供动态插件入口。
  function dispatchPage(page) {
    switch (page.kind) {
      case 'manual': return renderManualPage(page.manualId, page.chapterId)
      case 'home': return renderHomePage(page)
      case 'category': return renderCategoryPage(page)
      case 'download': return renderDownloadPage({ model, page, categoryBundles, renderManual: renderManualPage })
      case 'generated':
        if (page.generator === 'software-index') return renderSoftwareIndex(page)
        if (page.generator === 'english-availability') return renderEnglishPage({ model, page, categoryBundles, renderManual: renderManualPage })
        return missingRenderer(page)
      default:
        if (isEnglish(page)) return renderEnglishPage({ model, page, categoryBundles, renderManual: renderManualPage })
        if (page.kind === 'redirect') return renderRedirectPage(page)
        return missingRenderer(page)
    }
  }

  function renderPageByPath(route) {
    const page = model.pages.pages.find(item => item.path === route)
    if (page) return renderPage(page.id)
    const manual = Object.values(model.manuals).find(item => flattenChapters(item.chapters).some(chapter => chapter.path === route))
    if (!manual) throw new Error(`页面不存在：${route}`)
    const chapter = flattenChapters(manual.chapters).find(item => item.path === route)
    return renderManualPage(manual.id, chapter.id)
  }

  function missingRenderer(page) {
    const error = new Error(`此页面类型尚未接入共用渲染：${page.kind}`)
    error.code = 'PAGE_RENDERER_MISSING'
    error.page = page
    throw error
  }

  function templateOf(page) {
    const template = model.pages.templates.find(item => item.id === page.templateId)
    if (!template) throw new Error(`页面模板不存在：${page.templateId}`)
    return template
  }

  function blocksOf(page) {
    return page.blocks?.length ? page.blocks : templateOf(page).blocks
  }

  function renderHomePage(page) {
    const english = isEnglish(page)
    const source = english && !page.blocks?.length ? model.pages.pages.find(item => item.kind === 'home' && !isEnglish(item)) ?? page : page
    const blocks = blocksOf(source).filter(block => block.visible !== false).map(block => english && block.type === 'hero' ? { ...block, props: { ...block.props, title: englishUi.homeTitle, subtitle: englishUi.homeSubtitle, text: '' } } : block)
    const hero = blocks.find(block => block.type === 'hero')
    const nested = hasNestedBlocks(blocks)
    const config = localizedConfig(legacyConfig({ blocks: blocks.flatMap(legacyBlock) }), page)
    const content = nested
      ? renderNestedBlocks(blocks, { root, model, config, descriptions: Object.fromEntries(descriptions()), markdown })
      : renderHomepage(root, config, Object.fromEntries(descriptions()))
    return {
      kind: 'home',
      pageId: page.id,
      path: page.path,
      ...(english ? { locale: 'en' } : {}),
      title: hero?.props?.title || model.site.site.title,
      description: config.site.description,
      content: typeof content === 'string' ? content : `${content.css ? `<style>${content.css}</style>` : ''}${content.html}`,
      pageClass: 'home-cards-page',
      sidebar: false,
      aside: false,
      outline: false,
      hideBreadcrumbs: true
    }
  }

  function renderCategoryPage(page) {
    const config = localizedConfig(legacyConfig(), page)
    const category = config.categories.find(item => item.id === page.categoryId)
    if (!category) throw new Error(`分类不存在：${page.categoryId}`)
    const entries = config.products.filter(product => product.group === category.name).sort((left, right) => (left.order ?? 0) - (right.order ?? 0))
    const products = renderCategoryProductGrid(root, config, entries, Object.fromEntries(descriptions()), { singleRow: ['servos', 'ecosystem'].includes(category.id) })
    const title = isEnglish(page) ? category.name : `${category.name}资料`
    const content = `<h1 id="${escapeHtml(title)}" tabindex="-1"><span data-edit-category="name">${escapeHtml(category.name)}</span>${isEnglish(page) ? '' : '资料'}</h1>\n\n<p class="category-description" data-edit-category="description">${escapeHtml(category.description)}</p>\n\n${products}\n`
    return {
      kind: 'category',
      pageId: page.id,
      path: page.path,
      ...(isEnglish(page) ? { locale: 'en' } : {}),
      categoryId: category.id,
      title,
      description: category.description,
      content: markdown.render(content, { relativePath: `categories/${category.id}.md` }),
      pageClass: 'category-page',
      noindex: category.visible === false,
      sidebar: false,
      aside: false,
      outline: false
    }
  }

  function renderRedirectPage(page) {
    const target = model.pages.pages.find(item => item.id === page.targetPageId)
    if (!target) throw new Error(`重定向目标不存在：${page.targetPageId}`)
    const anchors = { ...(page.anchorTargets ?? {}) }
    return { kind: 'redirect', pageId: page.id, path: page.path, title: page.title, content: '', target: { pageId: target.id, path: target.path }, anchors, preserveHash: page.preserveHash === true }
  }

  // 复用站点共享渲染器：模型字段转换成现有的站点配置语义。
  function legacyConfig({ blocks } = {}) {
    const categoryName = new Map(model.catalog.categories.map(category => [category.id, category.name]))
    return {
      assetUrls,
      resourceDeliveries,
      site: model.site.site,
      homepage: { blocks: blocks ?? [] },
      categories: model.catalog.categories.map(category => ({
        id: category.id,
        name: category.name,
        folder: category.folder,
        description: category.description,
        image: assetValue(category.image),
        visible: category.status === 'visible',
        archived: category.status === 'archived',
        order: category.order
      })).sort((left, right) => (left.order ?? 0) - (right.order ?? 0)),
      products: model.catalog.products.map(product => ({
        slug: product.slug,
        title: product.title,
        group: categoryName.get(product.categoryId) ?? '',
        image: assetValue(product.image),
        description: product.description,
        cardTitle: product.cardTitle,
        cardAction: product.cardAction,
        tags: product.tags ?? [],
        visible: product.status === 'visible',
        archived: product.status === 'archived',
        order: product.order,
        categoryId: product.categoryId
      })).sort((left, right) => (left.order ?? 0) - (right.order ?? 0)),
      layout: model.site.theme.layout
    }
  }

  function assetValue(assetId) {
    if (!assetId) return ''
    return model.assets.assets[assetId]?.value ?? ''
  }

  // 首页区块回写为站点渲染器认识的旧结构；阶段四的自由搭建会替换这一适配层。
  function legacyBlock(block) {
    const props = block.props ?? {}
    const common = { id: block.id, visible: block.visible !== false, style: block.styles ?? {} }
    if (block.type === 'hero') return { ...common, type: 'hero', title: props.title ?? '', subtitle: props.subtitle ?? '', text: props.text ?? '', image: assetValue(props.imageAssetId) }
    if (block.type === 'heading') return { ...common, type: 'heading', title: props.text ?? '' }
    if (block.type === 'rich-text') return { ...common, type: 'rich-text', title: props.title ?? '', text: props.text ?? '' }
    if (block.type === 'image') return { ...common, type: 'image', title: props.title ?? '', image: assetValue(props.assetId), text: props.alt ?? '' }
    if (block.type === 'button') return { ...common, type: 'link', text: props.label ?? '', title: props.title ?? '', href: props.href ?? '' }
    if (block.type === 'category-list') return { ...common, type: 'category-grid', title: props.title ?? '', columns: props.columns ?? 4 }
    if (block.type === 'product-list') return { ...common, type: 'product-grid', title: props.title ?? '', columns: props.columns ?? 2 }
    if (block.type === 'divider') return { ...common, type: 'divider' }
    if (block.type === 'spacer') return { ...common, type: 'spacer' }
    if (['container', 'row', 'column', 'grid'].includes(block.type)) {
      return (block.children ?? []).filter(child => child.visible !== false).flatMap(legacyBlock)
    }
    throw new Error(`站点渲染器暂不支持该区块：${block.type}`)
  }

  // 嵌套区块渲染：容器/行列/网格与样式、断点覆盖；扁平页面仍走站点共享标记以保持逐字节一致。
  function renderNestedBlocks(blocks, ctx) {
    const css = []
    const media = { mobile: '(max-width: 767px)', tablet: '(min-width: 768px) and (max-width: 1023px)', desktop: '(min-width: 1024px)' }
    const categories = ctx.config.categories.filter(category => category.visible !== false && !category.archived)
    const products = ctx.config.products

    function image(assetId, alt) {
      const asset = assetId ? model.assets.assets[assetId] : null
      if (!asset) return ''
      if (asset.kind === 'site-image') return asset.value ? `<img src="${assetData(ctx.root, asset.value, ctx.config)}" alt="${escapeHtml(alt)}" />` : ''
      const routed = assetsByPath.get(asset.source.replace(/^content\//, ''))?.[0]
      const status = routed.resourceDelivery
      const src = resourceUnavailable(status) ? resourcePlaceholder(status, ctx.config.locale) : resourceDownloadUrl(routed)
      return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" data-resource-source="${escapeHtml(resourceSource(asset.source))}"${resourceUnavailable(status) ? ` data-resource-unavailable="true" title="${escapeHtml(resourceStatusMessage(status, ctx.config.locale))}"` : ''} />`
    }

    function renderList(items) {
      return (items ?? []).filter(block => block.visible !== false).map(renderBlock).join('\n')
    }

    function renderBlock(block) {
      const props = block.props ?? {}
      const styles = block.styles ?? {}
      const id = escapeHtml(block.id)
      const declarations = styleDeclarations(styles)
      const wrapper = inner => `<section class="site-editable-block model-block model-${escapeHtml(block.type)}" data-block-id="${id}" style="${declarations}">${inner}</section>`
      for (const [breakpoint, overrides] of Object.entries(block.responsive ?? {})) {
        const rules = styleDeclarations(overrides, true)
        if (rules) css.push(`@media ${media[breakpoint]}{[data-block-id="${id}"]{${rules}}}`)
      }
      if (styles.imageWidth || styles.fit) css.push(`[data-block-id="${id}"] img{${styles.imageWidth ? `width:${styles.imageWidth}%;` : ''}${styles.fit ? `object-fit:${styles.fit};` : ''}}`)

      if (block.type === 'container' || block.type === 'column') return wrapper(renderList(block.children))
      if (block.type === 'row') {
        const count = Math.max(1, (block.children ?? []).length)
        css.push(`[data-block-id="${id}"] .model-row{display:grid;grid-template-columns:repeat(${count},minmax(0,1fr));gap:${styles.gap ?? 16}px}`)
        return wrapper(`<div class="model-row">${renderList(block.children)}</div>`)
      }
      if (block.type === 'grid') {
        const count = Math.max(1, Number(props.columns) || 3)
        css.push(`[data-block-id="${id}"] .model-grid{display:grid;grid-template-columns:repeat(${count},minmax(0,1fr));gap:${styles.gap ?? 16}px}`)
        return wrapper(`<div class="model-grid">${renderList(block.children)}</div>`)
      }
      if (block.type === 'hero') return wrapper(`<div class="home-hero">${image(props.imageAssetId, '')}<h1 data-edit-field="title">${escapeHtml(props.title ?? '')}</h1>${props.subtitle ? `<p class="home-hero__subtitle" data-edit-field="subtitle">${escapeHtml(props.subtitle)}</p>` : ''}${props.text ? `<p class="home-hero__text" data-edit-field="text">${escapeHtml(props.text)}</p>` : ''}</div>`)
      if (block.type === 'heading') return wrapper(`<h2 data-edit-field="title">${escapeHtml(props.text ?? '')}</h2>`)
      if (block.type === 'rich-text') return wrapper(`${props.title ? `<h2 data-edit-field="title">${escapeHtml(props.title)}</h2>` : ''}${ctx.markdown.render(props.text ?? '')}`)
      if (block.type === 'image') return wrapper(`${props.title ? `<h2 data-edit-field="title">${escapeHtml(props.title)}</h2>` : ''}${image(props.assetId, props.alt ?? props.title ?? '')}`)
      if (block.type === 'button') { safeLink(props.href); return wrapper(`<a class="model-button" data-edit-field="label" data-edit-href="${escapeHtml(props.href ?? '#')}" href="${escapeHtml(props.href ?? '#')}">${escapeHtml(props.label ?? '')}</a>`) }
      if (block.type === 'category-list') {
        const cards = categories.map(category => renderHomeCategoryCard(ctx.root, category, ctx.config)).join('\n')
        return wrapper(`${props.title ? `<h2 data-edit-field="title">${escapeHtml(props.title)}</h2>` : ''}<div class="home-category-grid" style="--site-columns:${props.columns ?? 4}">${cards}</div>`)
      }
      if (block.type === 'product-list') {
        const entries = props.categoryId ? products.filter(product => product.categoryId === props.categoryId) : products
        return wrapper(`${props.title ? `<h2 data-edit-field="title">${escapeHtml(props.title)}</h2>` : ''}<div class="category-product-grid" style="--site-columns:${props.columns ?? 2}">${renderProductCards(ctx.root, ctx.config, entries, ctx.descriptions)}</div>`)
      }
      if (block.type === 'divider') return wrapper('<hr />')
      if (block.type === 'spacer') return wrapper(`<div aria-hidden="true" style="height:${styles.height ?? 32}px"></div>`)
      if (block.type === 'raw') return wrapper(props.html ?? '')
      if (block.type === 'chapter-body-slot') return ''
      return wrapper('')
    }

    const html = renderList(blocks)
    css.push('.model-row,.model-grid{min-width:0}.model-block{min-width:0}')
    css.push('@media (max-width: 767px){.model-row,.model-grid{grid-template-columns:1fr}}')
    return { html, css: css.join('\n') }
  }

  function descriptions() {
    if (!descriptionCache) {
      descriptionCache = new Map()
      for (const manual of Object.values(model.manuals)) {
        if (manual.kind !== 'product') continue
        descriptionCache.set(manual.productId, flattenChapters(manual.chapters).map(chapter => chapter.title).join('、'))
      }
    }
    return descriptionCache
  }
  let descriptionCache = null

  return { renderChapter, renderManualPage, renderPage, renderPageByPath, renderHomePage, renderCategoryPage, renderRedirectPage, model }
}

function hasNestedBlocks(blocks) {
  return (blocks ?? []).some(block => ['container', 'row', 'column', 'grid'].includes(block.type) || (block.children ?? []).length > 0)
}

function styleDeclarations(styles = {}) {
  const properties = { width: 'width', maxWidth: 'max-width', margin: 'margin', padding: 'padding', gap: 'gap', radius: 'border-radius', height: 'min-height', fontSize: 'font-size', lineHeight: 'line-height', align: 'text-align', weight: 'font-weight', color: 'color', background: 'background', borderColor: 'border-color', display: 'display' }
  const pixels = new Set(['width', 'maxWidth', 'margin', 'padding', 'gap', 'radius', 'fontSize'])
  return Object.entries(styles).map(([key, value]) => {
    if (!(key in properties)) return ''
    if (pixels.has(key)) return `${properties[key]}:${value}px;`
    return `${properties[key]}:${value};`
  }).filter(Boolean).join('')
}

function withHref(nodes, pagePath) {
  return nodes.map(node => ({ ...node, children: withHref(node.children ?? [], pagePath), href: `${pagePath}#${encodeURIComponent(node.anchor)}` }))
}

function pairedLanguageAnchors(source, target) {
  if (!source || !target) return undefined
  const sourceToc = source.filter(heading => heading.depth <= 3)
  const targetToc = target.filter(heading => heading.depth <= 3)
  const sameToc = sourceToc.length === targetToc.length
    && sourceToc.every((heading, index) => heading.depth === targetToc[index].depth)
  const sameOutline = source.length === target.length
    && source.every((heading, index) => heading.depth === target[index].depth)
  const targetBySlug = new Set(target.map(heading => heading.slug))
  const pairs = sameOutline
    ? source.map((heading, index) => [heading.slug, target[index].slug])
    : sameToc
      ? [
          ...sourceToc.map((heading, index) => [heading.slug, targetToc[index].slug]),
          ...source.filter(heading => heading.depth > 3 && targetBySlug.has(heading.slug)).map(heading => [heading.slug, heading.slug])
        ]
      : source.filter(heading => targetBySlug.has(heading.slug)).map(heading => [heading.slug, heading.slug])
  return pairs.length ? Object.fromEntries(pairs) : undefined
}

// 正文资源路由：相对链接按章节文件位置解析为内容源路径，再映射到模型资源。
function configureAssetRouting(md, assetsByPath) {
  const configured = !!md[CONFIGURED]
  md[CONFIGURED] = assetsByPath
  if (configured) return
  md.core.ruler.push('model-assets', state => {
    const base = state.env.modelBase
    if (!base) return
    const english = state.env.locale === 'en'
    const media = state.env.modelMedia ?? (state.env.modelMedia = { imageIndex: 0, videos: [], videoIds: new Set() })
    const linkVideo = (token, id, url) => {
      token.attrSet('href', `#video-${id}`)
      if (media.videoIds.has(id)) return
      media.videoIds.add(id)
      media.videos.push({ id, url })
    }
    const resolve = target => {
      const clean = target.replace(/^\.\//, '').split(/[?#]/, 1)[0]
      let decoded
      try { decoded = decodeURIComponent(clean) } catch { throw new Error(`${state.env.relativePath}：资源路径编码无效：${target}`) }
      const segments = []
      for (const segment of `${base}/${decoded}`.split('/')) {
        if (!segment || segment === '.') continue
        if (segment === '..') { if (!segments.length) throw new Error(`${state.env.relativePath}：资源路径越界：${target}`); segments.pop(); continue }
        segments.push(segment)
      }
      return segments.join('/')
    }
    const assetOf = target => {
      const source = resolve(target)
      const candidates = md[CONFIGURED].get(source) ?? []
      const asset = candidates.find(item => item.manualId === state.env.modelManualId && (item.locale ?? 'zh-CN') === (english ? 'en' : 'zh-CN'))
        ?? candidates.find(item => (item.locale ?? (item.source.startsWith('content/en/') ? 'en' : 'zh-CN')) === (english ? 'en' : 'zh-CN'))
        ?? candidates[0]
      if (asset) return asset
      const issues = state.env.modelAssetIssues
      if (!issues) throw new Error(`${state.env.relativePath}：找不到源附件 ${target}`)
      if (!issues.some(entry => entry.source === source)) issues.push({ relativePath: state.env.relativePath, target, source })
      return { kind: 'missing', source, filename: target, url: '' }
    }
    const visit = tokens => {
      for (const token of tokens) {
        const attr = token.type === 'image' ? 'src' : token.type === 'link_open' ? 'href' : null
        const value = attr && token.attrGet(attr)
        if (value && attr === 'href' && QINIU_VIDEO_PREFIX.test(value) && VIDEO_EXTENSION.test(value.split(/[?#]/, 1)[0])) {
          const id = `qiniu-${createHash('sha256').update(value).digest('hex').slice(0, 16)}`
          token.attrs = token.attrs.filter(([name]) => !['target', 'rel', 'aria-label'].includes(name))
          linkVideo(token, id, value)
        } else if (value && RELATIVE_ASSET.test(value)) {
          const asset = assetOf(value)
          const pageAsset = { ...asset, resourceDelivery: resourceDeliveryForPage(asset.resourceDelivery, state.env) }
          const unavailable = resourceUnavailable(pageAsset.resourceDelivery)
          token.attrSet('data-resource-source', resourceSource(asset.source))
          if (asset.resourceDelivery) token.attrSet('data-resource-verification', asset.resourceDelivery.verification)
          if (token.type === 'image') {
            const firstImage = media.imageIndex++ === 0
            token.attrSet('alt', md.renderer.renderInlineAsText(token.children ?? [], md.options, state.env))
            if (asset.kind === 'missing' || unavailable) {
              token.attrSet('src', unavailable ? resourcePlaceholder(asset.resourceDelivery, state.env.locale) : MISSING_ASSET)
              if (unavailable) {
                token.attrSet('data-resource-unavailable', 'true')
                token.attrSet('title', resourceStatusMessage(pageAsset.resourceDelivery, state.env.locale))
              }
              token.attrSet('data-missing-asset', asset.source)
            } else {
              token.attrSet('src', `${resourceDownloadUrl(pageAsset)}?preview=1`)
              if (asset.image) {
                token.attrSet('loading', firstImage ? 'eager' : 'lazy')
                token.attrSet('decoding', 'async')
                if (!token.attrGet('width')) {
                  token.attrSet('width', String(asset.image.width))
                  token.attrSet('data-intrinsic-size', 'true')
                  token.attrJoin('style', `--manual-image-natural-width:${asset.image.width}px`)
                  token.attrSet('height', String(asset.image.height))
                }
              }
            }
          } else if (asset.kind === 'missing' || (unavailable && !asset.preview)) {
            token.attrs = (token.attrs ?? []).filter(([name]) => name !== 'href')
            token.attrSet('role', 'link')
            token.attrSet('aria-disabled', 'true')
            token.attrSet('title', resourceStatusMessage(pageAsset.resourceDelivery, state.env.locale) || (english ? 'File unavailable' : '文件暂不可用'))
            token.attrSet('data-missing-asset', asset.source)
          } else if (asset.kind === 'image') {
            token.attrSet('href', `${resourceDownloadUrl(pageAsset)}?preview=1`)
            openNewTab(token)
          } else if (asset.kind === 'video') {
            linkVideo(token, asset.id, resourceDownloadUrl(pageAsset))
          } else if (asset.preview) {
            token.attrSet('href', asset.preview)
            openNewTab(token, `${asset.filename}${english ? ', opens in a new tab' : '，新标签页预览'}`)
            token.attrSet('title', english ? 'Preview (opens in a new tab)' : '预览（新标签页打开）')
          } else {
            token.attrSet('href', resourceDownloadUrl(pageAsset))
            openNewTab(token, `${asset.filename}${english ? ', opens in a new tab' : '，新标签页打开'}`)
          }
        }
        if (token.children) visit(token.children)
      }
    }
    const output = []
    let depth = 0
    const pending = []
    for (const token of state.tokens) {
      if (token.children) visit(token.children)
      output.push(token)
      depth += token.nesting
      if (depth === 0 && media.videos.length) {
        for (const video of media.videos.splice(0)) {
          const component = new state.Token('html_block', '', 0)
          component.content = `<div data-manual-video="${md.utils.escapeHtml(JSON.stringify(video))}"></div>\n`
          output.push(component)
        }
      }
    }
    state.tokens = output
  })
}

function openNewTab(token, label) {
  token.attrSet('target', '_blank')
  token.attrSet('rel', 'noopener noreferrer')
  if (label) token.attrSet('aria-label', label)
}
