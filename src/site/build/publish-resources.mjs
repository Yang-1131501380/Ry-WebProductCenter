import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { performance } from 'node:perf_hooks'
import { distRoot, publicRoot, cacheRoot } from '../../core/filesystem/paths.mjs'
import { ensureOutputDirectory, pruneFiles } from './generated-files.mjs'
import { safePath, collectFiles, digest } from '../../core/filesystem/resource-files.mjs'
import { copyChanged, readCache, sameStamp, stamp, writeCache } from '../../core/filesystem/generation-cache.mjs'

const cacheFile = path.join(cacheRoot, 'published.json')

export function publishResources({ outDir = distRoot } = {}) {
  ensureOutputDirectory(outDir)
  const started = performance.now()
  const previous = readCache(cacheFile, 1) ?? {}
  const indexRoot = path.join(publicRoot, 'assets/archives')
  const archiveIndexes = existsSync(indexRoot) ? Object.fromEntries(collectFiles(indexRoot).map(file => [
    'assets/archives/' + file.path, { sha256: digest(readFileSync(safePath(indexRoot, file.path))) }
  ])) : {}
  const previewRoot = path.join(publicRoot, 'assets/previews')
  const filePreviews = existsSync(previewRoot) ? Object.fromEntries(collectFiles(previewRoot).map(file => [
    'assets/previews/' + file.path, { sha256: digest(readFileSync(safePath(previewRoot, file.path))) }
  ])) : {}
  const robots = { 'robots.txt': { sha256: digest(readFileSync(path.join(publicRoot, 'robots.txt'))) } }
  const resources = { ...archiveIndexes, ...filePreviews, ...robots }
  const published = {}
  const metrics = { copiedFiles: 0, copiedBytes: 0, removedFiles: 0, copyMs: 0 }
  const expected = new Set(Object.keys(resources))
  for (const [relative, file] of Object.entries(resources)) {
    const destination = safePath(outDir, relative, { optional: true })
    const info = existsSync(destination) ? stamp(destination) : null
    if (previous[relative]?.sha256 !== file.sha256 || !sameStamp(previous[relative]?.signature, info)) {
      const source = safePath(publicRoot, relative)
      copyChanged(source, destination)
      metrics.copiedFiles++
      metrics.copiedBytes += Number(stamp(source).size)
    }
    published[relative] = { sha256: file.sha256, signature: stamp(destination) }
  }
  metrics.removedFiles += pruneFiles(outDir, expected, 'assets/archives') + pruneFiles(outDir, expected, 'assets/previews')
  metrics.copyMs = performance.now() - started
  writeCache(cacheFile, 1, published)
  console.log(`构建附件复制 ${metrics.copyMs.toFixed(1)} ms：${metrics.copiedFiles} 文件 / ${metrics.copiedBytes} 字节；清理 ${metrics.removedFiles}。`)
  return metrics
}
