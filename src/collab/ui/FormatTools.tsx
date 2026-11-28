import { useRef, useState } from 'react'
import { useEditorState, type Editor } from '@tiptap/react'
import { Icon, type IconName } from './icons'

export function FormatTools({ editor, language }: { editor: Editor; language?: string }) {
  const qa = useEditorState({ editor, selector: ({ editor: e }) => ({
    table: e.isActive('table'), level: e.isActive('heading') ? e.getAttributes('heading').level : 0,
    active: ['bold', 'highlight', 'code', 'bulletList', 'orderedList', 'manualNote', 'codeBlock'].filter(name => e.isActive(name)),
  }) })
  const [headings, show] = useState(false)
  const picker = useRef<HTMLButtonElement>(null)
  const run = () => editor.chain().focus()
  const button = (icon: IconName, label: string, action: () => unknown, mark?: string, disabled = false, shortcut?: string, text?: string) => <button
    className={text ? 'icon-button named-tool' : 'icon-button'} type="button" title={disabled ? `${label}（表格内不可用）` : shortcut ? `${label}（${shortcut}）` : label}
    aria-label={label} aria-pressed={mark ? qa.active.includes(mark) : undefined} disabled={disabled}
    onMouseDown={e => e.preventDefault()} onClick={action}><Icon name={icon} />{text && <span>{text}</span>}</button>
  return <>
    <div className="tool-group type-picker" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) show(false) }} onKeyDown={e => { if (e.key === 'Escape' && headings) { show(false); picker.current?.focus() } }}>
      <button ref={picker} type="button" className="icon-button" title="段落与标题" aria-label="段落与标题" aria-expanded={headings} onMouseDown={e => e.preventDefault()} onClick={() => { picker.current?.focus(); show(!headings) }}><span>{qa.level ? `标题 ${qa.level}` : '正文'}</span><Icon name="down" /></button>
      {headings && <div className="type-menu" role="group" aria-label="选择段落样式">
        <button onMouseDown={e => e.preventDefault()} onClick={() => { run().setParagraph().run(); show(false) }}>正文</button>
        {([1, 2, 3] as const).map(level => <button key={level} onMouseDown={e => e.preventDefault()} onClick={() => { run().setHeading({ level }).run(); show(false) }}>标题 {level}</button>)}
      </div>}
    </div>
    <div className="tool-group">
      {button('bold', '加粗', () => run().toggleBold().run(), 'bold', false, 'Ctrl/⌘ + B')}
      {button('highlight', '高亮', () => run().toggleHighlight().run(), 'highlight', qa.table)}
      {button('code', '行内代码', () => run().toggleCode().run(), 'code')}
    </div>
    <div className="tool-group">
      {button('list', '无序列表', () => run().toggleBulletList().run(), 'bulletList')}
      {button('ordered', '有序列表', () => run().toggleOrderedList().run(), 'orderedList')}
      {button('note', '提示框', () => editor.isActive('manualNote') ? run().lift('manualNote').run() : run().wrapIn('manualNote', { title: language === 'en' ? 'Note' : '说明' }).run(), 'manualNote', qa.table)}
      {button('codeblock', '代码块', () => run().toggleCodeBlock().run(), 'codeBlock')}
    </div>
    <div className="tool-group">
      {button('table', '插入表格', () => run().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(), undefined, qa.table, undefined, '表格')}
    </div>

  </>
}
