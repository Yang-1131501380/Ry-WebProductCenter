// 正式站点只读 site.json；兼容主题文件仅供尚未迁移的工作区使用。
import { existsSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { safePath } from '../filesystem/resource-files.mjs'
import { defaultThemeSettings, normalizeThemeConfig } from './settings.mjs'
import { validateColors } from './colors.mjs'
import { validateAppearance } from './appearance.mjs'
import { validateLayout } from './layout.mjs'

export const MODEL_THEME_FILE = 'content/site-definitions/site.json'
export const LEGACY_THEME_FILE = 'content/site-definitions/legacy/colors.json'
const versionOf = bytes => createHash('sha256').update(bytes).digest('hex')

export function readLegacyThemeSettings(root) {
  const filename = safePath(root, LEGACY_THEME_FILE, { optional: true })
  const bytes = existsSync(filename) ? readFileSync(filename) : Buffer.alloc(0)
  const settings = bytes.length ? normalizeThemeConfig(JSON.parse(bytes.toString('utf8'))) : defaultThemeSettings()
  return { ...settings, version: versionOf(bytes) }
}

export function readThemeSettings(root) {
  const filename = safePath(root, MODEL_THEME_FILE, { optional: true })
  if (!existsSync(filename)) return readLegacyThemeSettings(root)
  const bytes = readFileSync(filename)
  const document = JSON.parse(bytes.toString('utf8'))
  if (document.schemaVersion !== 1 || document.theme?.id !== 'theme') throw new Error('正式主题文档版本或标识不受支持。')
  const { colors, appearance, layout } = document.theme
  return { colors: validateColors(colors), appearance: validateAppearance(appearance), layout: validateLayout(layout), version: versionOf(bytes) }
}
