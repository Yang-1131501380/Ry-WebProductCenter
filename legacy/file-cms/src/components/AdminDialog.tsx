import { adminText as uiText } from '../lib/locale'
import React, { useEffect, useId, useRef } from 'react'
import '../styles/admin-dialog.css'

export default function AdminDialog({ title, className = '', open = true, closeDisabled = false, onClose, children }: {
  title: string; className?: string; open?: boolean; closeDisabled?: boolean; onClose: () => void; children: React.ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    if (!open) return
    const element = dialog.current!
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    element.showModal()
    const initial = element.querySelector<HTMLElement>('[autofocus], input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled)') ?? element.querySelector<HTMLElement>('button:not(:disabled)')
    initial?.focus()
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return
      const focusable = [...element.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]:not([tabindex="-1"])')].filter(item => item.getClientRects().length && item.getAttribute('aria-hidden') !== 'true')
      if (!focusable.length) { event.preventDefault(); element.focus(); return }
      const first = focusable[0], last = focusable[focusable.length - 1]
      if (event.shiftKey && (document.activeElement === first || !element.contains(document.activeElement))) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && (document.activeElement === last || !element.contains(document.activeElement))) { event.preventDefault(); first.focus() }
    }
    element.addEventListener('keydown', trapFocus)
    return () => { element.removeEventListener('keydown', trapFocus); element.close(); if (previousFocus?.isConnected) previousFocus.focus() }
  }, [open])
  return <dialog ref={dialog} className={'admin-dialog ' + className} aria-labelledby={titleId} tabIndex={-1} onCancel={event => { event.preventDefault(); if (!closeDisabled) onClose() }}>
    <header><h2 id={titleId}>{title}</h2><button type="button" aria-label={uiText("关闭窗口", "Close window")} disabled={closeDisabled} onClick={onClose}>×</button></header>
    {children}
  </dialog>
}
