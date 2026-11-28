import path from 'node:path'
import { themeSettingsCss } from '../../core/theme/settings.mjs'
import { MODEL_THEME_FILE, LEGACY_THEME_FILE, readThemeSettings } from '../../core/theme/read.mjs'
import { readSiteConfig } from '../../core/site/site-config.mjs'
import { projectRoot } from '../../core/filesystem/paths.mjs'

// 正式主题随静态产物打包；不通过运行时后台接口刷新。
export function themeColorsPlugin(root = projectRoot) {
  const filenames = [MODEL_THEME_FILE, LEGACY_THEME_FILE, 'content/site-definitions/legacy/site-config.json'].map(file => path.resolve(root, file))
  const id = '\0virtual:ry-theme-colors.css'
  return {
    name: 'ruiyan-theme-colors',
    resolveId(source) { if (source === 'virtual:ry-theme-colors.css') return id },
    load(source) {
      if (source !== id) return
      for (const filename of filenames) this.addWatchFile(filename)
      const settings = readThemeSettings(root)
      return themeSettingsCss({ ...settings, layout: settings.layout ?? readSiteConfig(root).layout })
    }
  }
}
