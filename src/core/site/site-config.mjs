import { existsSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { safePath } from '../filesystem/resource-files.mjs'
export * from './config-model.mjs'
import { normalizeSiteConfig } from './config-model.mjs'
export const SITE_CONFIG_RELATIVE = 'content/site-definitions/legacy/site-config.json'
export const siteConfigPath = root => safePath(root, SITE_CONFIG_RELATIVE, { optional: true })
export function readSiteConfig(root) {
  const filename = siteConfigPath(root)
  const bytes = existsSync(filename) ? readFileSync(filename) : Buffer.alloc(0)
  const config = normalizeSiteConfig(bytes.length ? JSON.parse(bytes.toString('utf8')) : {})
  return { ...config, version: createHash('sha256').update(bytes).digest('hex') }
}
