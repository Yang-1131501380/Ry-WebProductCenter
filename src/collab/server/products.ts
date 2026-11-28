import type { Pool, PoolConnection, RowDataPacket } from 'mysql2/promise'
import { validObjectKey } from '../../core/content/collab-paths.mjs'
import { isWebImageFile } from '../../core/content/file-support.mjs'

export const productLanguages = ['zh-CN', 'en'] as const
export type SnapshotProductLocale = {
  language: string
  name: string
  description: string
  manual_id: string | null
  download_chapter_id: string | null
}
export type SnapshotProduct = {
  product_id: string
  line: string
  position: number
  card_resource_id: string | null
  locales: SnapshotProductLocale[]
}
export type ProductMissing = 'name' | 'description' | 'card-unset' | 'card-invalid' |
  'manual-unset' | 'manual-missing' | 'manual-language' | 'entry-missing'
export type ProductStatus = {
  language: string
  missing: ProductMissing[]
  entry_chapter_id: string | null
  download: 'ready' | 'unset' | 'missing' | 'wrong-manual'
}
export type ManagedProduct = SnapshotProduct & { readiness: ProductStatus[] }
export type ProductOptions = {
  products: ManagedProduct[]
  images: { resource_id: string; filename: string }[]
  manuals: { manual_id: string; language: string; title: string }[]
  chapters: { chapter_id: string; manual_id: string; title: string; can_upload: boolean }[]
}

type Reader = Pick<PoolConnection, 'query'>
export const validProductId = (value: string) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 120
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
export const imageFilename = (name: string) => isWebImageFile(name)

