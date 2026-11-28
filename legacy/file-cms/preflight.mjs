import { accessSync, constants, existsSync } from 'node:fs'
import path from 'node:path'
import { workspaceRoot } from './server/manuals.mjs'
import { config } from './server/collaboration/state.mjs'

try {
  if (Number(process.versions.node.split('.')[0]) < 24) throw new Error('需要 Node.js 24 或更高版本。')
  const root = workspaceRoot()
  const { root: data } = config()
  if (data === root || data === path.join(root, 'content') || data.startsWith(path.join(root, 'content') + path.sep)) throw new Error('运行状态不能放入正式内容目录。')
  for (const required of ['content/model/site.json', 'scripts/runtime/site/build-docs.mjs', 'src/site/build/verify-site-output.mjs', 'package-lock.json']) {
    if (!existsSync(path.join(root, required))) throw new Error('工作区缺少 ' + required)
  }
  accessSync(existsSync(data) ? data : path.dirname(data), constants.W_OK)
  console.log('后台环境检查通过；请通过 LAN 访问链接登录。')
} catch (error) { console.error(error.message); process.exitCode = 1 }
