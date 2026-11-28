import type { Pool } from 'mysql2/promise'
import { loadModel } from '../../core/model/model-io.mjs'
import { validateModel } from '../../core/model/validate.mjs'
import { projectRoot } from '../../core/filesystem/paths.mjs'
import { validObjectKey } from '../../core/content/collab-paths.mjs'
import { emptyProductLocale, imageFilename, insertProductLocales, productLanguages, productRows,
  validProductId, withProductTransaction, type SnapshotProduct } from './products.ts'

const migrationId = 'legacy-product-catalog-v1'
type LegacyManual = { id: string; title: string; kind: string; sourceDirectory: string;
  locale?: string; translationOf?: string; productId?: string }
type LegacyProduct = { id: string; slug: string; title: string; cardTitle?: string; description?: string;
  categoryId: string; sourceDirectory: string; image: string; order?: number; softwareSourceIds?: string[] }
type Model = {
  catalog: { products: LegacyProduct[]; categories: { id: string; name: string }[] }
  assets: { assets: Record<string, { sha256?: string }> }
  manuals: Record<string, LegacyManual>
  pages: { pages: { kind: string; path: string }[] }
}
type ManualSource = { manual_id: string; locale: string; source_id: string; directory: string }
type CardSource = { resource_id: string; filename: string; sha256: string; bytes: number; object_key: string }

function selectPrimaryManual(candidates: LegacyManual[], legacy: LegacyProduct, isZh: boolean) {
  const primary = candidates.find(manual => isZh
    ? manual.id === legacy.id || manual.sourceDirectory === legacy.sourceDirectory
    : manual.translationOf === legacy.id)
  return primary ?? (candidates.length === 1 ? candidates[0] : undefined)
}

function buildLegacyLocale(language: (typeof productLanguages)[number], legacy: LegacyProduct, selected: LegacyManual | undefined, manualId: string | null) {
  const isZh = language === 'zh-CN'
  return {
    ...emptyProductLocale(language),
    name: (isZh ? legacy.cardTitle || legacy.title : selected?.title) ?? '',
    description: isZh ? legacy.description ?? '' : '',
    manual_id: manualId,
  }
}

export function planLegacyProducts(model: Model, manuals: ManualSource[], resources: CardSource[]) {
  const definitions = Object.values(model.manuals)
  const languageOf = (manual: (typeof definitions)[number]) => manual.locale ?? 'zh-CN'
  const categoryById = new Map(model.catalog.categories.map(category => [category.id, category]))
  const lookupManual = (locale: string, source: string, directory?: string) => manuals.find(manual =>
    manual.locale === locale && manual.source_id === source) ?? (directory ? manuals.find(manual =>
      manual.locale === locale && manual.directory === directory) : undefined)
  return model.catalog.products.map(legacy => {
    if (!validProductId(legacy.slug)) throw Error(`旧产品 slug 无法用作稳定标识：${legacy.slug}`)
    const category = categoryById.get(legacy.categoryId)
    const image = model.assets.assets[legacy.image] ?? null
    const card = image?.sha256 && resources.find(resource => resource.sha256 === image.sha256 &&
      Number(resource.bytes) > 0 && imageFilename(resource.filename) && validObjectKey(resource.object_key))
    const product: SnapshotProduct = {
      product_id: legacy.slug, line: category?.name ?? legacy.categoryId ?? '',
      position: legacy.order ?? 0, card_resource_id: card ? card.resource_id : null, locales: [],
    }
    const issues: { language?: string; reason: string; source?: string }[] = []
    if (!category) issues.push({ reason: 'product-line-unmapped', source: legacy.categoryId })
    if (!card) issues.push({ reason: 'card-not-registered', source: legacy.image })
    const associated = definitions.filter(manual => manual.kind === 'product' && manual.productId === legacy.id)
    const mapLocale = (language: (typeof productLanguages)[number]) => {
      const isZh = language === 'zh-CN'
      const candidates = associated.filter(manual => languageOf(manual) === language)
      const selected = selectPrimaryManual(candidates, legacy, isZh)
      const source = selected?.id ?? (isZh ? legacy.id : null)
      const directory = selected?.sourceDirectory ?? (isZh ? legacy.sourceDirectory : undefined)
      const manual = source ? lookupManual(language, source, directory) : undefined
      if (!manual) {
        const reason = candidates.length > 1 && !selected ? 'manual-ambiguous' : 'manual-unmapped'
        issues.push({ language, reason, ...(source ? { source } : {}) })
      }
      for (const candidate of candidates) {
        if (candidate !== selected) issues.push({ language, reason: 'additional-manual-not-primary', source: candidate.id })
      }
      const locale = buildLegacyLocale(language, legacy, selected, manual ? manual.manual_id : null)
      if (!locale.name.trim()) issues.push({ language, reason: 'display-name-unmapped' })
      if (!locale.description.trim()) issues.push({ language, reason: 'description-unmapped' })
      product.locales.push(locale)
      return {
        language,
        primarySourceId: source,
        manualId: locale.manual_id,
        candidates: candidates.map(candidate => ({
          ...candidate,
          mappedManualId: lookupManual(language, candidate.id, candidate.sourceDirectory)?.manual_id ?? null,
        })),
      }
    }
    const localeMappings = productLanguages.map(mapLocale)
    const softwareReferences = (legacy.softwareSourceIds ?? []).map(sourceId => {
      const definitionsForSource = definitions.filter(manual => manual.id === sourceId || manual.translationOf === sourceId)
      const matches = manuals.filter(manual => manual.source_id === sourceId || definitionsForSource.some(definition =>
        definition.id === manual.source_id && languageOf(definition) === manual.locale))
      if (!matches.length) issues.push({ reason: 'software-reference-unmapped', source: sourceId })
      return { sourceId, definitions: definitionsForSource, mappedManuals: matches }
    })
    const downloadRoutes = model.pages.pages.filter(page => page.kind === 'download' &&
      [`/products/${legacy.slug}/downloads.html`, `/en/products/${legacy.slug}/downloads.html`].includes(page.path)).map(page => page.path)
    return { product, legacy, category: category ?? null, image, localeMappings, softwareReferences, downloadRoutes, issues }
  })
}

