import { lstat, readFile } from 'node:fs/promises'
import { join } from 'node:path'

export const defaultTarget = '/opt/1panel/apps/openresty/openresty/www/sites/www.ruirobot.cn/index/products/docs'
export const releaseFilename = '.collab-release.json'
export const runIdPattern = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/

export async function readRelease(directory) {
  try {
    if (!(await lstat(join(directory, 'index.html'))).isFile()) return null
    const file = join(directory, releaseFilename)
    if (!(await lstat(file)).isFile()) return null
    const release = JSON.parse(await readFile(file, 'utf8'))
    return runIdPattern.test(release.id) && /^[a-f\d]{64}$/.test(release.fingerprint) ? release : null
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
}

export const publicationTarget = () => process.env.COLLAB_PUBLISH_TARGET || defaultTarget
