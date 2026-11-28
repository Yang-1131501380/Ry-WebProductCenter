// The editor canvas and frozen preview embed these functions verbatim.
// Use the supplied document's realm so the same mounts work inside srcdoc.
export function mountBreadcrumbNavigation(document) {
  const window = document.defaultView
  const breadcrumb = document.querySelector('.page-breadcrumbs')
  const panel = breadcrumb?.closest('.content-panel')
  if (!breadcrumb || !panel || breadcrumb.closest('.page--home, .page--category')) return () => {}
  const controller = new window.AbortController(), { signal } = controller
  const root = document.documentElement
  const previousOffset = root.style.getPropertyValue('--ry-anchor-offset')
  const content = document.querySelector('[data-site-content]')
  const headings = content?.matches('.manual-page') ? [...content.querySelectorAll('h1[id], h2[id]')] : []
  const sections = headings.filter(heading => heading.tagName === 'H2')
  const items = JSON.parse(breadcrumb.dataset.breadcrumbItems ?? '[]')
  const english = document.documentElement.lang === 'en'
  const englishShortLabels = new Map([
    ['about this manual', 'About This Manual'],
    ['manual instructions', 'Instructions'],
    ['manual revision status', 'Revision History'],
    ['delivery note', 'In the Box'],
    ['safety instructions (mandatory)', 'Safety Instructions'],
    ['safety instructions (must read)', 'Safety Instructions'],
    ['special notes', 'Notes'],
    ['dexterous hand connection', 'Hand Connection'],
    ['product introduction and quick start', 'Product Intro & Quick Start'],
    ['technical parameters and mechanical data', 'Specs & Mechanical Data'],
    ['technical specifications and parameters', 'Technical Specs & Parameters'],
    ['performance parameters', 'Performance Specs'],
    ['mechanical related parameters', 'Mechanical Specs'],
    ['electrical related parameters', 'Electrical Specs'],
    ['software-related parameters', 'Software Specs'],
    ['sdk and secondary development', 'SDK & Development'],
    ['host computer usage', 'Host Software'],
    ['host computer software usage', 'Host Software'],
    ['detailed functional specifications', 'Functions'],
    ['usage specifications and warranty', 'Usage & Warranty'],
    ['description of common commands and parameters', 'Commands & Parameters'],
    ['shared documentation and downloads', 'Shared Resources'],
    ['related mechanical drawings', 'Mechanical Drawings'],
    ['related to mechanical drawings', 'Mechanical Drawings'],
    ['rules for the dexterous hand physical interface pack and communication protocol', 'Physical Interface Protocol'],
    ['rules for dexterous hand physical interface pack and communication protocol', 'Physical Interface Protocol'],
    ['two-finger gripper physical interface pack rules and communication protocol', 'Physical Interface Protocol']
  ])
  const shorten = value => {
    const label = String(value ?? '').trim()
    if (!english) return label
    return englishShortLabels.get(label.toLowerCase()) ?? label.replace(/\s+(?:Dexterous Hand|Two[- ]Finger Gripper|Intelligent Interaction Platform|Servo Drive)$/i, '')
  }
  const labelFor = heading => shorten(heading.dataset.navigationLabel || [...document.querySelectorAll('starlight-toc a')].find(link => link.getAttribute('href') === `#${encodeURIComponent(heading.id)}`)?.textContent || String(heading.textContent ?? '').replace(/^\s*\d+\s*[.．、]\s*/, '').replace(/[（(]([^（）()]*)[）)]/g, (match, note) => /^\d+$/.test(note.trim()) ? match : '').replace(/[。．：:]+\s*$/, '').trim())
  const fullLabelFor = heading => String(heading.textContent ?? '').replace(/^\s*\d+\s*[.．、]\s*/, '').replace(/[（(]([^（）()]*)[）)]/g, (match, note) => /^\d+$/.test(note.trim()) ? match : '').replace(/[。．：:]+\s*$/, '').trim()
  let currentId = '', frame = 0, closeTimer = 0, label = null, trigger = null, menu = null
  const positionMenu = () => {
    if (!trigger || !menu?.matches(':popover-open')) return
    const bounds = trigger.getBoundingClientRect()
    menu.style.left = `${Math.max(12, Math.min(bounds.left, window.innerWidth - menu.offsetWidth - 12))}px`
    menu.style.top = `${bounds.bottom + 6}px`
  }
  if (headings.length && items.length >= 2) {
    // Keep the home/category markup and turn the product crumb into a link.
    const current = breadcrumb.querySelector('.page-breadcrumbs__current')
    if (current && items.at(-1)?.href) {
      const link = document.createElement('a')
      link.className = 'page-breadcrumbs__link'
      link.style.cssText = current.style.cssText
      link.href = items.at(-1).href
      link.textContent = current.textContent
      current.replaceWith(link)
    }
    const separator = breadcrumb.querySelector('.page-breadcrumbs__separator')?.cloneNode(true)
    if (separator) breadcrumb.append(separator)
    label = document.createElement(sections.length ? 'button' : 'span')
    label.className = 'page-breadcrumbs__current'
    label.style.setProperty('--breadcrumb-depth', String(items.length))
    label.textContent = labelFor(headings[0])
    if (english) label.title = fullLabelFor(headings[0])
    label.setAttribute('aria-current', 'page')
    breadcrumb.append(label)
    if (sections.length) {
      trigger = label
      trigger.type = 'button'
      trigger.classList.add('page-breadcrumbs__section-trigger')
      trigger.setAttribute('aria-expanded', 'false')
      trigger.setAttribute('aria-controls', 'page-breadcrumb-sections')
      trigger.setAttribute('popovertarget', 'page-breadcrumb-sections')
      menu = document.createElement('nav')
      menu.id = 'page-breadcrumb-sections'
      menu.className = 'page-breadcrumbs__sections'
      menu.dataset.breadcrumbSections = ''
      menu.setAttribute('popover', 'auto')
      menu.setAttribute('aria-label', document.documentElement.lang === 'en' ? 'Jump to a section on this page' : '跳转到本页主章节')
      const list = document.createElement('ul')
      for (const heading of sections) {
        const item = document.createElement('li'), link = document.createElement('a')
        link.href = `#${encodeURIComponent(heading.id)}`
        link.textContent = labelFor(heading)
        if (english) link.title = fullLabelFor(heading)
        item.append(link); list.append(item)
      }
      menu.append(list); panel.append(menu)
      const hideMenu = () => { if (menu?.matches(':popover-open')) menu.hidePopover() }
      const openMenu = () => { window.clearTimeout(closeTimer); menu?.showPopover(); positionMenu() }
      const scheduleClose = () => { window.clearTimeout(closeTimer); closeTimer = window.setTimeout(() => { if (!menu?.matches(':focus-within')) hideMenu() }, 150) }
      trigger.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') openMenu() }, { signal })
      trigger.addEventListener('pointerleave', scheduleClose, { signal })
      menu.addEventListener('pointerenter', () => window.clearTimeout(closeTimer), { signal })
      menu.addEventListener('pointerleave', scheduleClose, { signal })
      menu.addEventListener('toggle', () => { trigger?.setAttribute('aria-expanded', String(menu?.matches(':popover-open'))); positionMenu() }, { signal })
      menu.addEventListener('click', event => { if (event.target.closest('a')) hideMenu() }, { signal })
    }
  }
  const update = () => {
    frame = 0; positionMenu()
    if (!headings.length || items.length < 2) return
    const offset = parseFloat(window.getComputedStyle(root).getPropertyValue('--ry-anchor-offset')) || 100
    let current = headings[0]
    for (const heading of headings) { if (heading.getBoundingClientRect().top > offset + 2) break; current = heading }
    if (currentId === current.id) return
    currentId = current.id
    if (label) {
      label.textContent = labelFor(current)
      if (english) label.title = fullLabelFor(current)
    }
    menu?.querySelectorAll('a').forEach(link => { if (link.getAttribute('href') === `#${encodeURIComponent(current.id)}`) link.setAttribute('aria-current', 'location'); else link.removeAttribute('aria-current') })
    breadcrumb.scrollLeft = breadcrumb.scrollWidth
  }
  const schedule = () => { if (!frame) frame = window.requestAnimationFrame(update) }
  const measure = () => {
    const header = document.querySelector('[data-site-frame-header]')
    root.style.setProperty('--ry-anchor-offset', `${Math.ceil((header?.getBoundingClientRect().height ?? 76) + panel.getBoundingClientRect().height + 16)}px`)
    schedule()
  }
  const observer = new window.ResizeObserver(measure)
  observer.observe(panel)
  if (content && headings.length) observer.observe(content)
  window.addEventListener('scroll', schedule, { passive: true, signal })
  window.addEventListener('resize', measure, { signal })
  document.fonts.ready.then(() => { if (!signal.aborted) measure() })
  measure(); update()
  return () => { controller.abort(); observer.disconnect(); window.cancelAnimationFrame(frame); window.clearTimeout(closeTimer); menu?.remove(); if (previousOffset) root.style.setProperty('--ry-anchor-offset', previousOffset); else root.style.removeProperty('--ry-anchor-offset') }
}

