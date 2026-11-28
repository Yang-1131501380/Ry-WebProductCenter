import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { manualEntries as products } from '../../../content/model/products.mjs'
import { projectRoot } from '../../shared/filesystem/paths.mjs'
import { safePath } from '../../shared/filesystem/resource-files.mjs'
import { manualSourceDirectory } from '../../shared/content/manual-source.mjs'
import { isLocalizedDirectory } from '../../shared/content/layout.mjs'

export function discoverManuals(root = projectRoot, entries = products) {
  const slugs = new Set()
  const directories = new Set()
  return entries.map(product => {
    const sourceDirectory = manualSourceDirectory(product)
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(product.slug) || slugs.has(product.slug) || directories.has(sourceDirectory)) throw new Error(`后台产品登记重复或不合法：${product.slug}`)
    slugs.add(product.slug)
    directories.add(sourceDirectory)
    const relative = `content/${sourceDirectory}`
    const directory = safePath(root, isLocalizedDirectory(sourceDirectory) ? `${relative}/source` : relative)
    const files = readdirSync(directory, { withFileTypes: true }).filter(entry => entry.isFile() && /\.md$/i.test(entry.name))
    if (files.length !== 1) throw new Error(`${product.directory} 顶层需要且只能有一份 Markdown 手册。`)
    const source = `${relative}/${isLocalizedDirectory(sourceDirectory) ? 'source/' : ''}${files[0].name}`
    safePath(root, source)
    return { ...product, source, images: `${relative}/${isLocalizedDirectory(sourceDirectory) ? 'assets/images' : 'Assets/Picture'}` }
  })
}

let lastConfig
export async function readWorkspaceManuals(root) {
  const filename = safePath(root, 'content/model/products.mjs')
  const key = createHash('sha256').update(readFileSync(filename)).digest('hex')
  if (lastConfig?.filename !== filename || lastConfig?.key !== key) {
    const module = await import(/* @vite-ignore */ `${pathToFileURL(filename).href}?admin=${key}`)
    lastConfig = { filename, key, products: module.manualEntries ?? module.products }
  }
  const module = await import(/* @vite-ignore */ `${pathToFileURL(filename).href}?admin=${key}`)
  if (module.reloadCatalog) module.reloadCatalog(path.join(root, 'content/model/legacy/site-config.json'))
  return discoverManuals(root, lastConfig.products)
}

export function workspaceRoot() {
  const root = path.resolve(process.env.ADMIN_WORKSPACE ?? process.cwd())
  if (!existsSync(path.join(root, 'content/model/products.mjs'))) throw new Error('后台需要完整仓库工作目录；请在仓库根目录启动，或设置 ADMIN_WORKSPACE。')
  return root
}
