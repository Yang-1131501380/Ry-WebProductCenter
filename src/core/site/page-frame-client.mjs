// This function is also embedded in standalone frozen previews; keep it self-contained.
export function mountPageFrame(document) {
  const window = document.defaultView
  const controller = new window.AbortController(), { signal } = controller
  const root = document.documentElement, pane = document.getElementById('starlight__sidebar')
  const media = window.matchMedia('(min-width: 997px)')
  const togglePane = () => { document.querySelectorAll('.main-frame,.sl-skip-link').forEach(element => { element.inert = pane?.matches(':popover-open') ?? false }) }
  pane?.addEventListener('toggle', togglePane, { signal })
  const updatePane = () => {
    if (!pane) return
    if (pane.matches(':popover-open')) pane.hidePopover()
    if (media.matches) pane.removeAttribute('popover'); else pane.setAttribute('popover', 'auto')
    togglePane()
  }
  updatePane(); media.addEventListener('change', updatePane, { signal })
  const themeButton = document.querySelector('.site-theme-toggle')
  const syncTheme = () => themeButton?.setAttribute('aria-checked', String(root.dataset.theme === 'dark'))
  syncTheme()
  const tocEntries = Array.from(document.querySelectorAll('starlight-toc a')).map(link => {
    let id = ''
    try { id = decodeURIComponent((link.getAttribute('href') ?? '').split('#')[1] ?? '') } catch { /* Invalid bookmark. */ }
    return { link, heading:document.getElementById(id) }
  })
  const tocNav = document.querySelector('.site-toc-sticky starlight-toc nav')
  const updateToc = () => {
    let current = tocEntries.find(entry => entry.heading)
    const offset = parseFloat(window.getComputedStyle(root).getPropertyValue('--ry-anchor-offset')) || 84
    for (const entry of tocEntries) if (entry.heading && entry.heading.getBoundingClientRect().top <= offset + 2) current = entry
    for (const { link } of tocEntries) {
      if (link === current?.link) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current')
    }
    if (tocNav) {
      if (current?.link) {
        const navBounds = tocNav.getBoundingClientRect()
        const linkBounds = current.link.getBoundingClientRect()
        tocNav.style.setProperty('--ry-toc-marker-top', `${linkBounds.top - navBounds.top}px`)
        tocNav.style.setProperty('--ry-toc-marker-height', `${linkBounds.height}px`)
        tocNav.style.setProperty('--ry-toc-marker-opacity', '1')
      } else {
        tocNav.style.setProperty('--ry-toc-marker-opacity', '0')
      }
    }
  }
  window.addEventListener('scroll', updateToc, { passive:true, signal })
  window.addEventListener('resize', updateToc, { signal })
  const tocObserver = new window.ResizeObserver(updateToc)
  const content = document.querySelector('[data-site-content]')
  if (content && tocEntries.length) tocObserver.observe(content)
  updateToc()
  document.addEventListener('click', event => {
    const target = event.target?.nodeType === 1 ? event.target : event.target?.parentElement
    if (!target) return
    if (target.closest('.site-theme-toggle')) { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; syncTheme() }
    if (target.closest('[data-open-modal]')) document.querySelector('[data-site-search-dialog]')?.showModal()
    if (target.closest('[data-close-search]')) { event.preventDefault(); document.querySelector('[data-site-search-dialog]')?.close() }
    if (target.closest('#starlight__sidebar a') && pane?.matches(':popover-open')) pane.hidePopover()
    document.querySelectorAll('.site-product-menu[open],.site-custom-menu[open]').forEach(menu => { if (!menu.contains(target)) menu.open = false })
  }, { signal })
  document.addEventListener('input', event => {
    if (!event.target.matches('[data-site-search-dialog] input')) return
    const query = event.target.value.toLowerCase().replace(/[\s-]/g, '')
    document.querySelectorAll('[data-site-search-results] a').forEach(link => { link.hidden = !link.textContent.toLowerCase().replace(/[\s-]/g, '').includes(query) })
  }, { signal })
  const footer = document.querySelector('[data-site-footer]')
  const updateFooter = () => {
    const bounds = footer?.getBoundingClientRect()
    root.style.setProperty('--site-footer-visible-height', `${bounds ? Math.max(0, Math.min(bounds.height, window.innerHeight - bounds.top)) : 0}px`)
  }
  window.addEventListener('scroll', updateFooter, { passive: true, signal })
  window.addEventListener('resize', updateFooter, { signal })
  updateFooter()
  return () => { controller.abort(); tocObserver.disconnect() }
}
