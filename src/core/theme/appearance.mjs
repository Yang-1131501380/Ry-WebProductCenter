// 主题排版的字段、校验和 CSS 映射由后台与资料站共用。
const font = (id, label, stack) => ({ id, label, stack })
export const textFonts = [
  font('default', '当前默认', '"Noto Sans SC", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Liberation Sans", sans-serif'),
  font('system', '系统默认', 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif'),
  font('yahei', '微软雅黑', '"Microsoft YaHei", "PingFang SC", sans-serif'),
  font('simsun', '宋体', 'SimSun, "宋体", "Songti SC", serif'),
  font('simhei', '黑体', 'SimHei, "黑体", "Heiti SC", "Microsoft YaHei", sans-serif'),
  font('dengxian', '等线', 'DengXian, "等线", "Microsoft YaHei", sans-serif'),
  font('arial', 'Arial', 'Arial, "Microsoft YaHei", sans-serif'),
  font('inter', 'Inter', 'Inter, "PingFang SC", "Microsoft YaHei", sans-serif')
]
export const codeFonts = [
  font('default', '当前默认', 'initial'),
  font('consolas', 'Consolas', 'Consolas, "Liberation Mono", Menlo, monospace'),
  font('monospace', '系统等宽字体', 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace')
]
const number = (key, label, value, min, max, unit, variable, step = 1) => ({ key, label, value, min, max, unit, variable, step })
export const appearanceGroups = [
  { key: 'typography', label: '正文排版', fonts: [
    { key: 'bodyFont', label: '正文字体', variable: '--ry-font-body', options: textFonts },
    { key: 'headingFont', label: '标题字体', variable: '--ry-font-heading', options: textFonts },
    { key: 'uiFont', label: '界面字体', variable: '--ry-font-ui', options: textFonts },
    { key: 'codeFont', label: '代码字体', variable: '--ry-font-code', options: codeFonts }
  ], fields: [
    number('bodySize', '桌面正文字号', 16, 12, 24, 'px', '--ry-desktop-body-size'),
    number('tableSize', '桌面表格字号', 16, 10, 24, 'px', '--ry-desktop-table-size'),
    number('bodyLineHeight', '桌面正文行高', 1.65, 1.2, 2.4, '', '--ry-desktop-line-height', 0.05),
    number('paragraphSpacing', '桌面段落下间距', 20, 0, 48, 'px', '--ry-desktop-paragraph-space')
  ] },
  { key: 'layout', label: '正文宽度', fonts: [], fields: [
    number('contentWidth', '桌面正文占比', 75, 55, 90, '%', '--ry-desktop-content-width')
  ] },
  { key: 'media', label: '图片限制', fonts: [], fields: [
    number('imageWidthLimit', '正文图片最大宽度', 640, 160, 1600, 'px', '--ry-image-width-limit'),
    number('imageHeightLimit', '正文图片最大高度', 480, 120, 1200, 'px', '--ry-image-height-pixels'),
    number('imageContentWidth', '桌面图片内容区占比', 85, 30, 100, '%', '--ry-desktop-image-content-width'),
    number('tableImageWidthLimit', '表格图片最大宽度', 420, 80, 800, 'px', '--ry-table-image-width-limit'),
    number('tableImageHeightLimit', '表格图片最大高度', 360, 80, 800, 'px', '--ry-table-image-height-pixels')
  ] }
]
export function defaultAppearance() {
  return Object.fromEntries(appearanceGroups.map(group => [group.key, Object.fromEntries([
    ...group.fonts.map(item => [item.key, 'default']),
    ...group.fields.map(item => [item.key, item.value])
  ])]))
}
export const exactKeys = (value, keys) => value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
export function validateAppearance(value) {
  if (!exactKeys(value, appearanceGroups.map(group => group.key))) throw new Error('排版设置分组不完整或包含未知分组。')
  for (const group of appearanceGroups) {
    const values = value[group.key]
    if (!exactKeys(values, [...group.fonts, ...group.fields].map(item => item.key))) throw new Error(`${group.label}字段不完整或包含未知字段。`)
    for (const item of group.fonts) {
      if (!item.options.some(option => option.id === values[item.key])) throw new Error(`“${item.label}”需要选择预设字体。`)
    }
    for (const item of group.fields) {
      const number = values[item.key]
      if (typeof number !== 'number' || !Number.isFinite(number) || number < item.min || number > item.max || Math.abs((number - item.min) / item.step - Math.round((number - item.min) / item.step)) > 1e-6) {
        throw new Error(`“${item.label}”需要 ${item.min}–${item.max}${item.unit} 的数字，步长 ${item.step}。`)
      }
    }
  }
  return Object.fromEntries(appearanceGroups.map(group => [group.key, { ...value[group.key] }]))
}
export function appearanceVariables(appearance) {
  const value = validateAppearance(appearance)
  const variables = {}
  for (const group of appearanceGroups) {
    for (const item of group.fonts) variables[item.variable] = item.options.find(option => option.id === value[group.key][item.key]).stack
    for (const item of group.fields) variables[item.variable] = `${value[group.key][item.key]}${item.unit}`
  }
  variables['--ry-desktop-content-ratio'] = String(value.layout.contentWidth / 100)
  // Only navigation opts into the self-hosted font; custom UI presets still win.
  variables['--ry-font-navigation'] = value.typography.uiFont === 'default'
    ? '"Noto Sans SC Navigation", ' + variables['--ry-font-ui']
    : variables['--ry-font-ui']
  variables['--ry-image-height-limit'] = 'min(60vh, var(--ry-image-height-pixels))'
  variables['--ry-table-image-height-limit'] = 'min(45vh, var(--ry-table-image-height-pixels))'
  return variables
}
export function appearanceCss(appearance) {
  // Astro may place base styles after the inline saved theme; configured values take precedence.
  return `html:root {\n${Object.entries(appearanceVariables(appearance)).map(([key, value]) => `  ${key}: ${value};`).join('\n')}\n}`
}
