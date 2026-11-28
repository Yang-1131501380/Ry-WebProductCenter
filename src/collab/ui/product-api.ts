import { largeUpload, uploadResource } from '../resources/browser-upload.ts'
import { isWebImageFile } from '../../core/content/file-support.mjs'
import type { ManagedProduct, ProductMissing, ProductOptions, ProductStatus, SnapshotProduct } from '../server/products.ts'

export const productLanguageLabels = [['zh-CN', '中文'], ['en', 'English']] as const

export const missingLabels: Record<ProductMissing, string> = {
  name: '缺少展示名称',
  description: '缺少卡片描述',
  'card-unset': '尚未选择卡片图片',
  'card-invalid': '卡片图片不存在或不可用',
  'manual-unset': '尚未关联主手册',
  'manual-missing': '已关联的主手册不存在',
  'manual-language': '主手册语言不匹配',
  'entry-missing': '主手册缺少可打开的入口章节',
}

export const downloadLabels: Record<ProductStatus['download'], string> = {
  unset: '尚未关联',
  missing: '关联章节已不存在',
  'wrong-manual': '关联章节不属于该语言主手册',
  ready: '已关联',
}

export function newProduct(): SnapshotProduct {
  return {
    product_id: '',
    line: '',
    position: 0,
    card_resource_id: null,
    locales: productLanguageLabels.map(([language]) => ({
      language,
      name: '',
      description: '',
      manual_id: null,
      download_chapter_id: null,
    })),
  }
}

export function isValidCardImage(file: File): boolean {
  return Boolean(file.size) && isWebImageFile(file.name)
}

export function isLargeCardImage(file: File): boolean {
  return file.size > largeUpload
}

async function parseProductResponse<T>(response: Response): Promise<T> {
  if (response.status === 401) throw Error('登录已失效，请重新登录后重试。')
  if (response.status >= 500) throw Error('产品服务暂不可用，请稍后重试。')
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { error?: string } | null
    throw Error(payload?.error || '产品资料操作失败，请重试。')
  }
  return await response.json() as T
}

export async function fetchProductOptions(signal: AbortSignal): Promise<ProductOptions> {
  return parseProductResponse<ProductOptions>(await fetch('/api/products', { signal }))
}

export async function saveProductDraft(selected: string, draft: SnapshotProduct): Promise<ManagedProduct> {
  const url = selected ? `/api/products/${encodeURIComponent(selected)}` : '/api/products'
  const response = await fetch(url, {
    method: selected ? 'PUT' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(draft),
  })
  return parseProductResponse<ManagedProduct>(response)
}

export async function uploadProductCard(file: File, chapterId: string): Promise<{ resourceId: string; filename: string }> {
  return uploadResource(file, chapterId, 'media')
}
