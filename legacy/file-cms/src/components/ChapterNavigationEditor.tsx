import { adminText as uiText } from '../lib/locale'
import type { ChapterEdit, RenderResult } from '../lib/editor'
import { MANUAL_NAVIGATION_GROUPS } from '../../../shared/site/manual-groups.mjs'
import { tidyNavigationLabel } from '../../../shared/site/navigation-labels.mjs'

type Props = { groupingEditable: boolean; treeEditable: boolean; chapter: ChapterEdit; headings: NonNullable<RenderResult['page']['headings']>; readOnly: boolean; onChange: (patch: Partial<ChapterEdit>) => void; onCommand: (command: string) => void }
const groupTitles: Record<string, string> = { product: 'Product Manual', sdk: 'SDK and Development', protocol: 'Communication Protocol', mechanical: 'Mechanical Resources', faq: 'FAQ' }

export default function ChapterNavigationEditor({ chapter, headings, treeEditable, groupingEditable, readOnly, onChange, onCommand }: Props) {
  return <section className="wb-navigation-editor" aria-label={uiText("目录与章节管理", "Navigation and chapters")}>
    <h3>{uiText("左侧资料目录", "Documentation sidebar")}</h3>
    <fieldset disabled={readOnly}>
      <div className="wb-navigation-fields">
        <label>{uiText("左侧目录名称", "Sidebar label")}<input aria-label={uiText("左侧目录名称", "Sidebar label")} value={chapter.navigationTitle} placeholder={chapter.title} maxLength={200} onChange={event => onChange({ navigationTitle: event.target.value })} /></label>
        <label>{uiText("左侧目录分组", "Sidebar group")}<select aria-label={uiText("左侧目录分组", "Sidebar group")} disabled={!groupingEditable} value={chapter.navigationGroup} onChange={event => onChange({ navigationGroup: event.target.value })}><option value="">{uiText("按阅读版默认分组", "Use default reading groups")}</option>{MANUAL_NAVIGATION_GROUPS.map((group: { id: string; title: string }) => <option value={group.id} key={group.id}>{uiText(group.title, groupTitles[group.id] ?? group.title)}</option>)}</select></label>
        <label className="wb-navigation-visibility"><input type="checkbox" checked={chapter.hidden} onChange={event => onChange({ hidden: event.target.checked })} />{uiText("从左侧目录隐藏", "Hide from sidebar")}</label>
      </div>
      {!groupingEditable ? <p className="wb-hint">{uiText("独立公共手册沿用章节目录，产品分组仅适用于产品手册。", "Standalone manuals use their chapter tree. Product groups apply to product manuals only.")}</p> : null}
      <fieldset className="wb-chapter-commands" aria-label={uiText("章节管理", "Chapter management")} disabled={!treeEditable || readOnly}>
        <button type="button" onClick={() => onCommand('add-sibling')}>{uiText("＋ 新增章节", "＋ Add chapter")}</button>
        <button type="button" onClick={() => onCommand('add-child')}>{uiText("新增子章节", "Add child chapter")}</button>
        <button type="button" onClick={() => onCommand('duplicate')} disabled={chapter.composed}>{uiText("复制章节", "Duplicate chapter")}</button>
        <button type="button" onClick={() => onCommand('up')}>{uiText("上移", "Move up")}</button><button type="button" onClick={() => onCommand('down')}>{uiText("下移", "Move down")}</button>
        <button type="button" className="danger" onClick={() => onCommand('delete')} disabled={chapter.chapterId === 'index'}>{uiText("删除章节", "Delete chapter")}</button>
      </fieldset>
      <p className="wb-hint">{uiText("名称留空时沿用阅读版简写。分组与排序应用到发布后的左侧目录；正文标题和原有锚点保持不变。", "Leave labels empty to use the default. Groups and order apply to the published sidebar; content headings and anchors stay unchanged.")}</p>
      <h3>{uiText("右侧与正文上方目录名称", "Contents and floating navigation labels")}</h3>
      <p className="wb-hint">{uiText("两处目录共用名称；上方悬浮目录列出二级标题，右侧目录列出二、三级标题。新增正文标题保存后会出现在这里。", "Both menus share these labels. The floating menu shows level 2 headings; the contents menu shows levels 2 and 3. Save new headings to list them here.")}</p>
      <div className="wb-heading-labels">{headings.filter(heading => heading.depth >= 2 && heading.depth <= 3).map(heading => <label key={heading.slug} data-heading-anchor={heading.slug}><span>{heading.text}</span><input aria-label={uiText(`目录名称：${heading.text}`, `Navigation label: ${heading.text}`)} maxLength={200} value={chapter.navigationLabels[heading.slug] ?? ''} placeholder={tidyNavigationLabel(heading.text)} onChange={event => { const labels = { ...chapter.navigationLabels }; if (event.target.value.trim()) labels[heading.slug] = event.target.value; else delete labels[heading.slug]; onChange({ navigationLabels: labels }) }} /></label>)}</div>
      {!headings.some(heading => heading.depth >= 2 && heading.depth <= 3) ? <p className="wb-hint">{uiText("本页还没有二、三级标题，可在正文中新增标题后保存。", "This page has no level 2 or 3 headings yet. Add headings and save to list them here.")}</p> : null}
    </fieldset>
  </section>
}
