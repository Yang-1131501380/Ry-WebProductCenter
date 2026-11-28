// Reference-style grouping for the reading sidebar. Product manuals show the
// current model title, then five sections. Pages stay at the third level; groups
// that need finer navigation (SDK, protocol, mechanical) expand into the page's
// own headings, while 常见问题 stays a single direct entry.
export const MANUAL_NAVIGATION_GROUPS = Object.freeze([
  { id: 'product', title: '产品手册', chapters: ['index', 'software', 'downloads'], sections: false },
  { id: 'sdk', title: 'SDK 与二次开发', chapters: ['sdk'], sections: true },
  { id: 'protocol', title: '通信协议', chapters: ['protocol'], sections: true },
  { id: 'mechanical', title: '机械资料', chapters: ['specifications'], sections: true },
  { id: 'faq', title: '常见问题', chapters: ['faq'], sections: false }
])

export const manualDownloadPath = slug => `/products/${encodeURIComponent(slug)}/downloads.html`

// 上一页/下一页按左栏的分组顺序推进，保证和读者看到的目录一致。
export function manualPagerPages(navigation = {}) {
  const groups = (navigation.chapters ?? []).filter(item => item.group)
  const entries = groups.length ? groups.flatMap(group => group.children) : (navigation.chapters ?? [])
  return entries.map(entry => ({ id: entry.id, text: entry.text, link: (entry.href ?? '').split('#')[0] }))
}

export function groupManualChapters(chapters = [], { downloadsPath, locale } = {}) {
  const titles = locale === 'en' ? { product: 'Product Manual', sdk: 'SDK and Development', protocol: 'Communication Protocol', mechanical: 'Mechanical Resources', faq: 'FAQ' } : {}
  const byId = new Map(chapters.filter(chapter => chapter.id).map(chapter => [chapter.id, chapter]))
  if (downloadsPath && !byId.has('downloads')) byId.set('downloads', { id: 'downloads', text: locale === 'en' ? 'Downloads' : '下载中心', href: downloadsPath, children: [] })
  const entry = (chapter, keepSections) => ({ id: chapter.id, text: chapter.text, ...(chapter.navigationTitle ? { navigationTitle: chapter.navigationTitle } : {}), href: chapter.href, children: keepSections ? (chapter.children ?? []) : [] })
  // Every page joins its group in model order, including newly-created pages.
  // Download is a generated endpoint and always closes the product group.
  const groupFor = chapter => chapter.id === 'downloads' ? 'product' : chapter.navigationGroup || MANUAL_NAVIGATION_GROUPS.find(group => group.chapters.includes(chapter.id))?.id || 'product'
  const groups = MANUAL_NAVIGATION_GROUPS.map(group => {
    const members = [...byId.values()].filter(chapter => groupFor(chapter) === group.id)
    if (group.id === 'product') members.sort((left, right) => Number(left.id === 'downloads') - Number(right.id === 'downloads'))
    const children = members.map(chapter => entry(chapter, group.sections))
    const customTitle = group.id !== 'product' && children.length === 1 ? byId.get(children[0].id)?.navigationTitle : ''
    return children.length ? { id: `group-${group.id}`, text: customTitle || titles[group.id] || group.title, group: true, sections: group.sections, children } : null
  }).filter(Boolean)
  return groups
}