export async function migrateProducts(db: Reader) {
  await db.query(`CREATE TABLE IF NOT EXISTS collab_products (
    product_id VARCHAR(120) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    line VARCHAR(128) NOT NULL, position INT UNSIGNED NOT NULL, card_resource_id CHAR(36) NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
  // References are checked at the API boundary, not cascaded: a removed chapter
  // must become a diagnosable incomplete entry, without blocking tree edits.
  await db.query(`CREATE TABLE IF NOT EXISTS collab_product_locales (
    product_id VARCHAR(120) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    language VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    name VARCHAR(255) NOT NULL, description TEXT NOT NULL,
    manual_id CHAR(36) NULL, download_chapter_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
    PRIMARY KEY(product_id,language), FOREIGN KEY(product_id) REFERENCES collab_products(product_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
  await db.query(`CREATE TABLE IF NOT EXISTS collab_product_migrations (
    migration_id VARCHAR(120) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    report LONGTEXT NOT NULL, completed_at DATETIME(3) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
}

export async function productRows<T>(db: Reader, sql: string, params: (string | number | null)[] = []): Promise<T[]> {
  return (await db.query<RowDataPacket[]>(sql, params))[0] as unknown as T[]
}

export const emptyProductLocale = (language: string): SnapshotProductLocale => ({
  language, name: '', description: '', manual_id: null, download_chapter_id: null,
})

export async function listSnapshotProducts(db: Reader): Promise<SnapshotProduct[]> {
  const products = await productRows<Omit<SnapshotProduct, 'locales'>>(db,
    'SELECT product_id,line,position,card_resource_id FROM collab_products ORDER BY position,product_id')
  const locales = await productRows<SnapshotProductLocale & { product_id: string }>(db,
    'SELECT product_id,language,name,description,manual_id,download_chapter_id FROM collab_product_locales ORDER BY product_id,language')
  const byProduct = new Map(products.map(({ product_id, line, position, card_resource_id }) => [product_id, {
    product_id, line, position, card_resource_id, locales: new Map(productLanguages.map(language => [language as string, emptyProductLocale(language)])),
  }]))
  for (const { product_id, language, name, description, manual_id, download_chapter_id } of locales) {
    byProduct.get(product_id)?.locales.set(language, { language, name, description, manual_id, download_chapter_id })
  }
  return [...byProduct.values()].map(product => ({ ...product, locales: [...product.locales.values()] }))
}

type Chapter = ProductOptions['chapters'][number] & { parent_id: string | null }
type References = {
  images: ProductOptions['images']
  manuals: ProductOptions['manuals']
  chapters: Chapter[]
}
async function references(db: Reader): Promise<References> {
  const images = (await productRows<ProductOptions['images'][number] & { object_key: string }>(db,
    'SELECT resource_id,filename,CONVERT(object_key USING utf8mb4) object_key FROM collab_resources WHERE bytes > 0 ORDER BY filename,resource_id'))
    .filter(row => imageFilename(row.filename) && validObjectKey(row.object_key)).map(({ resource_id, filename }) => ({ resource_id, filename }))
  const manuals = await productRows<ProductOptions['manuals'][number]>(db,
    'SELECT manual_id,language,title FROM collab_manuals ORDER BY language,title,manual_id')
  const chapters = await productRows<Chapter>(db,
    `SELECT c.chapter_id,c.manual_id,c.title,c.parent_id,s.manual_id IS NOT NULL can_upload FROM collab_chapters c LEFT JOIN collab_manual_sources s USING(manual_id)
     ORDER BY c.manual_id,c.position,c.chapter_id`)
  return { images, manuals, chapters: chapters.map(row => ({ ...row, can_upload: Boolean(row.can_upload) })) }
}

function localeDownloadStatus(locale: SnapshotProductLocale, refs: References): ProductStatus['download'] {
  if (!locale.download_chapter_id) return 'unset'
  const download = refs.chapters.find(row => row.chapter_id === locale.download_chapter_id)
  if (!download) return 'missing'
  return refs.manuals.find(row => row.manual_id === download.manual_id)?.language !== locale.language ? 'wrong-manual' : 'ready'
}

function localeStatus(product: SnapshotProduct, locale: SnapshotProductLocale, refs: References): ProductStatus {
  const missing: ProductMissing[] = []
  if (!locale.name.trim()) missing.push('name')
  if (!locale.description.trim()) missing.push('description')
  if (!product.card_resource_id) missing.push('card-unset')
  else if (!refs.images.some(image => image.resource_id === product.card_resource_id)) missing.push('card-invalid')
  const manual = refs.manuals.find(row => row.manual_id === locale.manual_id)
  const entry = manual?.language === locale.language
    ? refs.chapters.find(row => row.manual_id === manual.manual_id && row.parent_id === null)
    : undefined
  if (!locale.manual_id) missing.push('manual-unset')
  else if (!manual) missing.push('manual-missing')
  else if (manual.language !== locale.language) missing.push('manual-language')
  else if (!entry) missing.push('entry-missing')
  return {
    language: locale.language,
    missing,
    entry_chapter_id: entry?.chapter_id ?? null,
    download: localeDownloadStatus(locale, refs),
  }
}

export function productReadiness(product: SnapshotProduct, refs: References): ProductStatus[] {
  return product.locales.map(locale => localeStatus(product, locale, refs))
}

export async function withProductTransaction<T>(pool: Pool, operation: (db: PoolConnection) => Promise<T>): Promise<T> {
  const db = await pool.getConnection()
  try {
    await db.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ')
    await db.beginTransaction()
    const result = await operation(db)
    await db.commit()
    return result
  } catch (error) {
    await db.rollback()
    throw error
  } finally {
    db.release()
  }
}

export async function productOptions(db: Reader): Promise<ProductOptions> {
  const products = await listSnapshotProducts(db)
  const refs = await references(db)
  return { ...refs, chapters: refs.chapters.map(({ parent_id, ...chapter }) => chapter), products: products.map(product => ({ ...product, readiness: productReadiness(product, refs) })) }
}

export class ProductInputError extends Error {
  status: number
  constructor(message: string, status = 400) { super(message); this.status = status }
}
const invalid = (message: string): never => { throw new ProductInputError(message) }
const object = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid('产品资料格式不正确')
  return value as Record<string, unknown>
}
function text(value: unknown, limit: number, label: string) {
  if (typeof value !== 'string' || value.length > limit) return invalid(`${label}无效（最多 ${limit} 字符）`)
  return value.trim()
}
function ref(value: unknown) {
  if (value === null) return null
  if (typeof value !== 'string' || !uuid.test(value)) return invalid('手册、章节或资源标识无效')
  return value
}
export function readProductInput(value: unknown, id?: string): SnapshotProduct {
  const row = object(value)
  const product_id = text(row.product_id, 120, '稳定型号标识')
  if (!validProductId(product_id)) return invalid('稳定型号标识只能由小写字母、数字及分段连字符组成')
  if (id !== undefined && product_id !== id) return invalid('稳定型号标识不能修改')
  const line = text(row.line, 128, '产品线')
  if (!line) return invalid('请填写产品线')
  const position = row.position
  if (typeof position !== 'number' || !Number.isInteger(position) || position < 0 || position > 4294967295) return invalid('顺序须为 0 至 4294967295 的整数')
  if (!Array.isArray(row.locales)) return invalid('语言资料格式不正确')
  const locales = new Map<string, SnapshotProductLocale>()
  for (const value of row.locales) {
    const locale = object(value)
    const language = productLanguages.find(language => language === locale.language)
    if (!language || locales.has(language)) return invalid('每种支持的语言只能保存一条资料')
    locales.set(language, { language, name: text(locale.name, 255, '展示名称'),
      description: text(locale.description, 12000, '卡片描述'), manual_id: ref(locale.manual_id),
      download_chapter_id: ref(locale.download_chapter_id) })
  }
  return { product_id, line, position, card_resource_id: ref(row.card_resource_id),
    locales: productLanguages.map(language => locales.get(language) ?? emptyProductLocale(language)) }
}

export async function insertProductLocales(db: Reader, product: SnapshotProduct) {
  for (const locale of product.locales) await db.query(`INSERT INTO collab_product_locales
    (product_id,language,name,description,manual_id,download_chapter_id) VALUES (?,?,?,?,?,?)
    ON DUPLICATE KEY UPDATE name=VALUES(name),description=VALUES(description),manual_id=VALUES(manual_id),download_chapter_id=VALUES(download_chapter_id)`,
    [product.product_id, locale.language, locale.name, locale.description, locale.manual_id, locale.download_chapter_id])
}

function assertValidSave(
  product: SnapshotProduct,
  readiness: ProductStatus[],
  existing: { card_resource_id: string | null } | undefined,
  previous: SnapshotProductLocale[],
) {
  if (product.card_resource_id !== existing?.card_resource_id && readiness.some(s => s.missing.includes('card-invalid'))) {
    invalid('卡片资源必须是已登记的图片')
  }
  for (const status of readiness) {
    const locale = product.locales.find(row => row.language === status.language)
    if (!locale) continue
    const prior = previous.find(row => row.language === status.language)
    if (locale.manual_id !== prior?.manual_id && status.missing.some(reason => reason === 'manual-missing' || reason === 'manual-language')) {
      invalid(`${status.language} 主手册不存在或语言不匹配`)
    }
    if (prior?.download_chapter_id && !locale.download_chapter_id) {
      invalid(`${status.language} 已有下载地址，请选择替代的同语言章节`)
    }
    if (locale.download_chapter_id !== prior?.download_chapter_id && ['missing', 'wrong-manual'].includes(status.download)) {
      invalid(`${status.language} 下载说明必须是同语言手册中的章节`)
    }
  }
}

export async function saveProduct(db: Reader, product: SnapshotProduct, create: boolean) {
  const [existing] = create ? [] : await productRows<{ card_resource_id: string | null }>(db,
    'SELECT card_resource_id FROM collab_products WHERE product_id=? FOR UPDATE', [product.product_id])
  if (!create && !existing) throw new ProductInputError('型号不存在', 404)
  const previous = existing ? await productRows<SnapshotProductLocale>(db,
    'SELECT language,manual_id,download_chapter_id FROM collab_product_locales WHERE product_id=? FOR UPDATE', [product.product_id]) : []
  const refs = await references(db)
  const readiness = productReadiness(product, refs)
  assertValidSave(product, readiness, existing, previous)
  if (create) await db.query('INSERT INTO collab_products (product_id,line,position,card_resource_id) VALUES (?,?,?,?)',
    [product.product_id, product.line, product.position, product.card_resource_id])
  else await db.query('UPDATE collab_products SET line=?,position=?,card_resource_id=? WHERE product_id=?',
    [product.line, product.position, product.card_resource_id, product.product_id])
  await insertProductLocales(db, product)
  return { ...product, readiness }
}

// Workbench manual navigation remains available for shared and incomplete manuals.
export async function listWorkbenchManuals(db: Reader) {
  return productRows(db, `SELECT m.manual_id,m.title,m.language,
    COALESCE((SELECT p.line FROM collab_products p JOIN collab_product_locales l USING(product_id)
      WHERE l.manual_id=m.manual_id AND l.language=m.language ORDER BY p.position,p.product_id LIMIT 1), ml.product_line,'通用') product_line,
    COALESCE((SELECT target.manual_id FROM collab_product_locales source JOIN collab_products p USING(product_id)
      JOIN collab_product_locales target ON target.product_id=source.product_id AND target.language<>source.language
      JOIN collab_manuals paired ON paired.manual_id=target.manual_id AND paired.language=target.language
      WHERE source.manual_id=m.manual_id AND source.language=m.language ORDER BY p.position,p.product_id LIMIT 1),
      (SELECT other.manual_id FROM collab_manual_sources other JOIN collab_manuals translated USING(manual_id)
       WHERE (m.language='zh-CN' AND translated.language='en' AND other.source_id=CONCAT(s.source_id,'-en'))
          OR (m.language='en' AND translated.language='zh-CN' AND s.source_id=CONCAT(other.source_id,'-en')) LIMIT 1)) counterpart_id,
    (SELECT l.download_chapter_id FROM collab_product_locales l JOIN collab_products p USING(product_id)
      WHERE l.manual_id=m.manual_id AND l.language=m.language ORDER BY p.position,p.product_id LIMIT 1) download_chapter_id,
    site.chapter_id site_download_chapter_id
    FROM collab_manuals m LEFT JOIN collab_manual_product_lines ml USING(manual_id)
    LEFT JOIN collab_manual_sources s USING(manual_id)
    LEFT JOIN collab_site_downloads site ON site.language=m.language
    ORDER BY m.language,product_line,m.title,m.manual_id`)
}
