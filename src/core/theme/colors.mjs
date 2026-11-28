// 后台和资料站共用的颜色字段、默认值及 CSS 变量映射。
const field = (key, label, light, dark = light, alpha = false) => ({ key, label, light, dark, alpha })
const navigation = (text, hoverBackground, activeBackground) => [
  field('text', '普通文字', '#111111', text),
  field('hover', '悬浮文字', '#563568', '#d4b9e8'),
  field('active', '选中文字', '#563568', '#d4b9e8'),
  field('background', '区域背景', '#ffffff', '#1b1b1f'),
  field('hoverBackground', '悬浮背景', hoverBackground[0], hoverBackground[1], true),
  field('activeBackground', '选中背景', activeBackground[0], activeBackground[1], true)
]
const transparent = ['#00000000', '#00000000']
const darkHighlights = fields => fields.map(item => ({ ...item, dark: ({ hoverBackground: '#382b45', activeBackground: '#533d64' })[item.key] ?? item.dark }))
export const colorGroups = [
  { key: 'dropdown', label: '产品下拉', fields: darkHighlights(navigation('#dfdfd6', ['#8e96aa24', '#65758529'], transparent)) },
  { key: 'sidebar', label: '左侧导航', fields: navigation('#a4a4ac', transparent, ['#56356817', '#c7a6df26']) },
  { key: 'topnav', label: '上方导航', fields: darkHighlights(navigation('#dfdfd6', transparent, transparent)) },
  { key: 'aside', label: '右侧导航', fields: darkHighlights(navigation('#a4a4ac', transparent, transparent)).map(item => item.key === 'active' ? { ...item, light: '#644078', dark: '#c7a6df' } : item) },
  { key: 'resources', label: '预览与下载', fields: [
    field('text', '手册资源链接文字', '#2469a5', '#8ec5ff'),
    field('hover', '手册资源链接悬浮文字', '#1d5688', '#b3d8ff'),
    field('background', '手册资源链接区域背景', '#f2f0fd', '#202127'),
    field('actionText', '下载列表及预览页下载文字', '#563568', '#d4b9e8'),
    field('actionHover', '下载列表及预览页悬浮文字', '#644078', '#c7a6df'),
    field('buttonText', '正文附件按钮文字', '#111111'),
    field('buttonBackground', '正文附件按钮背景', '#b8b2ec', '#a199e9'),
    field('buttonBorder', '正文附件按钮边框', '#a199e9', '#c7c3f3')
  ] }
]
export const themeModes = ['light', 'dark']
export function defaultColors() {
  return Object.fromEntries(themeModes.map(mode => [mode, Object.fromEntries(colorGroups.map(group => [group.key, Object.fromEntries(group.fields.map(item => [item.key, item[mode]]))]))]))
}
export function validColor(value, alpha = false) {
  return typeof value === 'string' && (alpha ? /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i : /^#[0-9a-f]{6}$/i).test(value)
}
export function validateColors(colors) {
  const exactKeys = (value, keys) => value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
  if (!exactKeys(colors, themeModes)) throw new Error('需要完整的亮色与暗色主题设置。')
  for (const mode of themeModes) {
    if (!exactKeys(colors[mode], colorGroups.map(group => group.key))) throw new Error('主题区域不完整或包含未知区域。')
    for (const group of colorGroups) {
      const values = colors[mode][group.key]
      if (!exactKeys(values, group.fields.map(item => item.key))) throw new Error(`${group.label}颜色字段不完整或包含未知字段。`)
      for (const item of group.fields) {
        if (!validColor(values[item.key], item.alpha)) throw new Error(`${mode === 'light' ? '亮色' : '暗色'}主题的“${group.label} / ${item.label}”需要有效的 HEX 色值${item.alpha ? '（可带透明度）' : ''}。`)
      }
    }
  }
  return Object.fromEntries(themeModes.map(mode => [mode, Object.fromEntries(colorGroups.map(group => [group.key, Object.fromEntries(group.fields.map(item => [item.key, colors[mode][group.key][item.key].toLowerCase()]))]))]))
}
export const colorVariable = (group, key) => `--ry-${group}-${key.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase())}`
export function themeCss(colors) {
  const validated = validateColors(colors)
  const aliases = [
    ['--ry-background', 'topnav-background'], ['--ry-background-soft', 'resources-background'], ['--ry-background-current', 'sidebar-active-background'],
    ['--ry-text', 'sidebar-text'], ['--ry-action-text', 'resources-button-text'], ['--ry-text-muted', 'aside-text'],
    ['--ry-accent', 'resources-button-background'], ['--ry-accent-hover', 'resources-button-border'], ['--ry-accent-soft', 'sidebar-active-background'],
    ['--ry-resource-link', 'resources-action-text'], ['--ry-link', 'resources-text'], ['--ry-link-hover', 'resources-hover'],
    ['--ry-directory-accent', 'aside-active'], ['--ry-directory-hover', 'sidebar-hover'], ['--ry-directory-soft', 'sidebar-active-background']
  ]
  return themeModes.map(mode => {
    const lines = colorGroups.flatMap(group => group.fields.map(item => `  ${colorVariable(group.key, item.key)}: ${validated[mode][group.key][item.key]};`))
    lines.push(...aliases.map(([legacy, current]) => `  ${legacy}: var(--ry-${current});`))
    return `${mode === 'light' ? 'html:root' : '.dark, html.dark, html:root[data-theme="dark"]'} {\n${lines.join('\n')}\n}`
  }).join('\n') + '\n'
}
