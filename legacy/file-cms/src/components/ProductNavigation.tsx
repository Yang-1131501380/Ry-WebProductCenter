import { adminText as uiText } from '../lib/locale'
import { useEffect, useState } from 'react'
import type { Bootstrap, ChapterNode, Selection } from '../lib/editor'
import { groupManualChapters } from '../../../shared/site/manual-groups.mjs'
import { categoryNames, englishProductTitle } from '../../../shared/site/localization.mjs'

type Manual = Bootstrap['manuals'][number]
type Props = { bootstrap: Bootstrap; query: string; selection: Selection | null; onSelect: (selection: Selection) => void; language: string }
export const searchText = (value: string) => value.toLowerCase().replace(/[\s\-()（）_]/g, '')

export default function ProductNavigation({ bootstrap, query, selection, onSelect, language }: Props) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => {
    try { const saved = JSON.parse(localStorage.getItem('ry-editor-tree') ?? '{}'); return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {} } catch { return {} }
  })
  const activeManual = selection?.kind === 'chapter' ? selection.manualId : null
  const activeProduct = selection?.kind === 'product' ? selection.productId : bootstrap.manuals.find(item => item.id === activeManual)?.productId
  const activeCategory = bootstrap.products.find(item => item.id === activeProduct)?.categoryId
  const activeShared = !!activeManual && bootstrap.manuals.some(manual => manual.id === activeManual && !manual.productId)
  useEffect(() => {
    if (activeManual || activeCategory) setExpanded(previous => ({ ...previous, ...(activeManual ? { [`manual:${activeManual}`]: true } : {}), ...(activeCategory ? { [`category:${activeCategory}`]: true } : {}), ...(activeShared ? { 'section:shared': true } : {}) }))
  }, [activeManual, activeCategory, activeShared])
  useEffect(() => { try { localStorage.setItem('ry-editor-tree', JSON.stringify(expanded)) } catch { /* Storage is optional. */ } }, [expanded])
  const toggle = (key: string, defaultOpen = false) => setExpanded(previous => ({ ...previous, [key]: !(previous[key] ?? defaultOpen) }))
  const openChapter = (manual: Manual, chapter: ChapterNode) => onSelect({ kind: 'chapter', manualId: manual.id, chapterId: chapter.id, pageId: bootstrap.pages.find(item => item.kind === 'manual' && item.manualId === manual.id && item.chapterId === chapter.id)?.id ?? '' })
  const openManual = (manual: Manual) => {
    const first = manual.chapters.find(item => item.id === 'index') ?? manual.chapters[0]
    if (!first) return
    setExpanded(previous => ({ ...previous, [`manual:${manual.id}`]: true, ...(!manual.productId ? { 'section:shared': true } : {}) }))
    openChapter(manual, first)
  }
  const productOf = (manual: Manual) => bootstrap.products.find(product => product.id === manual.productId)
  const manuals = bootstrap.manuals.filter(manual => productOf(manual)?.status !== 'deleted')
  const displayTitle = (manual: Manual) => manual.title
  const shared = manuals.filter(manual => !manual.productId)
  const sharedOpen = expanded['section:shared'] ?? true
  const needle = searchText(query.trim())

  if (!manuals.length) return <div className="wb-navigation-empty"><strong>{uiText("当前语言暂无手册", "No manuals in this language")}</strong><p>{uiText("切换内容语言可查看已有资料；界面语言不受影响。", "Choose another content language to browse existing documentation. Interface language stays unchanged.")}</p></div>

  if (needle) {
    const results = manuals.flatMap(manual => {
      const product = productOf(manual)
      const category = bootstrap.categories.find(item => item.id === product?.categoryId)
      const location = category ? categoryName(category.name, category.id, language) : uiText("公共资料", "Shared resources")
      const matches = searchText([manual.title, manual.id, product?.title, product ? englishProductTitle(product) : '', product?.slug, ...(product?.tags ?? [])].filter(Boolean).join(' ')).includes(needle)
      const chapters = chapterPaths(manual.chapters).filter(item => searchText(item.path.join(' / ')).includes(needle))
      return [
        ...(matches ? [{ key: manual.id, title: displayTitle(manual), path: location, action: () => openManual(manual) }] : []),
        ...chapters.map(({ chapter, path }) => ({ key: `${manual.id}/${chapter.id}`, title: chapter.title, path: [location, manual.title, ...path.slice(0, -1)].join(' / '), action: () => openChapter(manual, chapter) }))
      ]
    })
    return <section className="wb-search-results" aria-label={uiText("产品与章节搜索结果", "Product and chapter search results")}><h2>{uiText("产品与章节", "Products and chapters")}</h2><p role="status">{results.length ? uiText(`${results.length} 项匹配`, `${results.length} matches`) : uiText("没有匹配的产品或章节", "No matching products or chapters")}</p>{!results.length ? <p>{uiText("试试产品型号、章节关键词，或缩短搜索内容。", "Try a product model, a chapter keyword, or a shorter search.")}</p> : null}{results.map(result => <button key={result.key} type="button" onClick={result.action}><strong>{result.title}</strong><small>{result.path}</small></button>)}</section>
  }

  function manualEntry(manual: Manual) {
    const open = expanded[`manual:${manual.id}`] ?? false
    const selected = activeManual === manual.id || !!manual.productId && activeProduct === manual.productId
    return <div className="wb-manual" key={manual.id} data-manual-id={manual.id}>
      <div className={`wb-product-row${selected ? ' is-current' : ''}`}>
        <button type="button" className="wb-manual-title" title={displayTitle(manual)} onClick={() => openManual(manual)}>{displayTitle(manual)}</button>
        <button type="button" className="wb-tree-toggle" aria-label={`${open ? uiText("折叠", "Collapse") : uiText("展开", "Expand")} ${manual.title}`} aria-expanded={open} onClick={() => toggle(`manual:${manual.id}`)}><NavigationChevron expanded={open} /></button>
      </div>
      {open ? <div className="wb-chapter-tree">{manual.kind === 'product' ? groupManualChapters(chapterPaths(manual.chapters).map(({ chapter }) => ({ id: chapter.id, text: chapter.navigationTitle || chapter.title, navigationTitle: chapter.navigationTitle, navigationGroup: chapter.navigationGroup, href: chapter.path })), { locale: language }).map(group => group ? <section className={`wb-reading-group${group.children.length === 1 && searchText(group.text) === searchText(group.children[0].text) ? ' has-repeated-title' : ''}`} key={group.id}><h4>{group.text}</h4>{group.children.map(entry => { const node = chapterPaths(manual.chapters).find(({ chapter }) => chapter.id === entry.id)?.chapter; return node ? <ChapterLink key={node.id} node={{ ...node, children: [] }} active={selection?.kind === 'chapter' && selection.manualId === manual.id ? selection.chapterId : null} onSelect={chapter => openChapter(manual, chapter)} /> : null })}</section> : null) : manual.chapters.map(node => <ChapterLink key={node.id} node={node} active={selection?.kind === 'chapter' && selection.manualId === manual.id ? selection.chapterId : null} onSelect={chapter => openChapter(manual, chapter)} />)}</div> : null}
    </div>
  }

  return <>
    {[...bootstrap.categories].sort((left, right) => (left.order ?? 0) - (right.order ?? 0)).map(category => {
      const items = manuals.filter(manual => productOf(manual)?.categoryId === category.id).sort((left, right) => (productOf(left)?.order ?? 0) - (productOf(right)?.order ?? 0))
      const open = expanded[`category:${category.id}`] ?? true
      return <div className="wb-category" key={category.id}><h3><button className="wb-category-toggle" type="button" aria-expanded={open} onClick={() => toggle(`category:${category.id}`, true)}><span>{categoryName(category.name, category.id, language)}</span><small>{items.length}</small><NavigationChevron expanded={open} /></button></h3>{open ? items.map(manualEntry) : null}</div>
    })}
    {shared.length ? <div className="wb-category wb-shared-manuals"><h3><button className="wb-category-toggle" type="button" aria-expanded={sharedOpen} onClick={() => toggle('section:shared', true)}><span>{uiText("公共资料", "Shared resources")}</span><small>{shared.length}</small><NavigationChevron expanded={sharedOpen} /></button></h3>{sharedOpen ? shared.map(manualEntry) : null}</div> : null}
  </>
}

function NavigationChevron({ expanded }: { expanded: boolean }) {
  return <svg className="wb-nav-chevron" data-expanded={expanded} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
}

function categoryName(name: string, id: string, language: string) { return language === 'en' ? (categoryNames as Record<string, string>)[id] ?? name : name }

function ChapterLink({ node, active, onSelect }: { node: ChapterNode; active: string | null; onSelect: (chapter: ChapterNode) => void }) {
  return <><button type="button" className={`wb-chapter-link${active === node.id ? ' selected' : ''}`} aria-current={active === node.id ? 'page' : undefined} onClick={() => onSelect(node)}>{node.navigationTitle || node.title}{node.hidden ? <small className="wb-hidden-label">{uiText("隐藏", "Hidden")}</small> : null}</button>{node.children.length ? <div className="wb-subchapters">{node.children.map(child => <ChapterLink key={child.id} node={child} active={active} onSelect={onSelect} />)}</div> : null}</>
}
function chapterPaths(nodes: ChapterNode[], parents: string[] = []): { chapter: ChapterNode; path: string[] }[] {
  return nodes.flatMap(chapter => [{ chapter, path: [...parents, chapter.title] }, ...chapterPaths(chapter.children, [...parents, chapter.title])])
}
