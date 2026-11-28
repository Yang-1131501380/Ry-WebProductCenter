// One projection of the formal content model for public and draft page chrome.
import { manualDownloadPath } from './manual-groups.mjs'

export function siteConfigFromModel(model) {
  const assetValue = id => model.assets.assets[id]?.value ?? ''
  const categoryNames = new Map(model.catalog.categories.map(category => [category.id, category.name]))
  const pagePaths = new Set(model.pages.pages.map(page => page.path))
  const navigationItem = item => ({
    id: item.id, label: item.label, visible: item.visible !== false,
    type: item.target.kind,
    categoryId: item.target.kind === 'category-menu' ? item.target.categoryId : undefined,
    href: item.target.kind === 'page' ? model.pages.pages.find(page => page.id === item.target.pageId)?.path ?? '/' : item.target.href ?? '',
    children: (item.children ?? []).map(navigationItem)
  })
  const ordered = items => [...items].sort((left, right) => (left.order ?? 0) - (right.order ?? 0))
  return {
    schemaVersion:1,
    site: { ...model.site.site, logo: assetValue(model.site.site.logo) },
    layout: model.site.theme.layout,
    manuals:Object.fromEntries(Object.values(model.manuals).map(manual => [manual.id, { hiddenAnchors:manual.hiddenAnchors ?? [] }])),
    navigation: Object.fromEntries(Object.entries(model.site.navigation.areas).map(([area, items]) => [area, items.map(navigationItem)])),
    categories: ordered(model.catalog.categories).map(category => ({ ...category, image: assetValue(category.image), visible: category.status === 'visible', archived: category.status === 'archived' })),
    products: ordered(model.catalog.products).map(product => ({ ...product, group: categoryNames.get(product.categoryId), image: assetValue(product.image), visible: product.status === 'visible', archived: product.status === 'archived' })),
    downloadSlugs: model.catalog.products.filter(product => pagePaths.has(manualDownloadPath(product.slug))).map(product => product.slug)
  }
}
