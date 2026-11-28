let active: HTMLDialogElement | undefined
document.addEventListener('click', event => {
  const source = event.target instanceof HTMLImageElement ? event.target : undefined
  if (!source?.closest('[data-site-content]') || source.closest('a, .home-product-hero, .home-category-grid, .category-product-grid')) return
  if (active?.open) return
  const dialog = document.createElement('dialog')
  dialog.className = 'image-preview-dialog'
  dialog.setAttribute('aria-label', '图片预览')
  const close = document.createElement('button')
  close.className = 'image-preview-dialog__close'
  close.type = 'button'
  close.setAttribute('aria-label', '关闭图片预览')
  close.textContent = '×'
  const image = document.createElement('img')
  image.className = 'image-preview-dialog__image'
  image.src = source.currentSrc || source.src
  image.alt = source.alt
  dialog.append(close, image)
  const previousTabIndex = source.getAttribute('tabindex')
  source.tabIndex = -1
  dialog.addEventListener('close', () => {
    image.removeAttribute('src')
    dialog.remove()
    active = undefined
    source.focus({ preventScroll: true })
    if (previousTabIndex === null) source.addEventListener('blur', () => source.removeAttribute('tabindex'), { once: true })
    else source.setAttribute('tabindex', previousTabIndex)
  }, { once: true })
  dialog.addEventListener('click', () => dialog.close())
  document.body.append(dialog)
  active = dialog
  dialog.showModal()
})
window.addEventListener('pagehide', () => active?.close())
document.addEventListener('astro:before-swap', () => active?.close())
