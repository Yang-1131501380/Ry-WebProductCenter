// 页面路由与物理目录分离，附件地址从物理归属派生。
export const CONTENT_LOCALES = Object.freeze(['zh-CN', 'en'])
export const CONTENT_CATEGORIES = Object.freeze(['hands', 'grippers', 'servos', 'ecosystem'])
export const contentLocale = entry => entry?.locale === 'en' ? 'en' : 'zh-CN'
export const isLocalizedDirectory = value => /^(?:zh-CN|en)\/(?:products|shared)\//.test(value ?? '')
export const isProductDirectory = value => /^(?:zh-CN|en)\/products\/(?:hands|grippers|servos|ecosystem)\/[a-z0-9-]+\/documents\/manual$/.test(value ?? '')

export function productDirectory(locale, categoryId, productId, section = 'manual') {
  if (!CONTENT_LOCALES.includes(locale) || !CONTENT_CATEGORIES.includes(categoryId) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(productId) || !['manual', 'host-software'].includes(section)) throw new Error('Invalid product source directory.')
  return `${locale}/products/${categoryId}/${productId}/documents/${section}`
}

export function sharedManualDirectory(locale, id, kind = 'software') {
  if (!CONTENT_LOCALES.includes(locale) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) throw new Error('Invalid shared manual directory.')
  return `${locale}/products/hands/common/documents/${id}`
}

export const isStandardDocument = directory => /^(?:zh-CN|en)\/products\/[^/]+\/[^/]+\/documents\/[^/]+$/.test(directory ?? '')
export const assetDirectory = manual => isStandardDocument(manual.sourceDirectory) ? manual.sourceDirectory.replace('/documents/', '/images/') : `${manual.sourceDirectory}/${isLocalizedDirectory(manual.sourceDirectory) ? 'assets' : 'Assets'}`
export const sourceDirectory = manual => isStandardDocument(manual.sourceDirectory) ? manual.sourceDirectory : `${manual.sourceDirectory}/source`
const productResource = /^(?:content\/)?(?:zh-CN|en)\/products\/(?:common|(?:hands|grippers|servos|ecosystem)\/[^/]+)\/(?:actions|config|documents|images|mechanical|sdk|software|videos)\//
export const isProductResource = source => productResource.test(source) && !/\.md$/i.test(source)
export const isSharedResource = source => source.startsWith('shared/') || (isProductResource(source) && !/\/assets\//.test(source))

// 用途分类读取物理目录；共享资源保留实际的用途层级。
export function resourceRelative(file) {
  const source = file.source.replace(/^content\//, '')
  return source.split(/\/[Aa]ssets\//)[1]
    ?? source.replace(productResource, match => match.split('/').slice(-2).join('/')).replace(/^shared\/(?:common|products\/[^/]+)\//, '')
}
