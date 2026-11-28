// The retired file site's public catalog URLs are retained as views of the
// frozen catalog. These are URL aliases, not a second model or manual catalog.
const legacyLines = [
  { id: 'hands', lines: ['灵巧手', 'hands'], zh: '灵巧手', en: 'Dexterous hands' },
  { id: 'grippers', lines: ['夹爪', 'grippers'], zh: '夹爪', en: 'Grippers' },
  { id: 'servos', lines: ['伺服器', 'servos'], zh: '伺服器', en: 'Servos' },
  { id: 'ecosystem', lines: ['生态产品', 'ecosystem'], zh: '生态产品', en: 'Ecosystem' },
  { id: 'software', lines: [], zh: '软件资料', en: 'Software documentation' },
]
export const catalogAliases = [
  { path: 'en/index.html', source: 'en', language: 'en', title: 'Product documentation' },
  ...legacyLines.flatMap(({ id, lines, zh, en }) => [
    { path: `categories/${id}.html`, source: `categories/${id}`, language: 'zh-CN', title: zh, lines, id },
    { path: `en/categories/${id}.html`, source: `en/categories/${id}`, language: 'en', title: en, lines, id },
  ]),
]
