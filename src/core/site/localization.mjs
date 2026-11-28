// English presentation is derived without mutating the Chinese model.
export const categoryNames = { hands: 'Dexterous Hands', grippers: 'Grippers', servos: 'Servo Drives', ecosystem: 'Ecosystem' }
// Shared English UI resources. Keep catalog IDs, chapter IDs and routes stable.
export const englishUi = Object.freeze({
  homeTitle: 'Ruiyan Product Documentation',
  homeSubtitle: 'Product manuals, SDKs and technical resources',
  home: 'Home',
  browseProducts: 'Browse products',
  viewDocumentation: 'Get Product Document',
  ethercatChannels: { single: 'Single-channel', dual: 'Dual-channel' },
  comingSoon: 'More products coming soon',
  productCardTitles: {
    'aq-servo': 'AQ Series Low-Voltage Servo Drive',
    'ar-servo': 'AR Series Low-Voltage Servo Drive'
  },
  noDocumentation: 'Documentation is coming soon.',
  noResources: 'English resources have not been published for this product yet.',
  untranslated: 'This manual has not been translated into English yet.',
  readChinese: 'Read the Chinese version',
  productPagination: 'Product pages',
  previousPage: 'Previous page',
  nextPage: 'Next page',
  navigation: { hands: 'Hands', grippers: 'Grips', servos: 'Servos', ecosystem: 'Ecosystem', contact: 'Contact', official: 'Website', products: 'Products', downloads: 'Downloads' },
  downloadCategories: {
    software: { title: 'Host Software and Drivers', description: 'Host software installers, debugging tools, and communication drivers.' },
    mechanical: { title: 'Mechanical and Simulation Resources', description: '3D models for mechanical installation and motion simulation.' },
    'sdk-windows': { title: 'Windows Development Resources', description: 'Windows libraries, headers, and development examples.' },
    'sdk-linux': { title: 'Linux Development Resources', description: 'Linux x86/x64 libraries, CAN setup scripts, and development examples.' },
    'sdk-arm': { title: 'Embedded & ARM Development Resources', description: 'ARM/ARM64 libraries and embedded development examples.' },
    actions: { title: 'Hand Motion Groups', description: 'Preset motion files for demonstration and debugging.' },
    config: { title: 'Configuration Files', description: 'Device configuration and third-party integration files.' },
    repair: { title: 'Repair Tools', description: 'Tools to troubleshoot and repair the runtime environment.' }
  },
  categoryDescriptions: {
    hands: 'Dexterous hand manuals, SDKs and technical resources.',
    grippers: 'Gripper manuals, specifications and technical resources.',
    servos: 'Servo drive manuals and technical resources.',
    ecosystem: 'Documentation and technical resources for ecosystem products.'
  }
})
export const englishPath = value => value === '/' ? '/en/index.html' : `/en${value}`
export const chinesePath = value => ['/en', '/en/', '/en/index.html'].includes(value) ? '/' : value.replace(/^\/en(?=\/)/, '')
export const isEnglish = page => page?.locale === 'en' || page?.path?.startsWith('/en/')
export const manualSlug = manual => manual.translationOf || manual.id
export const manualLocale = manual => manual.locale === 'en' ? 'en' : 'zh-CN'
export function englishProductTitle(product) {
  return product.title.replace(/ 灵巧手$/, ' Dexterous Hand').replace(/ 二指夹爪$/, ' Two-Finger Gripper').replace(/ 智能交互平台$/, ' Intelligent Interaction Platform').replace(/伺服器/g, 'Servo Drive').replace(/^(.+?)系列低压伺服驱动器$/, '$1 Series Low-Voltage Servo Drive')
}
export function localizedConfig(config, page = {}) {
  if (!isEnglish(page) || config.locale === 'en') return config
  const names = new Map(config.categories.map(category => [category.name, categoryNames[category.id] || category.id]))
  const item = entry => ({ ...entry, label: englishUi.navigation[entry.categoryId] || englishUi.navigation[entry.id] || entry.label, children: (entry.children || []).map(item) })
  return {
    ...config,
    locale: 'en',
    site: { ...config.site, title: 'Ruiyan Documentation', description: 'Ruiyan product manuals, SDKs, software and technical resources.', tocTitle: 'On Page', contactLabel: englishUi.navigation.contact, footer: '©2025 Shenzhen Ruiyan Intelligent Control Co., Ltd.', address: '23F, Building A, Aote Innovation Center, Nanshan District, Shenzhen, China' },
    categories: config.categories.map(category => ({ ...category, name: categoryNames[category.id] || category.id, description: englishUi.categoryDescriptions[category.id] || `${categoryNames[category.id] || category.id} manuals and technical resources.` })),
    products: config.products.map(product => ({ ...product, title: englishProductTitle(product), group: names.get(product.group) || product.group, description: englishUi.categoryDescriptions[product.categoryId] || 'Product manuals and technical resources.', cardAction: englishUi.viewDocumentation })),
    navigation: Object.fromEntries(Object.entries(config.navigation ?? {}).map(([area, items]) => [area, items.map(item)]))
  }
}
export function languageLink(page = {}, artwork = '') {
  const english = isEnglish(page)
  const currentPath = page.path || (english ? '/en/index.html' : '/')
  const notFound = /^\/(?:en\/)?404(?:\.html)?\/?$/.test(currentPath)
  const switchHref = page.languageHref || (notFound ? english ? '/' : englishPath('/') : english ? chinesePath(currentPath) : englishPath(currentPath))
  const label = english ? 'Switch to Chinese' : '切换到英文'
  const anchors = page.languageAnchorMap && Object.keys(page.languageAnchorMap).length
    ? ` data-language-anchor-map="${escapeHtml(JSON.stringify(page.languageAnchorMap))}"`
    : ''
  const content = artwork
    ? `<img class="site-language-artwork" src="${escapeHtml(artwork)}" alt="" width="219" height="88" />`
    : `<span class="site-language-option" lang="en" aria-hidden="true">${english ? 'EN' : 'CN'}</span>`
  return `<a class="site-language-switch" data-language-switch href="${escapeHtml(switchHref)}"${anchors} hreflang="${english ? 'zh-CN' : 'en'}" aria-label="${label}" title="${label}">${content}</a>`
}

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])

export function previewReturnPath(file = {}) {
  const english = file.locale === 'en'
  const product = (english ? /^\/en\/products\/([^/]+)\/previews\//.exec(file.preview ?? '')?.[1] || file.product?.replace(/-en$/, '') : file.product)?.replace(/-software$/, '')
  return product && !['shared', 'hand'].includes(product) ? `${english ? '/en' : ''}/products/${encodeURIComponent(product)}/downloads.html` : english ? englishPath('/') : '/'
}
