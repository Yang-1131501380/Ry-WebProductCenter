import { navigate } from 'astro:transitions/client'
import { onPageLoad } from './page-lifecycle'
import { mountCategoryPagination } from '../../core/site/category-pagination.mjs'
import { mountLandingLayout } from '../../core/site/landing-layout.mjs'
import './image-preview'
import './code-copy'
import './breadcrumbs'
import './table-of-contents'
import './manual-directory'

// Preserve the current theme before the incoming root attributes are painted.
document.addEventListener('astro:before-swap', event => {
  event.newDocument.documentElement.dataset.theme = document.documentElement.dataset.theme
  document.querySelectorAll<HTMLDialogElement>('site-search dialog[open]').forEach(dialog => dialog.close())
  const pane = document.querySelector<HTMLElement>('#starlight__sidebar')
  if (pane?.matches(':popover-open')) pane.hidePopover()
})

onPageLoad(() => {
  const controller = new AbortController()
  const { signal } = controller
  const suppressMenuFocus = new WeakSet<HTMLElement>()
  document.addEventListener('click', event => {
    if (event.target instanceof Element) {
      const languageSwitch = event.target.closest<HTMLAnchorElement>('[data-language-switch]')
      if (languageSwitch && event instanceof MouseEvent && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
        const target = new URL(languageSwitch.href, location.href)
        let anchors: Record<string, string> = {}
        try { anchors = JSON.parse(languageSwitch.dataset.languageAnchorMap ?? '{}') } catch {}
        let currentAnchor = ''
        try { currentAnchor = decodeURIComponent(location.hash.slice(1)) } catch {}
        if (!currentAnchor && window.scrollY > 2) {
          const offset = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ry-anchor-offset')) || 84
          const headings = [...document.querySelectorAll<HTMLElement>('[data-site-content] :is(h1,h2,h3,h4,h5,h6)[id]')]
          const readingEdge = Math.max(offset + 2, innerHeight * 0.8)
          currentAnchor = headings.filter(heading => heading.getBoundingClientRect().top <= readingEdge).at(-1)?.id ?? ''
        }
        let counterpart = anchors[currentAnchor]
        if (!counterpart && currentAnchor) {
          const headings = [...document.querySelectorAll<HTMLElement>('[data-site-content] :is(h1,h2,h3,h4,h5,h6)[id]')]
          const currentIndex = headings.findIndex(heading => heading.id === currentAnchor)
          const currentDepth = currentIndex >= 0 ? Number(headings[currentIndex].tagName.slice(1)) : 0
          for (let index = currentIndex - 1; index >= 0; index--) {
            const heading = headings[index]
            if (Number(heading.tagName.slice(1)) >= currentDepth) continue
            counterpart = anchors[heading.id]
            if (counterpart) break
          }
        }
        target.hash = counterpart ? encodeURIComponent(counterpart) : ''
        event.preventDefault()
        void navigate(target.pathname + target.search + target.hash)
      }
      const link = event.target.closest('.site-product-menu a')
      if (link) link.closest<HTMLDetailsElement>('.site-product-menu')!.open = false
    }
    document.querySelectorAll<HTMLDetailsElement>('.site-product-menu[open],.site-custom-menu[open]').forEach(menu => {
      if (!menu.contains(event.target as Node)) menu.open = false
    })
    if (!(event.target instanceof Element) || !event.target.closest('#starlight__sidebar a')) return
    const pane = document.querySelector<HTMLElement>('#starlight__sidebar')
    if (pane?.matches(':popover-open')) pane.hidePopover()
  }, { signal })
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return
    document.querySelectorAll<HTMLDetailsElement>('.site-product-menu[open],.site-custom-menu[open]').forEach(menu => {
      menu.open = false
      const summary = menu.querySelector<HTMLElement>('summary')
      if (!summary) return
      if (window.matchMedia('(hover: hover) and (pointer: fine)').matches && document.activeElement !== summary) suppressMenuFocus.add(summary)
      summary.focus()
    })
  }, { signal })

  // Pointer devices open the category menus on hover; touch keeps the click toggle.
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    for (const menu of document.querySelectorAll<HTMLDetailsElement>('.site-product-menu, .site-custom-menu')) {
      let closeTimer = 0
      const open = () => {
        clearTimeout(closeTimer)
        document.querySelectorAll<HTMLDetailsElement>('.site-product-menu[open], .site-custom-menu[open]').forEach(other => { if (other !== menu) other.open = false })
        menu.open = true
      }
      const close = () => {
        clearTimeout(closeTimer)
        closeTimer = window.setTimeout(() => {
          if (!menu.matches(':hover, :focus-within')) menu.open = false
        }, 120)
      }
      menu.addEventListener('pointerenter', open, { signal })
      menu.addEventListener('pointerleave', close, { signal })
      menu.addEventListener('focusin', event => {
        if (event.target instanceof HTMLElement && suppressMenuFocus.delete(event.target)) return
        open()
      }, { signal })
      menu.addEventListener('focusout', close, { signal })
    }
  }

  const links = [...document.querySelectorAll<HTMLAnchorElement>('[data-software-anchor]')]
  const headings = links.map(link => document.getElementById(link.dataset.softwareAnchor!))
  let frame = 0
  const update = () => {
    frame = 0
    const offset = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ry-anchor-offset')) || 84
    let current = -1
    headings.forEach((heading, index) => { if (heading && heading.getBoundingClientRect().top <= offset + 2) current = index })
    links.forEach((link, index) => {
      const active = index === current
      link.classList.toggle('active', active)
      if (active) link.setAttribute('aria-current', 'location')
      else link.removeAttribute('aria-current')
    })
  }
  const schedule = () => { if (!frame) frame = requestAnimationFrame(update) }
  const observer = new ResizeObserver(schedule)
  const content = document.querySelector('[data-site-content]')
  if (headings.some(Boolean)) {
    window.addEventListener('scroll', schedule, { passive: true, signal })
    window.addEventListener('resize', schedule, { signal })
    if (content) observer.observe(content)
    update()
  }

  // 左栏仍固定在视窗内，但在全宽页脚进入视窗时让出其实际可见高度。
  const footer = document.querySelector<HTMLElement>('[data-site-footer]')
  const home = document.querySelector<HTMLElement>('[data-home-reference]')
  let footerFrame = 0
  const updateFooter = () => {
    footerFrame = 0
    const bounds = footer?.getBoundingClientRect()
    const visible = bounds ? Math.max(0, Math.min(bounds.height, innerHeight - bounds.top)) : 0
    document.documentElement.style.setProperty('--site-footer-visible-height', `${visible}px`)

  }
  const scheduleFooter = () => { if (!footerFrame) footerFrame = requestAnimationFrame(updateFooter) }
  const footerObserver = new ResizeObserver(scheduleFooter)
  if (footer) footerObserver.observe(footer)
  if (home) footerObserver.observe(home)
  const mainFrame = document.querySelector('.main-frame')
  if (mainFrame) footerObserver.observe(mainFrame)
  window.addEventListener('scroll', scheduleFooter, { passive: true, signal })
  window.addEventListener('resize', scheduleFooter, { signal })
  updateFooter()

  const data = document.querySelector('[data-site-redirects]')
  if (data) {
    const { redirect } = JSON.parse(data.textContent!)
    const followRedirect = () => {
      let anchor = ''
      try { anchor = decodeURIComponent(location.hash.slice(1)) } catch {}
      const target = redirect.anchors?.[anchor]
      const destination = target?.startsWith('/') ? target : redirect.url + (target ? '#' + encodeURIComponent(target) : redirect.preserveHash ? location.hash : '')
      void navigate(destination, { history: 'replace' })
    }
    window.addEventListener('hashchange', followRedirect, { signal })
    followRedirect()
  }
  return () => {
    controller.abort(); observer.disconnect(); cancelAnimationFrame(frame)
    footerObserver.disconnect(); cancelAnimationFrame(footerFrame)
    document.documentElement.style.removeProperty('--site-footer-visible-height')
  }
})


onPageLoad(() => {
  const disposePagination = mountCategoryPagination(document)
  const disposeLanding = mountLandingLayout(document)
  return () => { disposePagination(); disposeLanding() }
})
