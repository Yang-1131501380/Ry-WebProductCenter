// Shared by Astro, sandboxed editor frames and standalone frozen previews.
// Keep this function self-contained so the preview builder can inline it.
export function mountLandingLayout(document) {
  const view = document.defaultView
  const viewport = document.querySelector('[data-site-landing-viewport]')
  const stage = viewport?.querySelector('[data-site-landing-stage]')
  if (!view || !viewport || !stage) return () => {}
  const page = viewport.closest('.page')
  if (!page) return () => {}
  let frame = 0
  const update = () => {
    frame = 0
    if (!viewport.clientWidth || !viewport.clientHeight) return
    // The background covers the whole viewport behind the independent header.
    // Scale text and icons uniformly. Category geometry uses the full viewport
    // dimensions below so its outer spacing follows both window axes.
    const scale = Math.min(viewport.clientWidth / 1920, viewport.clientHeight / 900)
    if (!scale) return
    page.style.setProperty('--site-landing-scale', String(scale))
    page.style.setProperty('--site-landing-top-space', `${(viewport.clientHeight / scale - 900) / 2}px`)
    page.style.setProperty('--site-landing-viewport-width', `${viewport.clientWidth / scale}px`)
    page.style.setProperty('--site-landing-viewport-height', `${viewport.clientHeight / scale}px`)
  }
  const schedule = () => { if (!frame) frame = view.requestAnimationFrame(update) }
  const observer = new view.ResizeObserver(schedule)
  observer.observe(viewport)
  view.addEventListener('resize', schedule)
  update()
  return () => {
    observer.disconnect()
    view.removeEventListener('resize', schedule)
    view.cancelAnimationFrame(frame)
    for (const name of ['scale', 'top-space', 'viewport-width', 'viewport-height']) page.style.removeProperty(`--site-landing-${name}`)
  }
}
