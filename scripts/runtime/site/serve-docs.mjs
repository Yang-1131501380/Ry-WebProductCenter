import { docsBase } from '../../../src/site/build/public-url.mjs'
import { createServer } from 'node:http'
import path from 'node:path'
import { docsPort, projectRoot } from '../../../src/core/filesystem/paths.mjs'
import { serveSiteOutput } from '../../../src/site/build/site-output.mjs'
import { servePublishedSite } from '../../../src/site/build/published-site.mjs'

const root = path.resolve(projectRoot, process.env.COLLAB_PUBLISH_TARGET || '.cache/collab-target')
const host = process.env.DOCS_HTTP_HOST || '0.0.0.0'
const port = Number(process.env.DOCS_HTTP_PORT || docsPort)
const localDist = process.argv.includes('--dist')
const server = createServer(localDist ? serveSiteOutput(projectRoot) : servePublishedSite(root))
server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE' ? `资料站端口 ${port} 已被占用。` : '资料站启动失败：' + error.message)
  process.exitCode = 1
})
server.listen(port, host, () => {
  console.log(`资料站：${host}:${port}${docsBase}/（${localDist ? '本地 dist' : '当前成功发布的冻结快照'}）`)
})
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { server.close(); server.closeAllConnections() })
