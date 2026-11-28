import { categoryNames, englishProductTitle, englishUi } from './localization.mjs'
import { escapeHtml } from './render.mjs'
import { manualIndexPath } from '../model/schema.mjs'
import { flattenChapters } from '../model/validate.mjs'
import { downloadCategories } from '../../../content/publishing/downloads.mjs'
import { manualPagerPages } from './manual-groups.mjs'
import { downloadsPageForModel, softwareIndexContent } from './downloads-page.mjs'

// 渲染层只消费调用方准备的下载数据，不读取生成目录。
export function renderEnglishPage({ root, model, page, renderManual, categoryBundles }) {
  const product = model.catalog.products.find(item => item.id === page.productId)
  let title = page.title, content = '', noindex = false
  const pageClass = 'manual-page'
  if (page.path === '/en/categories/software.html' || page.sourcePath === '/categories/software.html') {
    title = 'Software documentation'
    content = softwareIndexContent(model, 'en')
  } else if (page.path === '/en/downloads.html') {
    title = 'Downloads'
    const available = new Set(model.pages.pages.filter(item => item.path.startsWith('/en/products/') && item.path.endsWith('/downloads.html') && item.kind === 'download').map(item => item.path.split('/')[3]))
    const groups = model.catalog.categories.filter(item => item.status === 'visible').map(item => {
      const products = model.catalog.products.filter(entry => entry.categoryId === item.id && entry.status === 'visible' && available.has(entry.slug))
      return products.length ? `<section id="models-${escapeHtml(item.id)}"><h2>${escapeHtml(categoryNames[item.id] || item.name)}</h2><ul class="english-downloads">${products.map(entry => `<li id="${escapeHtml(entry.slug)}"><a href="/en/products/${escapeHtml(entry.slug)}/downloads.html">${escapeHtml(englishProductTitle(entry))}</a><span>Downloads</span></li>`).join('')}</ul></section>` : ''
    }).join('')
    content = `<h1>${escapeHtml(title)}</h1><p>Product manuals, software, SDKs and mechanical resources.</p>${groups}`
  } else if (page.kind === 'download') {
    return renderDownloadPage({ root, model, page, renderManual, categoryBundles })
  } else {
    const source = model.manuals[page.sourceManualId]
    const translation = Object.values(model.manuals).find(manual => manual.locale === 'en' && manual.translationOf === page.sourceManualId)
    const chapter = translation && flattenChapters(translation.chapters).find(node => node.id === page.sourceChapterId)
    if (translation && chapter) return renderManual(translation.id, chapter.id)
    title = source ? `${source.title.split(/\s+/)[0]} Documentation` : product ? englishProductTitle(product) : 'English Documentation'
    const url = page.sourcePath || (source ? manualIndexPath(source) : '/')
    content = `<h1>${escapeHtml(title)}</h1><p>${englishUi.untranslated}</p><p><a href="${escapeHtml(url)}" lang="zh-CN">${englishUi.readChinese}</a></p>`
    noindex = true
  }
  return { ...page, locale: 'en', title, description: title, content, pageClass, sidebar: false, outline: false, prev: false, next: false, headings: [], ...(noindex ? { noindex: true } : {}) }
}

// 两种语言的下载页共用资料包、手册目录与正文布局，避免草稿预览再退回占位页。
export function renderDownloadPage({ root, model, page, renderManual, categoryBundles }) {
  const english = page.locale === 'en' || page.path.startsWith('/en/')
  const locale = english ? 'en' : 'zh-CN'
  const slug = page.path.split('/').at(-2)
  const product = model.catalog.products.find(item => item.id === page.productId || item.slug === slug)
  if (!product) throw new Error(`下载页没有所属产品：${page.path}`)
  const manual = Object.values(model.manuals).find(manual => (manual.locale ?? 'zh-CN') === locale && manual.productId === product.id)
  const bundles = (categoryBundles ?? []).filter(bundle => bundle.product === product.slug)
  const categories = downloadCategories.filter(category => bundles.some(bundle => bundle.category === category.id))
  const title = english ? `${englishProductTitle(product)} Downloads` : `${product.title} · 下载中心`
  const navigation = manual ? renderManual(manual.id, manual.chapters[0].id).manualNavigation : null
  const headings = [
    ...categories.map(category => ({ depth: 2, slug: `download-${category.id}`, text: english ? englishUi.downloadCategories[category.id].title : category.title, children: [] }))
  ]
  const pager = manualPagerPages(navigation ?? {})
  const index = pager.findIndex(item => item.id === 'downloads')
  const link = item => item ? { text: item.text, link: item.link } : false
  return {
    ...page, pageId: page.id, locale, title, description: title,
    content: downloadsPageForModel(product, bundles, { locale, title: english ? title : '下载中心' }),
    pageClass: 'manual-page manual-chapter-page downloads-page', manualSlug: manual?.id, manualProductId: product.id,
    currentProduct: english ? englishProductTitle(product) : product.title, manualNavigation: navigation,
    sidebar: !!navigation, outline: headings.length > 0, headings,
    languageAnchorMap: Object.fromEntries(headings.map(heading => [heading.slug, heading.slug])),
    prev: index >= 0 ? link(pager[index - 1]) : false, next: index >= 0 ? link(pager[index + 1]) : false
  }
}
