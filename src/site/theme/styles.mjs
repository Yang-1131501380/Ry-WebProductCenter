// Page styles are appended after the shared entry by each rendering adapter.
export const SITE_STYLE_ENTRY = 'src/site/theme/style.css'
export const PAGE_STYLE_FILES = Object.freeze({
  home: 'src/site/theme/styles/home.css',
  category: 'src/site/theme/styles/category.css',
  downloads: 'src/site/theme/styles/download-center.css',
  'file-preview': 'src/site/theme/styles/file-preview.css'
})

export function pageStyleFiles(page = {}) {
  if (page.filePreview) return [PAGE_STYLE_FILES['file-preview']]
  const classes = (page.pageClass ?? '').split(/\s+/)
  const kind = classes.includes('home-cards-page') || page.kind === 'home' ? 'home'
    : classes.includes('category-page') || page.kind === 'category' ? 'category'
    : classes.includes('downloads-page') || page.kind === 'download' ? 'downloads' : ''
  // Home page models may include a product-list block as well as category cards.
  const files = kind === 'home' ? [PAGE_STYLE_FILES.home, PAGE_STYLE_FILES.category] : kind ? [PAGE_STYLE_FILES[kind]] : []
  if (classes.includes('manual-page') || /<(?:img|video)\b/i.test(page.content ?? '')) files.push(PAGE_STYLE_FILES['file-preview'])
  if (page.locale === 'en') files.push('src/site/theme/styles/english.css')
  return files
}
