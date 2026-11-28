import type { ProductOptions, ProductStatus, SnapshotProductLocale } from '../server/products.ts'
import { downloadLabels, missingLabels } from './product-api.ts'

export function ProductLocaleFields({
  language,
  label,
  locale,
  status,
  dirty,
  busy,
  options,
  onPatch,
}: {
  language: string
  label: string
  locale: SnapshotProductLocale
  status: ProductStatus | undefined
  dirty: boolean
  busy: boolean
  options: ProductOptions
  onPatch: (language: string, fields: Partial<SnapshotProductLocale>) => void
}) {
  const manuals = options.manuals.filter(manual => manual.language === language)
  const chapters = options.chapters.filter(chapter => manuals.some(manual => manual.manual_id === chapter.manual_id))
  return (
    <fieldset disabled={busy}>
      <legend>{label}</legend>
      {status && (
        <div className="product-manager-readiness">
          <strong>{status.missing.length ? '公开入口未齐备' : '公开入口齐备'}{dirty && '（上次保存）'}</strong>
          {status.missing.length > 0 && <ul>{status.missing.map(reason => <li key={reason}>{missingLabels[reason]}</li>)}</ul>}
          <small>下载说明：{downloadLabels[status.download]}。下载关联不影响卡片与型号入口的齐备判断。</small>
        </div>
      )}
      <label>展示名称<input value={locale.name} maxLength={255} onChange={e => onPatch(language, { name: e.target.value })} /></label>
      <label>卡片描述<textarea value={locale.description} maxLength={12000} rows={3} onChange={e => onPatch(language, { description: e.target.value })} /></label>
      <label>主手册<select value={locale.manual_id ?? ''} onChange={e => onPatch(language, { manual_id: e.target.value || null })}>
        <option value="">未关联</option>
        {locale.manual_id && !manuals.some(manual => manual.manual_id === locale.manual_id) && <option value={locale.manual_id}>原关联手册不可用</option>}
        {manuals.map(manual => <option key={manual.manual_id} value={manual.manual_id}>{manual.title} · {manual.manual_id}</option>)}
      </select></label>
      <label>下载说明章节<select
        value={locale.download_chapter_id ?? ''}
        disabled={!chapters.length && !locale.download_chapter_id}
        onChange={e => onPatch(language, { download_chapter_id: e.target.value || null })}
      >
        <option value="" disabled={Boolean(locale.download_chapter_id)}>未关联</option>
        {locale.download_chapter_id && !chapters.some(chapter => chapter.chapter_id === locale.download_chapter_id) &&
          <option value={locale.download_chapter_id}>原关联章节不可用</option>}
        {chapters.map(chapter => <option key={chapter.chapter_id} value={chapter.chapter_id}>{chapter.title} · {chapter.chapter_id}</option>)}
      </select></label>
    </fieldset>
  )
}
