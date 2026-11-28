import path from 'node:path'
import sharp from 'sharp'
import { safePath } from '../../core/filesystem/resource-files.mjs'
import { readCache, writeCache } from '../../core/filesystem/generation-cache.mjs'

// Read dimensions once per image hash; source attachments remain the display URLs.
export async function prepareImageMetadata(records, { contentRoot, cacheRoot }) {
  const cacheFile = path.join(cacheRoot, 'image-metadata.json')
  const previous = readCache(cacheFile, 1) ?? {}
  const current = {}
  const images = new Map()
  for (const record of records) {
    const links = new Map(record.files.flatMap(file => (file.links ?? [file.path]).map(link => [link, file])))
    for (const reference of record.imageReferences) {
      if (!/^(?:\.\/)?(?:Assets\/|\.\.\/)/.test(reference)) continue
      const relative = decodeURIComponent(reference.replace(/^\.\//, '').split(/[?#]/, 1)[0])
      const file = links.get(relative)
      if (!file || !/\.(?:jpe?g|png)$/i.test(file.source)) continue
      if (!current[file.sha256]) {
        const metadata = previous[file.sha256] ?? await sharp(safePath(contentRoot, file.source)).metadata()
        const { width, height } = metadata.autoOrient ?? metadata
        current[file.sha256] = { width, height }
      }
      images.set(file.source, current[file.sha256])
    }
  }
  for (const record of records) for (const file of record.files) {
    const image = images.get(file.source)
    if (image) file.image = image
  }
  writeCache(cacheFile, 1, current)
}
