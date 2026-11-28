import { readdirSync } from 'node:fs'
import { manualEntries as products } from '../../../content/site-definitions/products.mjs'
import { projectRoot } from '../../../src/core/filesystem/paths.mjs'
import { safePath } from '../../../src/core/filesystem/resource-files.mjs'
import { manualSourceDirectory } from '../../../src/core/content/manual-source.mjs'
import { isLocalizedDirectory } from '../../../src/core/content/layout.mjs'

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