export function mountManualDirectory(document) {
  const window = document.defaultView
  const nav = document.querySelector('.manual-sidebar')
  if (!nav) return () => {}
  const href = nav.querySelector('.manual-sidebar__title')?.getAttribute('href')
  if (!href) return () => {}
  const key = `ry-manual-directory:v2:${href}`
  const groups = [...nav.querySelectorAll('details.manual-group')]
  const groupKey = group => group.querySelector('summary a')?.getAttribute('href')?.split('#')[0]
  let saved = {}
  const restore = () => {
    try { const parsed = JSON.parse(window.localStorage.getItem(key) ?? '{}'); if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) saved = parsed } catch { /* Optional browser storage. */ }
    for (const group of groups) if (typeof saved[groupKey(group)] === 'boolean') group.open = saved[groupKey(group)]
  }
  restore()
  const controller = new window.AbortController()
  const save = () => {
    saved = { ...saved, ...Object.fromEntries(groups.flatMap(group => groupKey(group) ? [[groupKey(group), group.open]] : [])) }
    try { window.localStorage.setItem(key, JSON.stringify(saved)) } catch { /* Optional browser storage. */ }
  }
  nav.addEventListener('toggle', event => {
    if (event.target instanceof window.HTMLDetailsElement && event.target.matches('.manual-group')) save()
  }, { capture: true, signal: controller.signal })
  nav.addEventListener('click', event => {
    if (event.target instanceof window.Element && event.target.closest('a')) save()
  }, { capture: true, signal: controller.signal })
  window.addEventListener('pagehide', save, { signal: controller.signal })
  window.addEventListener('pageshow', restore, { signal: controller.signal })
  return () => { save(); controller.abort() }
}
