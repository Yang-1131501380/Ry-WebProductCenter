import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { contentRoot } from '../../src/core/filesystem/paths.mjs'
import { planImport } from '../../src/collab/import/plan.ts'
import { closeHttp, ephemeralPort, fake, fixture, host, listening } from './fixture.mjs'

// Real production API and sync handlers on loopback, with a new, empty acceptance database.
export async function workbenchScenario(t) {
  const port = await ephemeralPort(), origin = `http://${host}:${port}`
  const { pool, ensureSchema, createCollabServer, cleanup } = await fixture(t, origin)
  await ensureSchema()
  const report = await planImport(['zh-CN:ry-h2-w0611', 'zh-CN:ry-e1', 'en:ry-e1-en'])
  const { importReport } = await import('../../src/collab/import/apply.ts')
  await importReport(pool, report)
  const manual = report.manuals[0], chapter = manual.chapters.find(c => c.slug === 'specifications')
  const { createSession } = await import('../../src/collab/server/auth.ts')
  const session = await createSession({ openId: 'local-review', appId: fake.appId, name: '林研', avatarUrl: '' })
  const api = createCollabServer({ port })
  await listening(api)
  cleanup(() => closeHttp(api))
  const browser = await chromium.launch(process.env.ACCEPTANCE_CHROME ? { executablePath: process.env.ACCEPTANCE_CHROME } : { channel: 'chrome' })
  cleanup(() => browser.close())
  const files = new Map(report.resources.map(a => [a.id, a.source]))
  async function newReader() {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN' })
    await context.addCookies([{ name: 'collab_session', value: session, url: origin, httpOnly: true }])
    await context.route('**/api/resources/*', async route => {
      const file = files.get(new URL(route.request().url()).pathname.split('/').pop())
      return file ? route.fulfill({ path: join(contentRoot, file) }) : route.continue()
    })
    return context.newPage()
  }
  return { origin, newReader, chapter, manual, pool }
}
