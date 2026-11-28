// Archived incremental import CLI; retained to preserve pre-existing worktree changes.
import { parseArgs } from 'node:util'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { projectRoot } from '../src/core/filesystem/paths.mjs'
import { safePath } from '../src/core/filesystem/resource-files.mjs'
import { publicObjectUrl } from '../src/core/content/collab-paths.mjs'
import { publicDigest } from '../src/collab/resources/public-digest.ts'
import { digest, planImport } from '../src/collab/import/plan.ts'
import { target, verifyFile } from '../scripts/runtime/storage/upload-plan.mjs'
import { findQshell, assertTrustedQshell, acquireApplyLock, makeRunner, makeAdapter } from '../scripts/runtime/storage/upload-qshell.mjs'
import { performUpload, summarize, validateTrial } from '../scripts/runtime/storage/upload-run.mjs'

const {values:v}=parseArgs({options:{manifest:{type:'string'},'dry-run':{type:'boolean'},apply:{type:'boolean'},'authorize-sha256':{type:'string'},trial:{type:'string'},qshell:{type:'string'}}})
try {
  if (!v.manifest || (v.apply && v['dry-run'])) throw Error('用法：--manifest <导入预演报告> [--dry-run | --apply --authorize-sha256 <SHA-256> [--trial <对象键>]]')
  const raw=await readFile(path.resolve(projectRoot,v.manifest),'utf8'), report=JSON.parse(raw), sha=digest(raw)
  if (report.assetBase!==target.domain || report.blockers.length) throw Error('资源报告无效')
  const entries=report.resources.map(r=>{
    if (r.catalogCard && !r.source.startsWith('src/site/theme/assets/')) throw Error('卡片原件路径无效')
    const source = r.catalogCard ? r.source : `content/${r.source}`
    return {...r, source, absolute:safePath(projectRoot,source), url:publicObjectUrl(target.domain,r.key)}
  })
  for (const entry of entries) await verifyFile(entry,entry.absolute)
  validateTrial(entries,v.trial)
  console.log(JSON.stringify({target,sha256:sha,objects:entries.map(({source,key,size,sha256,expected})=>({source,key,size,sha256,expected}))}))
  if (v.apply) {
    if (v['authorize-sha256']!==sha) throw Error('请审核完整清单后提供对应 SHA-256')
    const regenerated=await planImport(report.selection,report.occupied)
    const normalized=report.resources.map(r=>({...r,expected:r.expected==='new'?'check-remote':r.expected}))
    if (regenerated.blockers.length || JSON.stringify(regenerated.resources)!==JSON.stringify(normalized)) throw Error('资源计划与来源不符')
    const exe=findQshell(v.qshell);await assertTrustedQshell(exe)
    const cache=safePath(projectRoot,'.cache/storage-upload',{optional:true})
    await mkdir(cache,{recursive:true})
    const release=acquireApplyLock(path.join(cache,'apply.lock'))
    const runDir=safePath(projectRoot,`.cache/storage-upload/collab-${randomUUID()}`,{optional:true})
    const receipt=safePath(projectRoot,`.cache/storage-upload/collab-trial-${sha}.json`,{optional:true})
    let adapter,results=[]
    const verifyPublic=async entry=>{
      const got=await publicDigest(report.assetBase,entry.key)
      if (got.sha256!==entry.sha256 || got.bytes!==entry.size) throw Error(`公开对象摘要不符：${entry.key}`)
    }
    try {
      let trialKey
      if (!v.trial) {
        const prior=JSON.parse(await readFile(receipt,'utf8'))
        if (prior.manifestSha256!==sha) throw Error('缺少对应的已核验试传记录')
        validateTrial(entries,prior.key)
        trialKey=prior.key
        await verifyPublic(entries.find(e=>e.key===trialKey))
      }
      await mkdir(runDir)
      adapter=makeAdapter(makeRunner(exe),runDir,exe,{assertLock:release.assertHeld,manifestSha256:sha})
      const remote = await adapter.list()
      for (const entry of entries) if (remote.has(entry.key)) await verifyPublic(entry)
      results=await performUpload(entries,{adapter,apply:true,trial:v.trial,requiredRemoteKey:trialKey,onUpdate:rows=>writeFile(path.join(runDir,'results.json'),JSON.stringify(rows,null,2))})
      const summary=summarize(results)
      if (summary.failed || summary.conflicts) throw Error(`七牛上传未完成：${runDir}`)
      for (const entry of results.filter(r=>r.selected)) await verifyPublic(entry)
      if (v.trial) await writeFile(receipt,JSON.stringify({manifestSha256:sha,key:v.trial,verifiedAt:new Date().toISOString()}))
      console.log(JSON.stringify({runDir,summary,publicSha256Verified:summary.selected}))
    } finally {try {adapter?.cleanup(results)} finally {release()}}
  }
} catch(e) {console.error(e.message);process.exitCode=1}