// Explicit, one-time catalog import. The claim and report share the product writes'
// transaction; a second caller reads the committed report without reading files.
export function migrateLegacyProducts(pool: Pool, readModel: () => Model | null = () => loadModel(projectRoot) as Model | null) {
  return withProductTransaction(pool, async db => {
    await db.query(`INSERT INTO collab_product_migrations (migration_id,report,completed_at) VALUES (?,'',UTC_TIMESTAMP(3))
      ON DUPLICATE KEY UPDATE migration_id=migration_id`, [migrationId])
    const [prior] = await productRows<{ report: string }>(db,
      'SELECT report FROM collab_product_migrations WHERE migration_id=? FOR UPDATE', [migrationId])
    if (prior.report) return JSON.parse(prior.report) as LegacyProductReport
    const model = readModel()
    if (!model) throw Error('旧产品目录未找到')
    const issues = validateModel(model)
    if (issues.length) throw Error(`旧产品资料不符合模型：${JSON.stringify(issues)}`)
    const manuals = await productRows<ManualSource>(db,
      `SELECT s.manual_id,m.language locale,s.source_id,s.directory FROM collab_manual_sources s
       JOIN collab_manuals m USING(manual_id) WHERE s.locale=m.language ORDER BY s.locale,s.source_id`)
    const digests = [...new Set(model.catalog.products.map(p => model.assets.assets[p.image]?.sha256).filter(Boolean))] as string[]
    const resources = digests.length ? await productRows<CardSource>(db,
      `SELECT resource_id,filename,sha256,bytes,CONVERT(object_key USING utf8mb4) object_key FROM collab_resources WHERE sha256 IN (${digests.map(() => '?').join(',')}) ORDER BY resource_id`, digests) : []
    if (!manuals.length || (digests.length && !resources.length))
      throw Error('请先导入旧手册与卡片资源，再执行产品迁移。')
    const products: LegacyProductReport['products'] = []
    for (const mapping of planLegacyProducts(model, manuals, resources)) {
      const { product } = mapping
      const [existing] = await productRows<{ product_id: string }>(db,
        'SELECT product_id FROM collab_products WHERE product_id=? FOR UPDATE', [product.product_id])
      if (!existing) {
        await db.query('INSERT INTO collab_products (product_id,line,position,card_resource_id) VALUES (?,?,?,?)',
          [product.product_id, product.line, product.position, product.card_resource_id])
        await insertProductLocales(db, product)
      }
      products.push({ ...mapping, result: existing ? 'preserved-existing' : 'inserted' })
    }
    const report: LegacyProductReport = { migration: migrationId, products }
    await db.query('UPDATE collab_product_migrations SET report=?,completed_at=UTC_TIMESTAMP(3) WHERE migration_id=?',
      [JSON.stringify(report), migrationId])
    return report
  })
}

type LegacyProductReport = { migration: string; products: (ReturnType<typeof planLegacyProducts>[number] & {
  result: 'preserved-existing' | 'inserted'
})[] }
