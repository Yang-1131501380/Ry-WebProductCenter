import { onPageLoad } from './page-lifecycle'

async function copyCode(text: string) {
  if (window.isSecureContext && navigator.clipboard) {
    try { await navigator.clipboard.writeText(text); return } catch { /* 兼容 HTTP 局域网和受限剪贴板。 */ }
  }
  const previous = document.activeElement as HTMLElement | null
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.readOnly = true
  textarea.style.cssText = 'position:fixed;left:-9999px;top:0;'
  document.body.append(textarea)
  try {
    textarea.focus({ preventScroll: true })
    textarea.select()
    if (!document.execCommand('copy')) throw new Error('copy failed')
  } finally {
    textarea.remove()
    previous?.focus({ preventScroll: true })
  }
}

onPageLoad(() => {
  const controller = new AbortController()
  const { signal } = controller
  const timers = new Map<HTMLButtonElement, number>()
  document.addEventListener('click', async event => {
    const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('.code-copy') : null
    const block = button?.closest('[data-site-content] .manual-code-block')
    const source = block?.querySelector<HTMLTemplateElement>('.code-copy-source')
    const label = button?.querySelector('[data-copy-label]')
    if (!button || !source || !label || button.disabled) return
    event.preventDefault()
    window.clearTimeout(timers.get(button))
    timers.delete(button)
    button.disabled = true
    let copied = false
    try { await copyCode(source.content.textContent ?? ''); copied = true } catch { /* 在按钮上提示手动复制。 */ }
    finally { button.disabled = false }
    if (signal.aborted) return
    label.textContent = copied ? '已复制' : '复制失败'
    button.title = copied ? '代码已复制' : '浏览器限制了复制，请选中代码手动复制。'
    button.setAttribute('aria-label', button.title)
    timers.set(button, window.setTimeout(() => {
      label.textContent = '复制'
      button.title = '复制代码'
      button.setAttribute('aria-label', '复制代码')
      timers.delete(button)
    }, copied ? 2000 : 4000))
  }, { signal })
  return () => {
    controller.abort()
    timers.forEach(timer => window.clearTimeout(timer))
    timers.clear()
  }
})
