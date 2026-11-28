// 读取迁移所需的现有内容：站点配置、主题、登记、生成结果与源手册。
import { prepareDocs } from '../../../src/site/build/prepare-docs.mjs'
import { readSiteConfig } from '../../../src/core/site/site-config.mjs'
import { readLegacyThemeSettings } from '../../../src/core/theme/read.mjs'
import { discoverManuals } from './discover-manuals.mjs'

export async function readWorkspace({ root, fresh = false } = {}) {
  const siteConfig = readSiteConfig(root)
  const theme = readLegacyThemeSettings(root)
  const { data } = await prepareDocs({ freshHashes: fresh, quiet: true })
  // prepareDocs 会按站点配置刷新登记顺序，重新读取以保证模型使用当前生效顺序。
  return { root, siteConfig, theme, data, manuals: discoverManuals(root) }
}
