// Page chrome is shared by Astro's slot layout, the editor and frozen previews.
import { escapeHtml, assetData, renderSiteLegalFooter } from './render.mjs'
import { safeLink } from './config-model.mjs'
import { projectRoot } from '../filesystem/paths.mjs'
import { pageBreadcrumbs, productModelName, renderBreadcrumb } from './breadcrumbs.mjs'
export { renderBreadcrumb } from './breadcrumbs.mjs'
import { displayNavigationLabel, tidyNavigationLabel } from './navigation-labels.mjs'
import { englishProductTitle, isEnglish, languageLink, localizedConfig } from './localization.mjs'
export { tidyNavigationLabel } from './navigation-labels.mjs'

export const frameSlot = name => `<!--site-slot:${name}-->`
export const splitFrameSlots = html => html.split(/<!--site-slot:([a-z-]+)-->/g)

// The contact panel intentionally follows the supplied dark reference rather
// than the surrounding light/dark theme. Icons are decorative; every row has
// a text label or accessible name.
const contactIcons = {
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 5.2-8 11.5-8 11.5S4 15.2 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.6"/></svg>',
  mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 7 8.5 6 8.5-6"/></svg>',
  globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 4 5.7 4 9s-1.5 6.4-4 9c-2.5-2.6-4-5.7-4-9s1.5-6.4 4-9Z"/></svg>',
  phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.5 16.9v2.6a2 2 0 0 1-2.2 2 19.6 19.6 0 0 1-8.5-3 19.3 19.3 0 0 1-6-6A19.6 19.6 0 0 1 1.8 4a2 2 0 0 1 2-2.2h2.6a2 2 0 0 1 2 1.7c.1.9.3 1.8.6 2.6a2 2 0 0 1-.4 2.1L7.3 9.5a15.8 15.8 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.8.3 1.7.5 2.6.6a2 2 0 0 1 1.7 2Z" transform="translate(1 1) scale(.92)"/></svg>',
  wechat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.2 4.2C5.4 4.2 2.3 6.6 2.3 9.7c0 1.7.9 3.2 2.4 4.2l-.6 2.1 2.4-1.2c.8.2 1.7.3 2.7.3 3.8 0 6.9-2.4 6.9-5.4S13 4.2 9.2 4.2Z"/><path d="M15 10.2c3.4 0 6.2 2.1 6.2 4.8 0 1.5-.8 2.9-2.1 3.8l.5 1.9-2.1-1.1c-.7.2-1.5.3-2.5.3-3.4 0-6.2-2.1-6.2-4.8s2.8-4.9 6.2-4.9Z"/><circle cx="7.2" cy="8.7" r=".8" fill="currentColor" stroke="none"/><circle cx="11.2" cy="8.7" r=".8" fill="currentColor" stroke="none"/></svg>',
  bilibili: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="7" width="19" height="13" rx="4"/><path d="m7 3 3 3M17 3l-3 3M8 12.5v3M16 12.5v3"/></svg>'
}
const contactSocialLinks = {
  xiaohongshu: 'https://www.xiaohongshu.com/user/profile/6819d05e000000000e01c826?xsec_token=YBp1KjQlgjyKmNK0bmLP5-2gBeAAJN0GQyMQkumXRWoAo=&xsec_source=app_share&xhsshare=CopyLink&shareRedId=Nz04Mjw8Sjw-OUpFPEEwPD82QEo4Oj09&apptime=1783406478&share_id=26fb7a97d44c4053af209cf4aaa518e8',
  bilibili: 'https://space.bilibili.com/3546382015138778?spm_id_from=333.337.search-card.all.click'
}

export function pageFrameVariant(page = {}) {
  const classes = (page.pageClass ?? '').split(/\s+/)
  return classes.includes('home-cards-page') || page.kind === 'home' ? 'home'
    : classes.includes('category-page') || page.kind === 'category' ? 'category'
    : classes.includes('downloads-page') || page.kind === 'download' ? 'downloads' : ''
}

