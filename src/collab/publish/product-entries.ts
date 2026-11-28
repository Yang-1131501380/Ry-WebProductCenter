import { imageFilename, type SnapshotProduct } from '../server/products.ts'
import { publicObjectUrl } from '../../core/content/collab-paths.mjs'
import type { Manifest, Manual } from './snapshot.ts'

type IndexManual = Manual & { chapters: { id: string; depth: number; route?: string }[] }

export function productEntries(manifest: Manifest, index: IndexManual[]) {
  const resources = new Map(manifest.resources.map(r => [r.resource_id, r]))
  const manuals = new Map(index.map(manual => [manual.manual_id, manual]))
  function cardUrl(product: SnapshotProduct) {
    const resource = product.card_resource_id && resources.get(product.card_resource_id)
    if (!resource || !imageFilename(resource.filename) || !(Number(resource.bytes) > 0)) return null
    try { return publicObjectUrl(manifest.assetBase, resource.object_key) }
    catch { return null }
  }
  return (manifest.products ?? []).map(product => {
    const card_url = cardUrl(product)
    return { ...product, card_url, locales: product.locales.map(locale => {
      const manual = locale.manual_id && manuals.get(locale.manual_id)
      const entry = manual && manual.language === locale.language && manual.chapters.find(c => c.depth === 0)
      const entry_url = card_url && locale.name.trim() && locale.description.trim() && entry ? entry.route ?? null : null
      return { ...locale, entry_url }
    }) }
  })
}
