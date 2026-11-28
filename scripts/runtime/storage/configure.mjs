import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { collectFiles } from '../../../src/core/filesystem/resource-files.mjs'
import { inspectFile } from '../../../src/core/filesystem/resource-digest.mjs'
import { projectRoot } from '../../../src/core/filesystem/paths.mjs'
import { deliveryTarget, proposedObjectKey, readDeliveryPolicy } from '../../../src/site/build/resource-delivery.mjs'

import { readCategoryBundleManifest, verifyCategoryBundles } from '../../../src/site/build/category-bundle-delivery.mjs'

const kebab = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const internal = /^(?:[a-z0-9]+(?:-[a-z0-9]+)*)\.[a-z0-9]+$/
const dirs = {
  mechanical: new Set(['cad', 'urdf', 'simulation']),
  software: new Set(['drivers', 'repair']),
  sdk: new Set(['common', 'windows', 'linux', 'arm', 'examples', 'tools'])
}

function validLayout(category, owner, tail) {
  return kebab.test(category) && kebab.test(owner) && tail.length >= 1 && tail.length <= 2 &&
    (tail.length === 1 || kebab.test(tail[0]) && !/^[0-9a-f]{12}$/.test(tail[0]))
}

function validateImage({ locale, category, owner, tail, name }) {
  const document = `${locale}/products/${category}/${owner}/documents/${tail[0]}`
  return { document, webp: name.endsWith('.webp') }
}

function validateName(file, documents, issues) {
  const { type, tail, name, source } = file
  if (/\s|(?:^|[-_])[0-9a-f]{12}(?=\.|[-_]|$)/i.test(name)) issues.push(`附件命名无效：${source}`)
  if (['images', 'videos', 'config', 'actions'].includes(type) && !internal.test(name)) issues.push(`内部文件须使用 kebab-case：${source}`)
  if (type === 'documents' && (tail.length !== 1 || !/\.(?:pdf|docx?|xlsx?)$/i.test(name))) issues.push(`独立文档须平铺：${source}`)
  if (type === 'images' && !validImage(file, documents)) issues.push(`图片格式或文档归属无效：${source}`)
  const group = dirs[type]
  if (tail.length === 2 && (group && !group.has(tail[0]) || ['videos', 'actions'].includes(type))) issues.push(`无效资源分组：${source}`)
}

function validImage(file, documents) {
  const { document, webp } = validateImage(file)
  return webp && (file.tail.length === 1 || documents.has(document) || documents.has(document.replace(/^en\//, 'zh-CN/')))
}

function verifyMarkdown(type, tail, name, source, issues) {
  if (type !== 'documents' || tail.length !== 2 || !internal.test(name)) issues.push(`Markdown 须平铺在 documents/<doc-slug> 中：${source}`)
}

async function validateBytes({ root, source, type, locale, category, owner, metadata, bilingual, issues }) {
  const info = await inspectFile(path.join(root, source))
  if (info.sha256 !== metadata.sha256 || info.size !== metadata.size || type === 'images' && info.contentType !== 'image/webp') issues.push(`源文件和登记不一致：${source}`)
  const identity = `${category}/${owner}/${type}/${info.sha256}`
  if (locale === 'en' && bilingual.has(identity)) issues.push(`英文重复维护主语言附件：${source}`)
  if (locale === 'zh-CN') bilingual.set(identity, source)
}

async function validateFile({ root, relative, remaining, documents, bilingual, issues }) {
  const [locale, , category, owner, type, ...tail] = relative.split('/')
  const name = tail.at(-1)
  const source = `content/${relative}`
  if (!validLayout(category, owner, tail)) { issues.push(`无效目录：${source}`); return 0 }
  if (name.endsWith('.md')) { verifyMarkdown(type, tail, name, source, issues); return 0 }
  const metadata = remaining.get(source)
  if (!metadata || metadata.delivery !== 'qiniu' || proposedObjectKey(source, name) !== metadata.key || metadata.purpose !== type) issues.push(`缺少对应七牛登记：${source}`)
  remaining.delete(source)
  validateName({ locale, category, owner, type, tail, name, source }, documents, issues)
  if (metadata) await validateBytes({ root, source, type, locale, category, owner, metadata, bilingual, issues })
  return 1
}

export async function configureStorage({ root = projectRoot, check = false } = {}) {
  const policy = readDeliveryPolicy({ root })
  const remaining = new Map(policy.resources.map(asset => [asset.source, asset]))
  const locales = ['zh-CN', 'en']
  const bilingual = new Map()
  const issues = []
  let files = 0
  const items = locales.flatMap(locale => collectFiles(path.join(root, 'content', locale, 'products')).map(file => `${locale}/products/${file.path}`))
  const documents = new Set(items.filter(file => file.endsWith('.md')).map(file => path.posix.dirname(file)))
  for (const relative of items) {
    files += await validateFile({ root, relative, remaining, documents, bilingual, issues })
  }
  for (const source of remaining.keys()) issues.push(`登记的原件不存在：${source}`)
  const ignore = path.join(root, '.gitignore')
  if (!existsSync(ignore) || !readFileSync(ignore, 'utf8').includes('!/content/en/products/**/documents/*/*.md')) issues.push('缺少产品资源 Git 忽略规则。')
  if (issues.length) throw new Error(issues.join('\n'))
  console.log(`存储校验通过：${documents.size} 个在线文档目录，${files} 个对象均与 ${deliveryTarget.prefix} 清单一致。`)
  return { files, documents: documents.size, check }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const check = process.argv.includes('--check')
    await configureStorage({ check })
    if (check) await verifyCategoryBundles(readCategoryBundleManifest(projectRoot).values())
  } catch (error) { console.error(error); process.exitCode = 1 }
}
