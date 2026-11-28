import { projectRoot } from '../../src/core/filesystem/paths.mjs'
import assert from 'node:assert/strict'
import test from 'node:test'
import { promisify } from 'node:util'
import { execFile } from 'node:child_process'
import { readFile, mkdir, cp } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { load } from 'cheerio'
import { prosemirrorJSONToYDoc } from '@tiptap/y-tiptap'
import * as Y from 'yjs'
import { fixture } from './fixture.mjs'
import { planImport } from '../../src/collab/import/plan.ts'
import { editorSchema } from '../../src/collab/editor-schema.ts'
import { assertUniqueRoutes, chapterRoute, chooseObjectKey, publicObjectUrl, validObjectKey } from '../../src/core/content/collab-paths.mjs'

const exec = promisify(execFile)
const node = (...args) => exec(process.execPath,args,{env:process.env,windowsHide:true,timeout:120000})
const pilotDir = 'zh-CN/products/ecosystem/ry-e1/manual'
const hash = 'a'.repeat(64)

test('semantic routes, case collisions, encoded names and immutable object selection', async()=>{
  assert.equal(chapterRoute(pilotDir,'index'),`/docs/${pilotDir}/`)
  assert.equal(chapterRoute(pilotDir,'规格 2'),`/docs/${pilotDir}/%E8%A7%84%E6%A0%BC%202/`)
  assert.throws(()=>chapterRoute(pilotDir,'x%2Fy'))
  assert.throws(()=>assertUniqueRoutes([chapterRoute(pilotDir,'Spec'),chapterRoute(pilotDir,'spec')]))
  assert.throws(()=>assertUniqueRoutes([chapterRoute(pilotDir,'é'),chapterRoute(pilotDir,'e\u0301')]))
  const a=await chooseObjectKey(pilotDir,'images','hello world.webp',hash,()=>null)
  const b=await chooseObjectKey(pilotDir,'images','hello world.webp','a'.repeat(8)+'b'.repeat(56),k=>k===a.key ? hash : null)
  assert.match(b.key,/aaaaaaaab\.webp$/)
  assert.equal((await chooseObjectKey(pilotDir,'images','hello world.webp',hash,k=>k===a.key?hash:null)).reuse,true)
  assert.match(publicObjectUrl('https://example.invalid',a.key),/hello%20world/)
  for (const prefix of ['ProductsCenter', 'productCenter', 'ProductCenter']) {
    assert.ok(validObjectKey(`${prefix}/zh-CN/products/hands/common/sdk/common/ryhandlib.h`))
  }
})

test('14 real chapters round-trip and preserve existing delivery',async()=>{
  const report=await planImport()
  assert.deepEqual(report.blockers,[])
  assert.deepEqual(report.manuals.map(m=>m.chapters.length),[6,6,1,1])
  assert.ok(report.resources.length > 0)
  assert.equal(new Set(report.resources.map(resource => resource.key)).size, report.resources.length)
  assert.ok(report.resources.every(resource => resource.key.startsWith('ProductsCenter/')))
  const guides=report.manuals.slice(2).map(m=>m.chapters[0])
  assert.ok(guides.every(c=>c.references.some(r=>r.status==='outside-pilot') && c.references.some(r=>r.status==='existing-attachment' && r.key?.includes('/zh-CN/products/hands/common/software/drivers/USB-CAN-X_Windows_Driver.zip'))))
  const schema=editorSchema()
  for (const {body} of report.manuals.flatMap(m=>m.chapters)) {
    schema.nodeFromJSON(body).check()
    const doc=prosemirrorJSONToYDoc(schema,body,'body')
    assert.ok(doc.getXmlFragment('body').length)
    doc.destroy()
  }
})

