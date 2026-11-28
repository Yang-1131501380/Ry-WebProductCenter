import { useEffect, useRef, useState, type ReactNode } from 'react'
import logo from '../../site/theme/assets/reference/logo.webp?inline'
import { Icon } from './icons'
import type { Manual } from './Tree'

type Product = { product_id: string; line: string; locales: { language: string; name: string; manual_id: string | null }[] }

export const productLines = ['灵巧手', '夹爪', '伺服器', '生态产品']
export function ProductBar({ manuals, manual, choose, language, manageProducts, editingProducts, children }: {
  manuals: Manual[]; manual?: Manual; choose: (id: string) => void; language: (lang: string) => void; manageProducts?: () => void; editingProducts: boolean; children: ReactNode
}) {
  const nav = useRef<HTMLElement>(null)
  const canManage = Boolean(manageProducts)
  const [products, setProducts] = useState<Product[]>([])
  useEffect(() => {
    if (!canManage || editingProducts) return
    const ctl = new AbortController()
    void fetch('/api/products', { signal: ctl.signal }).then(async response => {
      if (response.ok) setProducts((await response.json()).products)
    }).catch(() => { /* The chapter catalog is still available. */ })
    return () => ctl.abort()
  }, [canManage, editingProducts])
  const lines = [...new Set([...productLines, ...manuals.map(row => row.product_line || '通用')])]
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      const open = nav.current?.querySelector<HTMLDetailsElement>('details[open]')
      if (open && !open.contains(event.target as Node)) open.open = false
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [])
  return <header className="product-bar">
    <div className="brand"><img src={logo} alt="RUIYAN 睿研智控" /></div>
    {manual && <>
      <nav ref={nav} aria-label="产品类型" className="product-nav">{lines.map(line => {
        const models = products.filter(product => product.line === line).flatMap(product => {
          const locale = product.locales.find(row => row.language === manual.language)
          return locale?.manual_id && manuals.some(m => m.manual_id === locale.manual_id)
            ? [{ id: locale.manual_id, key: product.product_id, title: locale.name || product.product_id }]
            : []
        })
        const entries = [...models, ...manuals.filter(m => m.language === manual.language && (m.product_line || '通用') === line && !models.some(model => model.id === m.manual_id))
          .map(m => ({ id: m.manual_id, key: m.manual_id, title: m.title }))]
        return <details name="product-menu" key={line} className={(manual.product_line || '通用') === line ? 'active-line' : ''}
          onKeyDown={e => { if (e.key === 'Escape') { e.currentTarget.open = false; e.currentTarget.querySelector('summary')?.focus() } }}
          onBlur={e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false }}>
          <summary>{line}<Icon name="down" /></summary>
          <div className="product-menu"><div className="menu-heading">{line}手册 <span>{manual.language === 'en' ? 'EN' : '中文'} · {entries.length}</span></div>
            {entries.length ? entries.map(m => <button type="button" data-manual={m.id} key={m.key}
              aria-current={m.id === manual.manual_id ? 'page' : undefined} onClick={e => {
                const d = e.currentTarget.closest('details')!; d.open = false; d.querySelector('summary')?.focus(); choose(m.id)
              }}><span>{m.title}</span>{m.id === manual.manual_id && <Icon name="check" />}</button>) : <p>当前语言暂无手册</p>}
          </div>
        </details>
      })}</nav>
    </>}
    {(manual || manageProducts) && <div className="product-bar-actions">
      {manageProducts && <button type="button" onClick={manageProducts}>产品资料</button>}
      {manual && <div className="language-switch" role="group" aria-label="手册语言">{['zh-CN', 'en'].map(lang => <button key={lang}
        aria-pressed={manual.language === lang} disabled={lang !== manual.language && !manuals.some(m => m.language === lang && m.manual_id === manual.counterpart_id)} onClick={() => language(lang)}>{lang === 'en' ? 'EN' : '中文'}</button>)}</div>}
    </div>}
    {children}
  </header>
}
