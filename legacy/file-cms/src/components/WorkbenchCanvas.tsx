import { adminText as uiText } from '../lib/locale'
import React, { useEffect, useMemo, useRef, useState } from 'react'
import type { Selection } from '../lib/editor'
import { selectionKey } from '../lib/editor'
import { mountBreadcrumbNavigation, mountManualDirectory } from '../../../shared/site/reading-navigation-client.mjs'
import { mountPageFrame } from '../../../shared/site/page-frame-client.mjs'
import { mountCategoryPagination } from '../../../shared/site/category-pagination.mjs'
import { mountLandingLayout } from '../../../shared/site/landing-layout.mjs'

type Props = {
  pageId: string
  html: string
  documentHtml?: string
  css: string
  preview: boolean
  selection: Selection | null
  onSelect: (selection: Selection) => void
  onNavigate: (path: string) => void
  onSave?: () => void
}

export default function WorkbenchCanvas({ pageId, html, documentHtml, css, preview, selection, onSelect, onNavigate, onSave }: Props) {
  const frame = useRef<HTMLIFrameElement | null>(null)
  const frameCleanup = useRef<(() => void) | null>(null)
  const scrollPositions = useRef(new Map<string, { left: number; top: number }>())
  const [viewport, setViewport] = useState('auto')
  const current = useRef({ pageId, preview, onSelect, onNavigate, selection, onSave })
  current.current = { pageId, preview, onSelect, onNavigate, selection, onSave }
  const srcdoc = useMemo(() => documentHtml ?? `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>${css}</style></head><body class="editor-canvas-body">${html}</body></html>`, [css, html, documentHtml])
  const active = selectionKey(selection)

  const bind = () => {
    const document = frame.current?.contentDocument
    if (!document?.body || document.readyState === 'loading' || document.documentElement.dataset.editorBound === 'true') return
    document.documentElement.dataset.editorBound = 'true'
    frameCleanup.current?.()
    const disposeBreadcrumbs = mountBreadcrumbNavigation(document)
    const disposeDirectory = mountManualDirectory(document)
    const disposeFrame = mountPageFrame(document)
    const disposePagination = mountCategoryPagination(document, { updateHistory: false })
    const disposeLanding = mountLandingLayout(document)
    frameCleanup.current = () => { disposeLanding(); disposePagination(); disposeBreadcrumbs(); disposeDirectory(); disposeFrame() }
    const boundPageId = current.current.pageId
    const scroll = scrollPositions.current.get(boundPageId)
    document.addEventListener('scroll', () => {
      const element = document.scrollingElement
      if (element) scrollPositions.current.set(boundPageId, { left: element.scrollLeft, top: element.scrollTop })
    }, true)
    document.body.classList.toggle('editor-canvas-preview', current.current.preview)
    document.addEventListener('click', event => {
      const target = event.target as Element | null
      if (!target || target.closest('button,summary,input,select,textarea')) return
      event.preventDefault()
      event.stopPropagation()
      const anchor = target.closest('a') as HTMLAnchorElement | null
      const href = anchor?.getAttribute('href') ?? ''
      if (href.startsWith('#')) {
        try { document.getElementById(decodeURIComponent(href.slice(1)))?.scrollIntoView() } catch { /* Invalid bookmark. */ }
        return
      }
      if (current.current.preview) {
        if (/^https?:/i.test(href)) window.open(href, '_blank', 'noopener')
        else if (href.startsWith('/') && !href.startsWith('//')) current.current.onNavigate(href.split('#')[0])
        return
      }
      if (/^https?:/i.test(href)) { window.open(href, '_blank', 'noopener'); return }
      if (href.startsWith('/') && !href.startsWith('//')) {
        current.current.onNavigate(href.split('#')[0])
        return
      }
      if (current.current.selection?.kind === 'chapter') return
      current.current.onSelect({ kind: 'page', pageId: current.current.pageId })
    })
    document.addEventListener('keydown', event => {
      // Events from srcdoc belong to the iframe's DOM realm, not the parent window.
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        current.current.onSave?.()
      }
    })
    highlight()
    if (scroll) requestAnimationFrame(() => document.defaultView?.scrollTo(scroll.left, scroll.top))
  }

  const highlight = () => {
    const document = frame.current?.contentDocument
    if (!document?.body) return
    document.body.classList.toggle('editor-canvas-preview', current.current.preview)
    document.querySelectorAll('[data-editor-selected]').forEach(element => element.removeAttribute('data-editor-selected'))
    if (current.current.preview || !selection) return
    let element: Element | null = null
    if (selection.kind === 'product') element = document.querySelector(`[data-product-slug="${cssEscape(selection.productId)}"]`)
    else if (selection.kind === 'chapter' || selection.kind === 'page') element = document.querySelector('article[data-site-content]')
    element?.setAttribute('data-editor-selected', '')
  }

  useEffect(() => () => { frameCleanup.current?.() }, [])
  useEffect(bind, [srcdoc])
  useEffect(highlight, [active, preview, srcdoc])
  useEffect(() => {
    const document = frame.current?.contentDocument
    document?.body?.classList.toggle('editor-canvas-preview', preview)
  }, [preview])

  return <div className="wb-document-viewer"><div className="wb-viewport-tools"><label>{uiText("页面宽度", "Page width")}<select aria-label={uiText("预览页面宽度", "Preview page width")} value={viewport} onChange={event => setViewport(event.target.value)}><option value="auto">{uiText("自适应", "Automatic")}</option><option value="1440">{uiText("桌面 1440px", "Desktop 1440px")}</option><option value="390">{uiText("手机 390px", "Mobile 390px")}</option></select></label></div><div className="wb-canvas-scroll wb-document-scroll"><div className="wb-canvas-frame wb-document-frame" style={viewport === 'auto' ? undefined : { width:Number(viewport) }}><iframe ref={frame} title={uiText("资料页面编辑区", "Documentation editing area")} srcDoc={srcdoc} sandbox="allow-same-origin" onLoad={bind} /></div></div></div>
}

function cssEscape(value: string) {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') return CSS.escape(value)
  return value.replace(/["\\]/g, '\\$&')
}
