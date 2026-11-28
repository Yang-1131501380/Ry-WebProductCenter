// 无依赖的浏览器控制器：公开站、冻结预览和编辑画布复用。
// 保持函数自包含，冻结预览可以安全地内联同一实现，而不是维护另一套分页。
export function mountCategoryPagination(root = document, { updateHistory = true } = {}) {
  const nav = root.querySelector('[data-category-pagination]')
  const grid = root.querySelector('[data-category-products]')
  const view = root.defaultView
  if (!nav || !grid || !view) return () => {}
  const controller = new view.AbortController()
  const pageCount = Math.max(1, Number(nav.dataset.pageCount) || 1)
  const cards = [...grid.querySelectorAll('[data-product-page]')]
  const status = nav.querySelector('[data-category-page-status]')
  const previous = nav.querySelector('[data-category-page-link="prev"]')
  const next = nav.querySelector('[data-category-page-link="next"]')
  let current = 1
  const requestedPage = () => {
    const value = Number(new URL(view.location.href).searchParams.get('page') || 1)
    return Number.isFinite(value) ? Math.floor(value) : 1
  }
  const pageUrl = page => {
    if (!updateHistory) return `?page=${page}`
    const url = new URL(view.location.href)
    if (page <= 1) url.searchParams.delete('page')
    else url.searchParams.set('page', String(page))
    return `${url.pathname}${url.search}${url.hash}`
  }
  const render = (page, replace = false) => {
    current = Math.max(1, Math.min(pageCount, page))
    cards.forEach(card => { card.hidden = Number(card.dataset.productPage) !== current })
    if (status) status.textContent = (nav.dataset.pageStatusTemplate || '第 {current} / {total} 页').replace('{current}', String(current)).replace('{total}', String(pageCount))
    for (const [link, target, disabled] of [[previous, current - 1, current === 1], [next, current + 1, current === pageCount]]) {
      if (!link) continue
      link.href = pageUrl(Math.max(1, Math.min(pageCount, target)))
      link.setAttribute('aria-disabled', String(disabled))
      if (disabled) link.setAttribute('tabindex', '-1')
      else link.removeAttribute('tabindex')
    }
    if (updateHistory) {
      const target = pageUrl(current)
      if (target !== `${view.location.pathname}${view.location.search}${view.location.hash}`) {
        view.history[replace ? 'replaceState' : 'pushState']({ categoryPage: current }, '', target)
      }
    }
  }
  nav.addEventListener('click', event => {
    const link = event.target.closest?.('[data-category-page-link]')
    if (!link) return
    if (link.getAttribute('aria-disabled') === 'true') { event.preventDefault(); return }
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    render(current + (link.dataset.categoryPageLink === 'prev' ? -1 : 1))
  }, { signal: controller.signal })
  if (updateHistory) view.addEventListener('popstate', () => render(requestedPage(), true), { signal: controller.signal })
  render(updateHistory ? requestedPage() : 1, true)
  return () => controller.abort()
}
