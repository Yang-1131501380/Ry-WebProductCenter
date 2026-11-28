export function pageFrontmatter(rendered, page) {
  const data = rendered.locale === 'en' ? { locale: 'en' } : {}
  if (page.kind === 'home') {
    Object.assign(data, { title: rendered.title, description: rendered.description, prev: false, next: false, sidebar: false, aside: false, outline: false, hideBreadcrumbs: true, pageClass: rendered.pageClass })
  } else if (page.kind === 'category') {
    Object.assign(data, { title: rendered.title, pageClass: rendered.pageClass, prev: false, next: false, sidebar: false, aside: false, outline: false })
    if (rendered.noindex) data.noindex = true
  } else if (page.kind === 'redirect') {
    const url = rendered.target.path
    const anchors = Object.fromEntries(Object.entries(rendered.anchors ?? {}).map(([anchor, href]) => {
      const raw = href.startsWith('/') ? href : href.startsWith(`${url}#`) ? href.slice(url.length + 1) : href.includes('#') ? href.split('#').slice(1).join('#') : href
      try { return [anchor, decodeURIComponent(raw)] } catch { return [anchor, raw] }
    }))
    Object.assign(data, { title: rendered.title, search: false, noindex: true, sidebar: false, outline: false, prev: false, next: false, canonical: url, redirect: { url, anchors, ...(rendered.preserveHash ? { preserveHash: true } : {}) } })
  } else {
    Object.assign(data, {
      title: rendered.title,
      description: rendered.description,
      pageClass: rendered.pageClass,
      manualSlug: rendered.manualSlug,
      ...(rendered.manualProductId ? { manualProductId: rendered.manualProductId } : {}),
      ...(rendered.languageHref ? { languageHref: rendered.languageHref } : {}),
      ...(rendered.languageAnchorMap ? { languageAnchorMap: rendered.languageAnchorMap } : {}),
      chapterAnchor: rendered.chapterAnchor,
      currentProduct: rendered.currentProduct,
      manualNavigation: rendered.manualNavigation,
      prev: rendered.prev ?? false,
      next: rendered.next ?? false
    })
    if (rendered.sidebar === false) data.sidebar = false
    if (rendered.outline === false) data.outline = false
    if (rendered.softwareHeadings !== undefined) data.softwareHeadings = rendered.softwareHeadings
    if (rendered.search !== undefined) data.search = rendered.search
    if (rendered.noindex) data.noindex = true
  }
  return data
}