export function renderPageFrame({ header, sidebar = '', main, footer = '', mobile, variant = '', locale }) {
  const content = ['home', 'category'].includes(variant)
    ? `<div class="site-landing-viewport" data-site-landing-viewport><div class="site-landing-stage" data-site-landing-stage>${main}</div></div>`
    : main
  return `<div class="page sl-flex${variant ? ` page--${escapeHtml(variant)}` : ''}"><header data-site-frame-header class="header">${header}</header><nav class="sidebar print:hidden" aria-label="${locale === 'en' ? 'Main navigation' : '主导航'}">${mobile ?? renderMobileToggle(locale)}<sl-sidebar-pane popover="auto" id="starlight__sidebar" class="sidebar-pane"><div class="sidebar-content sl-flex">${sidebar}</div></sl-sidebar-pane></nav><div class="main-frame">${content}</div>${footer}</div>`
}
export function renderContentGrid({ hasToc, main, toc = '', className = '' }) {
  return `<div data-site-grid class="site-grid${hasToc ? ' site-grid--toc' : ''}${className ? ` ${escapeHtml(className)}` : ''}"><div data-site-main class="main-pane">${main}</div>${hasToc ? `<aside data-site-toc><div class="site-toc-sticky">${toc}</div></aside>` : ''}</div>`
}
export function renderMobileToggle(locale) {
  return `<button type="button" class="sl-menu-button" popovertarget="starlight__sidebar" aria-label="${locale === 'en' ? 'Open navigation menu' : '打开导航菜单'}"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg></button>`
}
export function renderThemeControl(locale) {
  return `<button class="site-theme-toggle" type="button" role="switch" aria-checked="false" aria-label="${locale === 'en' ? 'Dark mode' : '暗色模式'}"><svg width="28" height="28" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-width="1.7" /><path d="M10 2a8 8 0 0 1 0 16Z" fill="currentColor" /></svg></button>`
}
// The reference navigation artwork carries its own chevron, so the shared SVG
// only has to match its ink box. Stretching the viewBox (desktop header only)
// lets CSS set that box exactly; the mobile drawer keeps the default ratio.
const navChevron = stretch => `<svg class="site-chevron" width="18" height="14" viewBox="0 0 16 16"${stretch ? ' preserveAspectRatio="none"' : ''} fill="currentColor" aria-hidden="true"><path d="m2 4 6 8 6-8Z" /></svg>`
export function renderHeader({ root, config, page = {}, theme = renderThemeControl(page.locale), search = renderSearchControl([], isEnglish(page)) }) {
  config = localizedConfig(config, page)
  const english = isEnglish(page)
  const github = config.site.github ? `<a class="site-github" href="${escapeHtml(safeLink(config.site.github))}" target="_blank" rel="noopener noreferrer" aria-label="${isEnglish(page) ? 'Ruiyan GitHub' : '睿研智控 GitHub'}"><svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 1a11 11 0 0 0-3.48 21.44c.55.1.75-.24.75-.53v-1.87c-3.06.67-3.7-1.3-3.7-1.3-.5-1.27-1.22-1.61-1.22-1.61-1-.68.07-.67.07-.67 1.1.08 1.68 1.13 1.68 1.13.98 1.68 2.58 1.2 3.21.92.1-.71.38-1.2.7-1.47-2.44-.28-5-1.22-5-5.44 0-1.2.43-2.18 1.13-2.95-.11-.28-.49-1.4.11-2.91 0 0 .93-.3 3.03 1.13a10.5 10.5 0 0 1 5.5 0c2.1-1.43 3.02-1.13 3.02-1.13.6 1.51.23 2.63.12 2.9.7.78 1.12 1.76 1.12 2.96 0 4.23-2.57 5.15-5.02 5.43.4.35.75 1.02.75 2.06v2.82c0 .3.2.64.76.53A11 11 0 0 0 12 1Z" /></svg></a>` : ''
  const gitee = `<a class="site-gitee" href="https://gitee.com/ruiyan-intelligent-control" target="_blank" rel="noopener noreferrer" aria-label="${english ? 'Ruiyan Gitee' : '睿研智控 Gitee'}"><img class="site-gitee__light" src="${assetData(root,'reference/gitee.webp',config)}" alt="" width="30" height="30"><img class="site-gitee__dark" src="${assetData(root,'reference/gitee-dark.png',config)}" alt="" width="30" height="30"></a>`
  const language = languageLink(page, assetData(root, `reference/language-${english ? 'en' : 'cn'}.png`,config))
  return `<div data-site-header style="--site-reference-search:url('${assetData(root,english ? 'reference/en/search.webp' : 'reference/search.webp',config)}')"><div class="site-brand"><a class="site-title site-title--reference${english ? ' site-title--logo' : ''}" href="${english ? '/en/index.html' : '/'}" aria-label="${escapeHtml(config.site.title)}"><img src="${assetData(root,english ? 'reference/en/logo.webp' : 'reference/logo.webp',config)}" alt="${english ? 'RUIYAN' : escapeHtml(config.site.title)}" width="${english ? '138' : '278'}" height="32"></a></div>${renderSiteNavigation({ root, config, page, area: 'primary' })}<div class="site-header-spacer"></div><div class="site-header-tools">${renderSiteNavigation({ root, config, page, area: 'utility' })}${gitee}${github}${theme}<div class="site-search">${search}</div>${language}</div></div>`
}
export function renderSiteNavigation({ root = projectRoot, config, page = {}, area = 'all', mobile = false }) {
  config = localizedConfig(config, page)
  const categories = config.categories.filter(item => item.visible !== false && !item.archived)
  const products = config.products.filter(item => item.visible !== false && !item.archived).map(item => isEnglish(page) ? { ...item, title: englishProductTitle(item) } : item)
  // 没有下载中心页面的产品不出现在下载菜单里，避免跳到不存在的页面。
  const downloadable = config.downloadSlugs ? products.filter(item => config.downloadSlugs.includes(item.slug)) : products
  const currentProductSlug = page.manualProductId ?? page.manualSlug
  const items = [...(area !== 'utility' ? config.navigation.primary : []), ...(area !== 'primary' ? config.navigation.utility : [])].filter(item => item.visible !== false)
  let links = items.map(item => {
    const reference = item.type === 'category-menu' && ['hands', 'grippers', 'servos', 'ecosystem'].includes(item.categoryId) ? `category-${item.categoryId}` : item.type === 'contact' ? 'contact' : item.type === 'product-menu' ? 'products' : item.href?.split('#')[0] === '/downloads.html' ? 'downloads' : item.id === 'official' ? 'official' : ''
    if (reference && (!isEnglish(page) || reference.startsWith('category-') || ['contact', 'official'].includes(reference))) item = { ...item, referenceLabel: `<span class="site-nav-label site-nav-label--${reference}" style="--site-reference-label:url('${assetData(root,`reference/${isEnglish(page) ? 'en/' : ''}${reference}.webp`,config)}')">${escapeHtml(item.label)}</span>` }
    if (item.href?.split('#')[0] === '/downloads.html') return `<details class="site-product-menu site-download-menu"><summary${page.path === '/downloads.html' ? ' class="is-current"' : ''}>${item.referenceLabel ?? escapeHtml(item.label)} ${navChevron(!mobile)}</summary><div class="site-product-menu__panel">${categories.map(category => `<section><a class="site-product-menu__category" href="/categories/${escapeHtml(category.id)}.html">${escapeHtml(category.name)}</a>${downloadable.filter(product => product.group === category.name).map(product => `<a href="/products/${escapeHtml(product.slug)}/downloads.html" data-download-link="${escapeHtml(product.slug)}">${escapeHtml(productModelName(product))}</a>`).join('')}${downloadable.some(product => product.group === category.name) ? '' : '<span class="site-product-menu__empty">暂无型号</span>'}</section>`).join('')}</div></details>`
    if (item.type === 'category-menu') {
      const category = categories.find(entry => entry.id === item.categoryId)
      if (!category) return ''
      const entries = products.filter(product => product.group === category.name)
      const active = entries.some(product => product.slug === currentProductSlug)
      const links = entries.map(product => `<a href="/products/${escapeHtml(product.slug)}/index.html"${product.slug === currentProductSlug ? ' class="active" aria-current="page"' : ''}>${escapeHtml(productModelName(product))}</a>`).join('')
      return `<details class="site-product-menu site-category-menu"><summary${active ? ' class="is-current"' : ''}>${item.referenceLabel ?? escapeHtml(item.label)} ${navChevron(!mobile)}</summary><div class="site-product-menu__panel">${links || '<span class="site-product-menu__empty">暂无资料</span>'}</div></details>`
    }
    if (item.type === 'product-menu') return `<details class="site-product-menu"><summary${/\/(products|categories)\//.test(page.path ?? '') ? ' class="is-current"' : ''}>${item.referenceLabel ?? escapeHtml(item.label)} ${navChevron(!mobile)}</summary><div class="site-product-menu__panel">${categories.map(category => `<section><a class="site-product-menu__category" href="/categories/${escapeHtml(category.id)}.html">${escapeHtml(category.name)}</a>${products.filter(product => product.group === category.name).map(product => `<a href="/products/${escapeHtml(product.slug)}/index.html"${product.slug === currentProductSlug ? ' class="active" aria-current="page"' : ''}>${escapeHtml(productModelName(product))}</a>`).join('')}${products.some(product => product.group === category.name) ? '' : '<span class="site-product-menu__empty">暂无资料</span>'}</section>`).join('')}</div></details>`
    if (item.type === 'contact') {
      const site = config.site ?? {}
      const rows = []
      if (site.address) rows.push(`<div class="site-contact-row"><span class="site-contact-icon" aria-hidden="true">${contactIcons.pin}</span><div class="site-contact-value">${escapeHtml(site.address)}</div></div>`)
      if (site.email) rows.push(`<div class="site-contact-row"><span class="site-contact-icon" aria-hidden="true">${contactIcons.mail}</span><div class="site-contact-value"><a href="mailto:${escapeHtml(site.email)}">${escapeHtml(site.email)}</a></div></div>`)
      const official = config.navigation?.utility?.find(entry => entry.id === 'official' && entry.href) ?? config.navigation?.utility?.find(entry => entry.type === 'external' && entry.href)
      if (official?.href) {
        const website = safeLink(official.href)
        const label = website.replace(/^https?:\/\//, '').replace(/\/$/, '')
        rows.push(`<div class="site-contact-row"><span class="site-contact-icon" aria-hidden="true">${contactIcons.globe}</span><div class="site-contact-value"><a href="${escapeHtml(website)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a></div></div>`)
      }
      if (site.phone) {
        const phoneText = site.phone.replace(/\s*\/\s*/g, ' / ')
        const first = site.phone.split(/[\/,，]/)[0].replace(/[^\d+]/g, '')
        const tel = first ? (first.startsWith('+') ? first : `+86${first}`) : ''
        rows.push(`<div class="site-contact-row"><span class="site-contact-icon" aria-hidden="true">${contactIcons.phone}</span><div class="site-contact-value">${tel ? `<a href="tel:${escapeHtml(tel)}">+86 ${escapeHtml(phoneText)}</a>` : `+86 ${escapeHtml(phoneText)}`}</div></div>`)
      }
      const english = isEnglish(page)
      const social = `<div class="site-contact-social">
        <details class="site-contact-wechat">
          <summary class="site-contact-social__button" aria-label="${english ? 'WeChat QR code' : '微信二维码'}" title="${english ? 'WeChat' : '微信'}">${contactIcons.wechat}</summary>
          <div class="site-contact-wechat__qr" role="dialog" aria-label="${english ? 'WeChat QR code' : '微信二维码'}"><img src="${assetData(root,'reference/wechat-qr.webp',config)}" alt="${english ? 'Ruiyan WeChat QR code' : '睿研智控微信二维码'}" width="180" height="180"><span>${english ? 'Scan with WeChat' : '微信扫一扫'}</span></div>
        </details>
        <a class="site-contact-social__button site-contact-social__button--text" href="${escapeHtml(safeLink(contactSocialLinks.xiaohongshu))}" target="_blank" rel="noopener noreferrer" aria-label="小红书" title="小红书"><span class="site-contact-brand-text">小红书</span></a>
        <a class="site-contact-social__button" href="${escapeHtml(safeLink(contactSocialLinks.bilibili))}" target="_blank" rel="noopener noreferrer" aria-label="哔哩哔哩" title="哔哩哔哩">${contactIcons.bilibili}</a>
      </div>`
      return `<details class="site-custom-menu site-contact-menu"><summary>${item.referenceLabel ?? escapeHtml(item.label)} ${navChevron(!mobile)}</summary><div class="site-contact-panel"><div class="site-contact-list">${rows.join('')}</div>${social}</div></details>`
    }
    return navigationItem(item)
  }).join('')
  if (isEnglish(page)) links = links.replaceAll('href="/products/', 'href="/en/products/').replaceAll('href="/categories/', 'href="/en/categories/').replaceAll('href="/downloads.html', 'href="/en/downloads.html').replaceAll('暂无资料', 'No documentation yet').replaceAll('暂无型号', 'No models yet')
  const english = isEnglish(page)
  return `<nav class="site-links site-links--${escapeHtml(area)}${mobile ? ' site-links--mobile' : ''}" aria-label="${mobile ? english ? 'Mobile navigation' : '移动快捷导航' : area === 'utility' ? english ? 'Contact and website' : '联系与官网' : english ? 'Navigation' : '快捷导航'}">${links}</nav>`
}
function navigationItem(item) {
  if (item.visible === false) return ''
  const href = safeLink(item.href || '#')
  const external = /^https?:/.test(href)
  const externalIcon = '<svg class="site-external" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3h7v7M21 3 10 14" /><path d="M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5" /></svg>'
  const anchor = `<a href="${escapeHtml(href)}"${external ? ' class="site-external-link" target="_blank" rel="noopener noreferrer"' : ''}>${item.referenceLabel ?? escapeHtml(item.label)}${external ? externalIcon : ''}</a>`
  return item.children?.length ? `<details class="site-custom-menu"><summary>${item.referenceLabel ?? escapeHtml(item.label)}</summary><div>${anchor}${item.children.map(navigationItem).join('')}</div></details>` : anchor
}

export function renderManualNavigation({ navigation, path: route = '', locale }) {
  const label = locale === 'en' ? 'Manual navigation' : '手册分类'
  const current = href => (href ?? '').split('#')[0].replace(/\.html$/, '').replace(/\/index$/, '').replace(/\/$/, '') === route.replace(/\.html$/, '').replace(/\/index$/, '').replace(/\/$/, '')
  const displayLabel = value => locale === 'en' ? displayNavigationLabel(value, locale) : tidyNavigationLabel(value)
  const tooltip = value => locale === 'en' ? ` title="${escapeHtml(value)}" aria-label="${escapeHtml(value)}"` : ''
  const anchor = item => {
    const fullLabel = item.navigationTitle || item.navigationText || tidyNavigationLabel(item.text)
    return `<a href="${escapeHtml(item.href || `#${encodeURIComponent(item.anchor ?? '')}`)}"${current(item.href) ? ' class="active" aria-current="page"' : ''}${tooltip(fullLabel)}>${escapeHtml(displayLabel(fullLabel))}</a>`
  }
  const children = items => `<ul class="manual-chapters">${items.map(item => `<li>${anchor(item)}</li>`).join('')}</ul>`
  const sectionLink = item => {
    const fullLabel = item.navigationText || tidyNavigationLabel(item.text)
    return `<a href="${escapeHtml(item.href || `#${encodeURIComponent(item.anchor ?? '')}`)}"${tooltip(fullLabel)}>${escapeHtml(displayLabel(fullLabel))}</a>`
  }
  // 展开只保留页面前四个重点小节，避免左栏比正文还长。
  const sections = items => `<ul class="manual-sections">${items.slice(0, 4).map(item => `<li>${sectionLink(item)}</li>`).join('')}</ul>`
  const titleLabel = navigation?.customTitle && locale !== 'en' ? navigation.productTitle : displayLabel(navigation?.productTitle)
  const title = navigation?.productTitle
    ? `<a class="manual-sidebar__title" href="${escapeHtml(navigation.productHref || '#')}"${tooltip(navigation.productTitle)}>${escapeHtml(titleLabel)}</a>`
    : ''
  const groups = (navigation?.chapters ?? []).filter(item => item.group)
  if (groups.length) {
    // 型号名 → 分组 → 页面/章节标题；单页分组直接成为入口，常见问题不再展开。
    const renderGroup = group => {
      if (group.children.length === 1) {
        const child = group.children[0]
        const active = current(child.href)
        if (group.sections && child.children?.length) {
          return `<details class="manual-group manual-group--sections"><summary class="manual-group__summary"><a href="${escapeHtml(child.href)}"${active ? ' class="active" aria-current="page"' : ''}${tooltip(group.text)}>${escapeHtml(displayLabel(group.text))}</a><span class="manual-group__chevron" aria-hidden="true">›</span></summary>${sections(child.children)}</details>`
        }
        return `<a class="manual-group__link${active ? ' active' : ''}"${active ? ' aria-current="page"' : ''} href="${escapeHtml(child.href)}"${tooltip(group.text)}>${escapeHtml(displayLabel(group.text))}</a>`
      }
      const productCurrent = group.children.some(child => current(child.href))
      return `<div class="manual-group manual-group--static${productCurrent ? ' manual-group--current' : ''}"><p class="manual-group__summary"${tooltip(group.text)}>${escapeHtml(displayLabel(group.text))}</p>${children(group.children)}</div>`
    }
    return `<nav class="manual-sidebar" aria-label="${label}">${title}${groups.map(renderGroup).join('')}</nav>`
  }
  return navigation?.chapters?.length || title ? `<nav class="manual-sidebar" aria-label="${label}">${title}${navigation.chapters?.length ? children(navigation.chapters) : ''}</nav>` : ''
}
export function renderPagination({ prev, next, locale }) {
  if (!prev && !next) return ''
  const link = (item, direction) => !item ? '' : `<a class="pager-link" href="${escapeHtml(item.link ?? item.href)}" rel="${direction}"><span class="pager-desc">${locale === 'en' ? direction === 'prev' ? 'Previous' : 'Next' : direction === 'prev' ? '上一页' : '下一页'}</span><span class="link-title">${direction === 'prev' ? '<span aria-hidden="true">« </span>' : ''}${escapeHtml(item.text ?? item.label)}${direction === 'next' ? '<span aria-hidden="true"> »</span>' : ''}</span></a>`
  return `<nav class="pagination-links" aria-label="${locale === 'en' ? 'Chapter pagination' : '章节翻页'}"><div class="pager pager--prev">${link(prev, 'prev')}</div><div class="pager pager--next">${link(next, 'next')}</div></nav>`
}
export function renderToc(page, title = '页面导航') {
  const headings = (page.headings ?? []).filter(item => item.depth >= 2 && item.depth <= 3)
  return `<starlight-toc data-min-h="2" data-max-h="3"><nav aria-labelledby="starlight__on-this-page"><h2 id="starlight__on-this-page">${escapeHtml(title)}</h2><ul>${headings.map(item => {
    const fullLabel = item.text
    const sourceLabel = item.navigationText || (page.locale === 'en' ? fullLabel : tidyNavigationLabel(fullLabel))
    const displayLabel = page.locale === 'en' ? displayNavigationLabel(sourceLabel, page.locale, { toc: true }) : sourceLabel
    const tooltip = page.locale === 'en' ? ` title="${escapeHtml(fullLabel)}" aria-label="${escapeHtml(fullLabel)}"` : ''
    return `<li data-heading-depth="${item.depth}" style="padding-left:${(item.depth - 2) * 14}px"><a href="#${encodeURIComponent(item.slug)}"${tooltip}>${escapeHtml(displayLabel)}</a></li>`
  }).join('')}</ul></nav></starlight-toc>`
}
export function renderSearchControl(pages = [], english = false) {
  const label = english ? 'Search documentation' : '搜索资料'
  return `<site-search><button type="button" data-open-modal aria-label="${label}"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><span>${english ? 'Search' : '搜索'}</span><kbd><kbd>Ctrl</kbd><kbd>K</kbd></kbd></button><dialog data-site-search-dialog><form method="dialog"><input type="search" aria-label="${label}" placeholder="${english ? 'Product or chapter name' : '输入产品或章节名称'}"><button data-close-search>${english ? 'Close' : '关闭'}</button></form><div data-site-search-results>${pages.filter(page => !['redirect', 'generated'].includes(page.kind)).map(page => `<a href="${escapeHtml(page.path)}">${escapeHtml(page.title)}</a>`).join('')}</div></dialog></site-search>`
}

export function renderSitePage({ root, config, page, content = page.content ?? '', pages = [] }) {
  config = localizedConfig(config, page)
  const hasSidebar = page.sidebar !== false && !!page.manualNavigation
  const hasToc = page.outline !== false && !!page.headings?.some(item => item.depth >= 2 && item.depth <= 3)
  const article = `<article data-site-content class="${escapeHtml(page.pageClass ?? '')}">${content}</article>`
  const pagination = renderPagination(page)
  const main = `<main lang="${isEnglish(page) ? 'en' : 'zh-CN'}" dir="ltr"><div class="content-panel"><div class="sl-container">${renderBreadcrumb(page, pageBreadcrumbs(page, config))}</div></div><div class="content-panel"><div class="sl-container"><div class="sl-markdown-content">${article}</div>${pagination ? `<footer>${pagination}</footer>` : ''}</div></div></main>`
  return {
    hasSidebar, hasToc,
    html: renderPageFrame({ variant:pageFrameVariant(page), locale: page.locale, header: renderHeader({ root, config, page, search: renderSearchControl(pages, isEnglish(page)) }), sidebar: `<div data-site-sidebar>${hasSidebar ? renderManualNavigation({ navigation: { ...page.manualNavigation, chapterPages: page.pageClass?.includes('manual-chapter-page') }, path: page.path, locale: page.locale }) : ''}${renderSiteNavigation({ config, page, mobile: true })}</div>`, main: renderContentGrid({ hasToc, main, toc: `<div class="right-sidebar-panel sl-hidden lg:sl-block"><div class="sl-container">${renderToc(page, config.site.tocTitle)}</div></div>` }), footer: renderSiteLegalFooter(config.site) })
  }
}