test('isolated MariaDB import, publish, edit, and reimport', {skip:!(process.env.ACCEPTANCE_MARIADB_BIN || process.env.ACCEPTANCE_ISOLATED_MARIADB_URL),timeout:240000},async t=>{
  const {pool, ensureSchema,sandbox}=await fixture(t,'https://workbench.acceptance.invalid')
  const output = join(sandbox, 'published-docs')
  await mkdir(output)
  process.env.COLLAB_WORK_DIR = join(sandbox, 'publish-work')
  process.env.COLLAB_PUBLISH_TARGET = output
  process.env.COLLAB_QINIU_PUBLIC_BASE='https://assets.acceptance.invalid'
  process.env.COLLAB_PUBLIC_ORIGIN='https://docs.acceptance.invalid'
  await ensureSchema()
  const {importReport}=await import('../../src/collab/import/apply.ts')
  const report=await planImport()
  const sample={...report,manuals:report.manuals.map(m=>({...m,chapters:m.chapters.filter(c=>c.slug===(m.chapters.length===1?'index':'specifications'))}))}
  assert.equal((await importReport(pool,sample)).chapters,4)
  const build=async()=>{
    const { stdout } = await node('src/collab/publish/run.ts')
    assert.equal(JSON.parse(stdout.trim().split(/\r?\n/).at(-1)).status, 'published')
  }
  await build()
  const readPage = async c=>readFile(join(output,...c.route.slice(6).split('/').filter(Boolean),'index.html'),'utf8')
  for (const m of sample.manuals) for(const c of m.chapters) {
    const $=load(await readPage(c))
    const inline=[]
    const scan=(node,inCell=false)=>{
      if (node.type==='inlineResource') inline.push([node.attrs.resourceId,inCell])
      for(const child of node.content??[]) scan(child,inCell||['tableHeader','tableCell'].includes(node.type))
    }
    scan(c.body)
    assert.deepEqual($('article img').toArray().map(el=>[$(el).attr('src').split('/').at(-1),!!$(el).closest('td,th').length]),inline.map(([id,cell])=>[report.resources.find(r=>r.id===id).key.split('/').at(-1),cell]))
    const anchors=[]
    const collect=n=>{if(n.type==='heading'&&n.attrs.anchor) anchors.push(n.attrs.anchor);for(const k of n.content??[])collect(k)}
    collect(c.body)
    for(const anchor of anchors) assert.equal($('article [id]').toArray().some(el=>$(el).attr('id')===anchor),true,anchor)
  }
  assert.deepEqual(await importReport(pool,report),{manuals:0,chapters:10,preserved:4,deleted:0})
  for (const m of report.manuals) {
    const [ordered]=await pool.execute('SELECT chapter_id FROM collab_chapters WHERE manual_id=? ORDER BY position',[m.id])
    assert.deepEqual(ordered.map(r=>r.chapter_id),m.chapters.map(c=>c.id))
  }
  const c=sample.manuals[0].chapters[0]
  const [[row]]=await pool.execute('SELECT body FROM collab_chapters WHERE chapter_id=?',[c.id])
  const doc=new Y.Doc();Y.applyUpdate(doc,row.body)
  const p=new Y.XmlElement('paragraph');doc.getXmlFragment('body').push([p]);p.push([new Y.XmlText('Pilot saved marker')])
  const body=Buffer.from(Y.encodeStateAsUpdate(doc));doc.destroy()
  const {appendVersion}=await import('../../src/collab/server/history.ts')
  const db=await pool.getConnection()
  try {await db.beginTransaction();await db.execute('UPDATE collab_chapters SET body=? WHERE chapter_id=?',[body,c.id]);await appendVersion(db,c.id,1,body,'Pilot saved',row.body);await db.commit()} finally {db.release()}
  assert.doesNotMatch(await readPage(c),/Pilot saved marker/)
  assert.equal((await importReport(pool,report)).preserved,14)
  await build()
  assert.match(await readPage(c),/Pilot saved marker/)
  if (process.env.PILOT_KEEP_PREVIEW==='1') {
    const preview=join(projectRoot,'.cache','collab-pilot',`verified-output-${randomUUID()}`)
    await cp(output,preview,{recursive:true,force:false,errorOnExist:true})
    console.log(`试点隔离产物：${preview}`)
  }
  const [before]=await pool.query('SELECT HEX(object_key) AS k FROM collab_resources ORDER BY k')
  await pool.execute('UPDATE collab_chapter_sources SET slug=? WHERE chapter_id=?', ['规格 2', c.id])
  await build()
  const [after]=await pool.query('SELECT HEX(object_key) AS k FROM collab_resources ORDER BY k')
  assert.deepEqual(after,before)
  assert.match(await readFile(join(output,...pilotDir.split('/'),'规格 2','index.html'),'utf8'),/Pilot saved marker/)
})
