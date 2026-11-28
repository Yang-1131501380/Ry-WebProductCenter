import { bundleFilename, downloadCategories } from '../../../content/publishing/downloads.mjs'
import { formatBytes } from '../content/file-support.mjs'
import { englishProductTitle, englishUi } from './localization.mjs'
import { manualChapterPath } from '../model/schema.mjs'
import { escapeHtml } from './render.mjs'
function downloadAction(bundle, filename, english) {
  const label = english ? 'Download' : '下载'
  const url = new URL(bundle.url)
  url.search = '?attname=' + encodeURIComponent(filename).replace(/[!'()*]/g, char => '%' + char.charCodeAt(0).toString(16).toUpperCase())
  return `<a class="download-card__button" href="${escapeHtml(url.href)}" data-category-bundle="true" data-static-asset="true"><span class="download-card__label">${label} ${escapeHtml(filename)}</span><span class="download-card__size">(${formatBytes(bundle.size)})</span></a>`
}

export function softwareIndexContent(model, locale) {
  const english = locale === 'en'
  const candidates = Object.values(model.manuals).filter(manual => manual.kind === 'product' && manual.chapters.some(chapter => chapter.id === 'software'))
  const entriesByProduct = new Map()
  for (const manual of candidates) {
    const current = entriesByProduct.get(manual.productId)
    const matchesLocale = (manual.locale ?? 'zh-CN') === locale
    const currentMatchesLocale = current && (current.locale ?? 'zh-CN') === locale
    if (!current || matchesLocale && !currentMatchesLocale) entriesByProduct.set(manual.productId, manual)
  }
  const entries = [...entriesByProduct.values()]
  const links = entries.map(manual => {
    const chapter = manual.chapters.find(item => item.id === 'software')
    const product = model.catalog.products.find(item => item.id === manual.productId)
    const slug = product?.slug ?? manual.productId
    const title = english && product ? englishProductTitle(product) : product?.title ?? manual.title
    const href = english ? `/en/products/${slug}/software.html` : manualChapterPath(manual, chapter.id)
    return `<li><a href="${escapeHtml(href)}">${escapeHtml(title)} · ${english ? 'Software' : '上位机使用'}</a></li>`
  }).join('')
  const heading = english
    ? '<h1>Software documentation</h1><p>Select your model for control software and driver installation guidance.</p>'
    : '<span id="上位机资料"></span><h1>上位机使用说明</h1><p>上位机资料已按产品归入对应手册。</p>'
  return `${heading}<ul>${links}</ul>`
}

// One reading page per model; the sidebar points here instead of a global download overview.
export function downloadsPageForModel(product, bundles = [], { locale, title = '下载中心' } = {}) {
  const english = locale === 'en'
  const sections = downloadCategories.flatMap(category => {
    const bundle = bundles.find(bundle => bundle.category === category.id)
    if (!bundle) return []
    const localized = english ? englishUi.downloadCategories[category.id] : category
    const filename = english ? bundleFilename(bundle.model, localized.title) : bundle.filename
    return `<section class="download-section" data-download-section="${category.id}" aria-labelledby="download-${category.id}"><h2 id="download-${category.id}">${escapeHtml(localized.title)}</h2><p class="download-section__intro">${escapeHtml(localized.description)}</p>${downloadAction(bundle, filename, english)}</section>`
  }).join('\n')
  return `<div class="download-center download-center--model" data-download-center>\n<span id="${escapeHtml(product.slug)}" aria-hidden="true"></span>\n<h1 id="downloads">${escapeHtml(title)}</h1>\n${sections}\n</div>\n`
}
