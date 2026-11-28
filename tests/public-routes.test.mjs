import assert from 'node:assert/strict'
import test from 'node:test'
import { buildPublicRoutes, publicRoute } from '../src/site/build/public-routes.mjs'

void test('public routes follow manual and attachment ownership without changing logical identities', () => {
  const pages = ['products/hand/index.md', 'en/products/hand/downloads.md', 'products/hand-software/index.md', 'protocols/modbus-rtu.md', 'en/protocols/modbus-rtu.md', 'protocols/index.md', 'products/shared/previews/Hands/a+b.xlsx.md', 'products/shared/previews/Grippers/a+b.xlsx.md']
  const records = [
    { id: 'hand', sourceDirectory: 'zh-CN/products/hands/hand/documents/manual' },
    { id: 'hand-software', sourceDirectory: 'zh-CN/products/hands/hand/documents/host-software' },
    { id: 'modbus-rtu', sourceDirectory: 'zh-CN/products/hands/common/documents/modbus-rtu' }
  ]
  const files = [
    { preview: '/products/shared/previews/Hands/a%2Bb.xlsx.html', source: 'zh-CN/products/hands/common/documents/a+b.xlsx' },
    { preview: '/products/shared/previews/Grippers/a%2Bb.xlsx.html', source: 'zh-CN/products/grippers/common/documents/a+b.xlsx' }
  ]
  const routes = buildPublicRoutes(pages, records, files)
  assert.deepEqual(Object.values(routes), [
    '/products/hands/hand/index.html', '/en/products/hands/hand/downloads.html', '/products/hands/hand/host-software/index.html',
    '/products/hands/common/modbus-rtu/index.html', '/en/products/hands/common/modbus-rtu/index.html', '/protocols/index.html',
    '/products/hands/common/previews/a+b.xlsx.html', '/products/grippers/common/previews/a+b.xlsx.html'
  ])
  assert.equal(publicRoute('/products/docs/products/hand/?mode=1#start', routes), '/products/docs/products/hands/hand/index.html?mode=1#start')
  assert.equal(publicRoute('/products/shared/previews/Hands/a%2Bb.xlsx.html', routes), '/products/hands/common/previews/a%2Bb.xlsx.html')
  assert.equal(publicRoute('https://www.ruirobot.cn/products/docs/en/protocols/modbus-rtu.html', routes), 'https://www.ruirobot.cn/products/docs/en/products/hands/common/modbus-rtu/index.html')
  const cdn = 'https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/documents/a%2Bb.xlsx'
  assert.equal(publicRoute(cdn, routes), cdn)
})

void test('same-name previews within one scope retain their physical subdirectories', () => {
  const files = ['tools', 'linux'].map(group => ({ preview: `/products/shared/previews/${group}/setup.sh.html`, source: `zh-CN/products/hands/common/sdk/${group}/setup.sh` }))
  const routes = buildPublicRoutes(files.map(file => file.preview.slice(1).replace('.html', '.md')), [], files)
  assert.deepEqual(Object.values(routes), ['tools', 'linux'].map(group => `/products/hands/common/previews/sdk/${group}/setup.sh.html`))
})
