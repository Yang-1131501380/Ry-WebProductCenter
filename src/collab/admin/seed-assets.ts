import { openAsBlob } from 'node:fs'
import { basename } from 'node:path/posix'
import { contentRoot, projectRoot } from '../../core/filesystem/paths.mjs'
import { collectFiles, safePath } from '../../core/filesystem/resource-files.mjs'
import { inspectFile } from '../../core/filesystem/resource-digest.mjs'
import { validObjectKey } from '../../core/content/collab-paths.mjs'
import { identity } from '../import/plan.ts'
import { qiniu, statObject, uploadToken } from '../resources/qiniu.ts'

export type SeedAsset = { id: string; filename: string; key: string; size: number; sha256: string; etag: string; file: string; source?: string }
type Qiniu = ReturnType<typeof qiniu>

export async function collectSeedAssets() {
  const assets: SeedAsset[] = []
  for (const locale of ['zh-CN', 'en']) {
    const root = safePath(contentRoot, `${locale}/products`)
    for (const { path } of collectFiles(root)) {
      const source = `${locale}/products/${path}`
      if (/\.md$/i.test(path)) continue
      const key = `ProductsCenter/${source}`
      if (!/^(hands|grippers|ecosystem|servos)\/[a-z0-9-]+\/(actions|config|documents|images|mechanical|sdk|software|videos)\/(?:[^/]+\/)?[^/]+$/.test(path) || !validObjectKey(key))
        throw Error(`不符合七牛镜像路径：${source}`)
      const file = safePath(contentRoot, source), fingerprint = await inspectFile(file)
      if (path.split('/')[2] === 'images' && (!path.endsWith('.webp') || fingerprint.contentType !== 'image/webp')) throw Error(`不是 WebP 图片：${source}`)
      assets.push({ id: identity('resource', key), key, source, file, filename: basename(path), ...fingerprint })
    }
  }
  return assets
}

export async function syncSeedAssets(config: Qiniu, assets: SeedAsset[]) {
  let uploaded = 0
  for (const asset of assets) {
    const existing = await statObject(config, asset.key)
    if (existing?.hash === asset.etag && existing.bytes === asset.size) continue
    const form = new FormData()
    form.append('key', asset.key)
    form.append('token', uploadToken(config, asset.key, asset.size, Math.floor(Date.now() / 1000) + 3600, Boolean(existing)))
    form.append('file', await openAsBlob(asset.file), 'object')
    const reply = await fetch(config.endpoint, { method: 'POST', body: form, redirect: 'error', signal: AbortSignal.timeout(1_800_000) })
    if (!reply.ok) { await reply.body?.cancel(); throw Error(`七牛上传失败：${reply.status} ${asset.key}`) }
    const receipt = await reply.json() as { key: string; size: number; hash: string }
    if (receipt.key !== asset.key || receipt.size !== asset.size || receipt.hash !== asset.etag) throw Error(`七牛回执不符：${asset.key}`)
    uploaded++
  }
  return uploaded
}

export function cardAsset(asset: Omit<SeedAsset, 'file'> & { source: string }): SeedAsset {
  return { ...asset, file: safePath(projectRoot, asset.source), source: undefined }
}
