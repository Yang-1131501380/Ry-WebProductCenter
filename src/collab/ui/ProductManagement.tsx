import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { ProductOptions, SnapshotProduct, SnapshotProductLocale } from '../server/products.ts'
import { ProductLocaleFields } from './ProductLocaleFields.tsx'
import {
  fetchProductOptions,
  isLargeCardImage,
  isValidCardImage,
  newProduct,
  productLanguageLabels,
  saveProductDraft,
  uploadProductCard,
} from './product-api.ts'
import './product-management.css'

function toDraft(product: SnapshotProduct): SnapshotProduct {
  return {
    product_id: product.product_id,
    line: product.line,
    position: product.position,
    card_resource_id: product.card_resource_id,
    locales: product.locales,
  }
}

function SiteDownloadsSection({
  siteDownloads,
  busy,
  onOpen,
}: {
  siteDownloads: ReadonlyMap<string, string>
  busy: boolean
  onOpen: (target: string) => void
}) {
  return (
    <section aria-labelledby="global-download-title">
      <h3 id="global-download-title">全站下载中心</h3>
      {productLanguageLabels.map(([language, label]) => {
        const target = siteDownloads.get(language)
        return (
          <div key={language}>
            {label}{' '}
            {target
              ? <button type="button" disabled={busy} aria-label={`${label}：打开编辑`} onClick={() => onOpen(target)}>打开编辑</button>
              : <small>未关联可用章节</small>}
          </div>
        )
      })}
    </section>
  )
}

function ProductBaseFields({
  options,
  selected,
  draft,
  busy,
  uploading,
  canUpload,
  onChoose,
  onPatch,
  onUpload,
}: {
  options: ProductOptions
  selected: string
  draft: SnapshotProduct
  busy: boolean
  uploading: boolean
  canUpload: boolean
  onChoose: (id: string) => void
  onPatch: (fields: Partial<SnapshotProduct>) => void
  onUpload: (file: File) => void
}) {
  const hasSelectedCard = Boolean(draft.card_resource_id && options.images.some(image => image.resource_id === draft.card_resource_id))
  const uploadHint = uploading ? '正在上传并核验图片…' : canUpload ? '上传后还需保存产品资料。' : '上传需先选有章节的已登记主手册。'
  return (
    <fieldset disabled={busy}>
      <label>维护型号<select value={selected} onChange={e => onChoose(e.target.value)}>
        <option value="">新增型号</option>
        {options.products.map(product => (
          <option key={product.product_id} value={product.product_id}>
            {product.locales.find(locale => locale.name)?.name || product.product_id}（{product.product_id}）
          </option>
        ))}
      </select></label>
      <div className="product-manager-fields">
        <label>稳定型号标识<input required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxLength={120} value={draft.product_id}
          readOnly={Boolean(selected)} onChange={e => onPatch({ product_id: e.target.value })} /><small>创建后固定；改名请修改下方的展示名称。</small></label>
        <label>产品线<input required maxLength={128} value={draft.line} onChange={e => onPatch({ line: e.target.value })} /></label>
        <label>展示顺序<input required type="number" min={0} max={4294967295} step={1}
          value={Number.isNaN(draft.position) ? '' : draft.position} onChange={e => onPatch({ position: e.target.valueAsNumber })} /></label>
      </div>
      <label>卡片图片（两种语言共用）<select value={draft.card_resource_id ?? ''} onChange={e => onPatch({ card_resource_id: e.target.value || null })}>
        <option value="">未关联</option>
        {draft.card_resource_id && !hasSelectedCard && <option value={draft.card_resource_id}>原关联图片不可用</option>}
        {options.images.map(image => <option key={image.resource_id} value={image.resource_id}>{image.filename} · {image.resource_id}</option>)}
      </select><small>从已登记的图片资源中选择。</small></label>
      <label>上传卡片图片<input type="file" accept="image/*" disabled={!canUpload} onChange={e => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (file) onUpload(file)
      }} /><small>{uploadHint}</small></label>
      {hasSelectedCard && draft.card_resource_id &&
        <img className="product-manager-card" src={`/api/resources/${draft.card_resource_id}`} alt="所选卡片图片" />}
    </fieldset>
  )
}

