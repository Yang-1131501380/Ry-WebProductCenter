import { safeLink } from './config-model.mjs'
import { isEnglish } from './localization.mjs'
import { displayNavigationLabel, tidyNavigationLabel } from './navigation-labels.mjs'

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
export const productModelName = product => tidyNavigationLabel(product.title).replace(/ (灵巧手|二指夹爪|智能交互平台|Dexterous Hand|Two[- ]Finger Gripper|Intelligent Interaction Platform|Servo Drive)$/i, '')

export function pageBreadcrumbs(page = {}, config = {}) {
  const english = isEnglish(page)
  const shortEnglishItem = item => {
    if (!english) return item
    const fullText = String(item.text ?? '')
    const text = displayNavigationLabel(fullText, 'en')
    return { ...item, text, ...(item.title || text === fullText ? {} : { title: fullText }) }
  }
  if (page.breadcrumbs) return page.breadcrumbs.map(shortEnglishItem)
  const home = { text: english ? 'Home' : '首页', href: english ? '/en/index.html' : '/' }
  const product = config.products?.find(product => product.slug === (page.manualProductId ?? page.manualSlug))
  const category = product && config.categories?.find(category => category.id === product.categoryId || category.name === product.group)
  return product && category
    ? [home, shortEnglishItem({ text: category.name, href: `${english ? '/en' : ''}/categories/${category.id}.html` }), shortEnglishItem({ text: productModelName(product), title: product.title, href: `${english ? '/en' : ''}/products/${encodeURIComponent(product.slug)}/index.html` })]
    : [home, shortEnglishItem({ text: page.currentProduct ?? page.title })]
}

export function renderBreadcrumbItems(items, { currentHeading = false } = {}) {
  const separator = '<span class="page-breadcrumbs__separator" aria-hidden="true"><svg width="12" height="18" viewBox="0 0 12 18" fill="none"><path d="m2 1 8 8-8 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></span>'
  return items.map((item, index) => {
    const text = escapeHtml(item.text)
    const title = item.title ? ` title="${escapeHtml(item.title)}"` : ''
    if (index === 0 && ['/', '/en/index.html'].includes(item.href)) return `<a class="page-breadcrumbs__home" href="${item.href}" aria-label="${text}"><svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3 2 11h3v10h5v-7h4v7h5V11h3L12 3Z" /></svg><span class="page-breadcrumbs__text" aria-hidden="true">${text}</span></a>`
    const current = index === items.length - 1
    const tag = current && currentHeading ? 'h1' : 'span'
    const depth = `style="--breadcrumb-depth:${index}" `
    return separator + (current || !item.href
      ? `<${tag} ${depth}class="${current ? 'page-breadcrumbs__current' : 'page-breadcrumbs__label'}"${current ? ' aria-current="page"' : ''}${title}>${text}</${tag}>`
      : `<a ${depth}class="page-breadcrumbs__link" href="${escapeHtml(safeLink(item.href))}"${title}>${text}</a>`)
  }).join('')
}

export function renderBreadcrumb(page = {}, items = pageBreadcrumbs(page)) {
  return page.hideBreadcrumbs ? '<span id="_top"></span>' : `<nav id="_top" class="page-breadcrumbs" aria-label="${isEnglish(page) ? 'Breadcrumb' : '页面路径'}" data-breadcrumb-items="${escapeHtml(JSON.stringify(items))}">${renderBreadcrumbItems(items, { currentHeading: page.pageClass?.includes('downloads-page') })}</nav>`
}
