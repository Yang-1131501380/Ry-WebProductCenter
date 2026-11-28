// Static build from the checked-in site definitions and local product content.
import path from 'node:path'
import { performance } from 'node:perf_hooks'
import { readFileSync } from 'node:fs'
import { build } from 'astro'
import { loadModel } from '../../../src/core/model/model-io.mjs'
import { validateModel } from '../../../src/core/model/validate.mjs'
import { isStagedDist } from '../../../src/site/build/site-output.mjs'
import { writeChanged } from '../../../src/core/filesystem/generation-cache.mjs'
import { readDeliveryPolicy } from '../../../src/site/build/resource-delivery.mjs'
import { siteSourceRoot, cacheRoot, projectRoot } from '../../../src/core/filesystem/paths.mjs'

async function buildTo(outDir) {
  const { prepareDocs } = await import('../../../src/site/build/prepare-docs.mjs')
  const { verifyResourceDelivery, reportResourceDelivery } = await import('../../../src/site/build/verify-resource-delivery.mjs')
  if (!isStagedDist(projectRoot, outDir)) throw new Error('正式构建须先写入本站暂存目录。')
  const model = loadModel(projectRoot)
  if (!model) throw new Error('正式构建需要 content/site-definitions。')
  const issues = validateModel(model)
  if (issues.length) throw new Error(`正式模型校验失败：${JSON.stringify(issues)}`)
  const started = performance.now()
  const sources = readDeliveryPolicy().resources.map(asset => asset.source)
  const report = await verifyResourceDelivery(sources)
  if (report.resources.some(asset => asset.verification !== 'verified')) {
    reportResourceDelivery(sources)
    throw new Error('七牛交付验证未通过：先同步并确认对象，再重新构建。')
  }
  await prepareDocs({ quiet: true })
  await build({ root: siteSourceRoot, configFile: 'astro.config.mjs', outDir })
  const phases = JSON.parse(readFileSync(path.join(cacheRoot, 'build-phases.json'), 'utf8'))
  const buildTotalMs = performance.now() - started
  const metrics = { ...phases, buildMs: buildTotalMs - phases.totalMs, buildTotalMs }
  writeChanged(path.join(cacheRoot, 'last-build.json'), JSON.stringify(metrics, null, 2) + '\n')
  reportResourceDelivery(sources)
  console.log('Astro 构建完成，总计 ' + metrics.buildTotalMs.toFixed(1) + ' ms。')
}

if (process.argv.length !== 3) throw Error('需要文件版归档暂存目录。')
await buildTo(path.resolve(process.argv[2]))
