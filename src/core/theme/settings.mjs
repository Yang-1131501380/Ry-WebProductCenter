import { defaultColors, themeCss, validateColors } from './colors.mjs'
import { appearanceCss, defaultAppearance, exactKeys, validateAppearance } from './appearance.mjs'
import { layoutCss } from './layout.mjs'

export function defaultThemeSettings() {
  return { colors: defaultColors(), appearance: defaultAppearance() }
}
// 文件旧格式只有 light/dark；升级仅在保存时进行。
export function normalizeThemeConfig(value) {
  if (value && Object.hasOwn(value, 'schemaVersion')) {
    if (value.schemaVersion !== 2 || !exactKeys(value, ['schemaVersion', 'colors', 'appearance'])) throw new Error('主题配置版本或字段不受支持。')
    return { colors: validateColors(value.colors), appearance: validateAppearance(value.appearance) }
  }
  return { colors: validateColors(value), appearance: defaultAppearance() }
}
export function themeSettingsCss({ colors, appearance, layout }) {
  return `${themeCss(colors)}\n${appearanceCss(appearance)}${layout ? `\n${layoutCss(layout)}` : ''}`
}
