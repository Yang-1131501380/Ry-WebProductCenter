import type { JSONContent } from '@tiptap/core'
import { headingSlug } from '../core/markdown/heading-slug.mjs'
import { MANUAL_NAVIGATION_GROUPS } from '../core/site/manual-groups.mjs'

export type ChapterTreeNode = { chapter_id: string; manual_id: string; parent_id: string | null; position: number }

export function chapterTree<T extends ChapterTreeNode>(items: T[], manualId: string) {
  return Map.groupBy(items.filter(n => n.manual_id === manualId)
    .sort((a, b) => a.position - b.position || a.chapter_id.localeCompare(b.chapter_id)), n => n.parent_id)
}

export function chapterOrder<T extends ChapterTreeNode>(items: T[], manualId: string) {
  const tree = chapterTree(items, manualId)
  const ordered: { node: T; depth: number }[] = []
  function visit(parent: string | null, depth: number) {
    for (const node of tree.get(parent) ?? []) {
      ordered.push({ node, depth })
      visit(node.chapter_id, depth + 1)
    }
  }
  visit(null, 0)
  return ordered
}

const englishTitles: Record<string, string> = {
  product: 'Product Manual', sdk: 'SDK and Development', protocol: 'Communication Protocol',
  mechanical: 'Mechanical Resources', faq: 'FAQ',
}

type ManualNavigation = {
  manual_id: string; language: string; download_chapter_id: string | null; site_download_chapter_id: string | null
}

export function manualTree<T extends ChapterTreeNode & { source_chapter_id?: string | null }>(items: T[], manual: ManualNavigation) {
  const { manual_id, download_chapter_id, site_download_chapter_id } = manual
  const tree = chapterTree(items, manual_id)
  const download = items.find(node => node.manual_id === manual_id && node.chapter_id === download_chapter_id && node.chapter_id !== site_download_chapter_id)
  const visible = (nodes: T[]) => nodes.filter(node => node.chapter_id !== site_download_chapter_id && node !== download)
  // The global chapter has a separate editor entry; keep any child chapters reachable.
  if (site_download_chapter_id && tree.has(site_download_chapter_id)) {
    tree.set(null, [...tree.get(null) ?? [], ...tree.get(site_download_chapter_id) ?? []])
    tree.delete(site_download_chapter_id)
  }
  for (const [parent, nodes] of tree) tree.set(parent, visible(nodes))
  const byGroup = Map.groupBy(tree.get(null) ?? [], node =>
    MANUAL_NAVIGATION_GROUPS.find(group => group.chapters.includes(node.source_chapter_id ?? ''))?.id ?? 'product',
  )
  const groups = MANUAL_NAVIGATION_GROUPS.map(group => {
    const nodes = byGroup.get(group.id) ?? []
    if (group.id === 'product' && download) nodes.push(download)
    return { ...group, nodes, title: manual.language === 'en' ? englishTitles[group.id] : group.title }
  }).filter(group => group.nodes.length)
  return { tree, groups, download }
}

export function fillHeadingAnchors(headings: { anchor: string; title: string }[]) {
  const used = new Set(headings.map(heading => heading.anchor).filter(Boolean))
  for (const heading of headings) {
    if (heading.anchor) continue
    const base = headingSlug(heading.title) || 'section'
    let suffix = 1
    heading.anchor = base
    while (used.has(heading.anchor)) heading.anchor = `${base}-${suffix++}`
    used.add(heading.anchor)
  }
}

const nodeText = (node: JSONContent): string => node.text ?? (node.content ?? []).map(nodeText).join('')

export type ChapterHeading = { id: string; text: string }
export function chapterHeadings(doc: JSONContent): ChapterHeading[] {
  const headings: { anchor: string; title: string; level: number }[] = []
  function visit(node: JSONContent) {
    if (node.type === 'heading') {
      const anchor: unknown = node.attrs?.anchor
      headings.push({ anchor: typeof anchor === 'string' ? anchor : '', title: nodeText(node), level: Number(node.attrs?.level) })
    } else node.content?.forEach(visit)
  }
  visit(doc)
  fillHeadingAnchors(headings)
  return headings.filter(heading => heading.level === 2).map(({ anchor, title }) => ({ id: anchor, text: title }))
}
