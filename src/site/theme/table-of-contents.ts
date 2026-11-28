import { onPageLoad } from './page-lifecycle'

// Starlight 0.42.6's TOC observers outlive replaced pages. Keep the markup and
// styles, but own the scroll tracking and mobile menu for each route visit.
onPageLoad(() => {
  const controller = new AbortController()
  const { signal } = controller
  const menus = [...document.querySelectorAll<HTMLElement>('starlight-toc, mobile-starlight-toc')]
  const entries = menus.map(menu => ({
    menu,
    links: [...menu.querySelectorAll<HTMLAnchorElement>('a')].map(link => {
      let id = ''
      try { id = decodeURIComponent(link.hash.slice(1)) } catch {}
      return { link, heading: document.getElementById(id) }
    })
  }))
  let frame = 0
  const update = () => {
    frame = 0
    const offset = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ry-anchor-offset')) || 84
    for (const { menu, links } of entries) {
      let current = links.find(entry => entry.heading)
      for (const entry of links) {
        if (entry.heading && entry.heading.getBoundingClientRect().top <= offset + 2) current = entry
      }
      for (const { link } of links) {
        if (link === current?.link) link.setAttribute('aria-current', 'true')
        else link.removeAttribute('aria-current')
      }
      const nav = menu.closest('.site-toc-sticky')?.querySelector<HTMLElement>('nav')
      if (nav) {
        if (current?.link) {
          const navBounds = nav.getBoundingClientRect()
          const linkBounds = current.link.getBoundingClientRect()
          nav.style.setProperty('--ry-toc-marker-top', `${linkBounds.top - navBounds.top}px`)
          nav.style.setProperty('--ry-toc-marker-height', `${linkBounds.height}px`)
          nav.style.setProperty('--ry-toc-marker-opacity', '1')
        } else {
          nav.style.setProperty('--ry-toc-marker-opacity', '0')
        }
      }
      const display = menu.querySelector('.display-current')
      if (display) display.textContent = current?.link.textContent ?? ''
    }
  }
  const schedule = () => { if (!frame) frame = requestAnimationFrame(update) }
  const observer = new ResizeObserver(schedule)
  const content = document.querySelector('[data-site-content]')
  if (content && entries.length) observer.observe(content)
  window.addEventListener('scroll', schedule, { passive: true, signal })
  window.addEventListener('resize', schedule, { signal })
  const mobile = document.querySelector<HTMLDetailsElement>('#starlight__mobile-toc')
  document.addEventListener('click', event => {
    if (mobile && (!(event.target instanceof Element) || !mobile.contains(event.target) || event.target.closest('a'))) mobile.open = false
  }, { signal })
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !mobile?.open) return
    const focused = mobile.contains(document.activeElement)
    mobile.open = false
    if (focused) mobile.querySelector('summary')?.focus()
  }, { signal })
  update()
  return () => { controller.abort(); observer.disconnect(); cancelAnimationFrame(frame) }
})
