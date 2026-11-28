import { readFileSync } from 'node:fs'
import path from 'node:path'

// 后台边界复用上一次正式产物的真实下载 URL，不由共享渲染层隐式读盘。
export function readPreparedDownloads(root) {
  try {
    const { downloads = [], categoryBundles = [] } = JSON.parse(readFileSync(path.join(root, 'src/site/.generated/site-data.json'), 'utf8'))
    return { downloads, categoryBundles }
  } catch (error) {
    if (error.code === 'ENOENT') return { downloads: [], categoryBundles: [] }
    throw error
  }
}