export function ProductManagement({ close, refresh, siteDownloads, openChapter }: {
  close: () => void
  refresh: () => Promise<void>
  siteDownloads: ReadonlyMap<string, string>
  openChapter: (id: string) => boolean
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [options, setOptions] = useState<ProductOptions | null>(null)
  const [loading, setLoading] = useState(true)
  const [reload, setReload] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [selected, select] = useState('')
  const [draft, setDraft] = useState(newProduct)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const busy = saving || uploading

  useEffect(() => { dialog.current?.showModal() }, [])
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    void fetchProductOptions(controller.signal).then(data => {
      if (!controller.signal.aborted) setOptions(data)
    }).catch(err => {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : '无法读取产品资料')
    }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [reload])

  const current = options?.products.find(product => product.product_id === selected)
  const uploadChapter = draft.locales
    .map(locale => options?.chapters.find(chapter => chapter.can_upload && chapter.manual_id === locale.manual_id))
    .find(Boolean)
  const canDiscard = () => !busy && (!dirty || confirm('尚有未保存的产品资料，确定放弃？'))

  function choose(id: string) {
    if (!canDiscard()) return
    const product = options?.products.find(item => item.product_id === id)
    select(id)
    setDraft(product ? toDraft(product) : newProduct())
    setDirty(false)
    setError('')
    setNotice('')
  }

  function patch(fields: Partial<SnapshotProduct>) {
    setDraft(prev => ({ ...prev, ...fields }))
    setDirty(true)
    setNotice('')
  }

  function patchLocale(language: string, fields: Partial<SnapshotProductLocale>) {
    setDraft(prev => ({ ...prev, locales: prev.locales.map(locale => locale.language === language ? { ...locale, ...fields } : locale) }))
    setDirty(true)
    setNotice('')
  }

  async function uploadCard(file: File) {
    if (!uploadChapter || busy) return
    if (!isValidCardImage(file)) {
      setError('请选择常见图片文件。')
      return
    }
    if (isLargeCardImage(file)) setNotice('超过 200 MiB，上传可能较慢。')
    setUploading(true)
    setError('')
    try {
      const { resourceId, filename } = await uploadProductCard(file, uploadChapter.chapter_id)
      setOptions(prev => prev && ({ ...prev, images: [...prev.images.filter(row => row.resource_id !== resourceId), { resource_id: resourceId, filename }] }))
      patch({ card_resource_id: resourceId })
      setNotice('图片已登记；保存产品资料后生效。')
    } catch (err) {
      setError(err instanceof Error ? err.message : '卡片图片上传失败，请重试。')
    } finally { setUploading(false) }
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const saved = await saveProductDraft(selected, draft)
      setOptions(prev => prev && ({
        ...prev,
        products: [...prev.products.filter(product => product.product_id !== saved.product_id), saved]
          .sort((a, b) => a.position - b.position || a.product_id.localeCompare(b.product_id)),
      }))
      select(saved.product_id)
      setDraft(toDraft(saved))
      setDirty(false)
      setNotice('产品资料已存数据库；公开入口将在下次成功发布时更新。')
      void refresh().catch(err => {
        setError(err instanceof Error ? `产品已保存，但刷新工作台列表失败：${err.message}` : '产品已保存，但刷新工作台列表失败，请手动刷新页面。')
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败，请重试。')
    } finally { setSaving(false) }
  }

  return (
    <dialog ref={dialog} className="product-manager" aria-labelledby="product-manager-title" onCancel={event => {
      event.preventDefault()
      if (canDiscard()) close()
    }}>
      <header>
        <h2 id="product-manager-title">产品资料管理</h2>
        <button type="button" disabled={busy} onClick={() => { if (canDiscard()) close() }}>关闭</button>
      </header>
      {error && <p role="alert">{error}</p>}
      {loading && <p role="status">正在读取产品资料…</p>}
      {!options && !loading && <button type="button" onClick={() => setReload(count => count + 1)}>重试</button>}
      <SiteDownloadsSection
        siteDownloads={siteDownloads}
        busy={busy}
        onOpen={target => { if (canDiscard() && openChapter(target)) close() }}
      />
      {options && (
        <form onSubmit={event => { void save(event) }}>
          <ProductBaseFields
            options={options}
            selected={selected}
            draft={draft}
            busy={busy}
            uploading={uploading}
            canUpload={Boolean(uploadChapter)}
            onChoose={choose}
            onPatch={patch}
            onUpload={file => { void uploadCard(file) }}
          />
          {productLanguageLabels.map(([language, label]) => {
            const locale = draft.locales.find(entry => entry.language === language) ?? {
              language, name: '', description: '', manual_id: null, download_chapter_id: null,
            }
            const status = current?.readiness.find(entry => entry.language === language)
            return (
              <ProductLocaleFields
                key={language}
                language={language}
                label={label}
                locale={locale}
                status={status}
                dirty={dirty}
                busy={busy}
                options={options}
                onPatch={patchLocale}
              />
            )
          })}
          <footer>
            <button type="submit" disabled={busy || (!dirty && Boolean(selected))}>{saving ? '正在保存…' : '保存产品资料'}</button>
            {notice && <span role="status">{notice}</span>}
          </footer>
        </form>
      )}
    </dialog>
  )
}
