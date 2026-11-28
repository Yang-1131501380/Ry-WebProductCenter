// 正式模型与旧站点配置共用的布局参数；默认值只供初始化和旧格式迁移使用。
export const layoutFields = Object.freeze(Object.fromEntries(Object.entries({
  contentMaxWidth: [720, 2000, 1240], sidebarWidth: [220, 520, 300], rightAsideWidth: [180, 480, 280],
  topnavSize: [12, 36, 20], sidebarSize: [12, 32, 20], asideSize: [12, 28, 17.5], headerHeight: [44, 128, 76],
  navLineHeight: [1, 2.5, 1.45], navSpacing: [0, 24, 9], cardRadius: [0, 40, 14], cardGap: [8, 64, 28],
  cardTitleSize: [12, 40, 18], cardTextSize: [10, 28, 13], cardImageSize: [40, 240, 80], cardPadding: [8, 64, 24]
}).map(([key, values]) => [key, Object.freeze(values)])))

export const LAYOUT_FIELDS = Object.freeze(Object.fromEntries(Object.entries(layoutFields).map(([key, [min, max]]) => [key, Object.freeze([min, max])])))
const variables = {
  contentMaxWidth: 'content-width', sidebarWidth: 'sidebar-width', rightAsideWidth: 'aside-width',
  topnavSize: 'top-size', sidebarSize: 'side-size', asideSize: 'aside-size', headerHeight: 'header-height',
  navLineHeight: 'nav-line', navSpacing: 'nav-spacing', cardRadius: 'card-radius', cardGap: 'card-gap',
  cardTitleSize: 'card-title', cardTextSize: 'card-text', cardImageSize: 'card-image', cardPadding: 'card-padding'
}

export function defaultLayout() {
  return Object.fromEntries(Object.entries(layoutFields).map(([key, [, , value]]) => [key, value]))
}

export function layoutIssues(layout) {
  if (!layout || typeof layout !== 'object' || Array.isArray(layout)) return [{ key: '', message: '缺少全局布局。', code: 'MISSING_FIELD' }]
  const issues = []
  for (const key of Object.keys(layout)) if (!Object.hasOwn(layoutFields, key)) issues.push({ key, message: '布局字段不在允许范围内。', code: 'UNKNOWN_FIELD' })
  for (const [key, [min, max]] of Object.entries(layoutFields)) {
    if (!Object.hasOwn(layout, key)) issues.push({ key, message: '缺少布局字段。', code: 'MISSING_FIELD' })
    else if (typeof layout[key] !== 'number' || !Number.isFinite(layout[key]) || layout[key] < min || layout[key] > max) issues.push({ key, message: `布局需要 ${min}–${max} 的数字。`, code: 'INVALID_VALUE' })
  }
  return issues
}

export function validateLayout(layout) {
  const [issue] = layoutIssues(layout)
  if (issue) throw new Error(`${issue.key ? `${issue.key}：` : ''}${issue.message}`)
  return Object.fromEntries(Object.keys(layoutFields).map(key => [key, layout[key]]))
}

export function layoutCss(layout) {
  const value = validateLayout(layout)
  return `html:root {\n${Object.entries(variables).map(([key, name]) => `  --site-${name}: ${value[key]}${key === 'navLineHeight' ? '' : 'px'};`).join('\n')}\n}`
}
