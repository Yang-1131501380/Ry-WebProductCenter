import path from 'node:path'
import { statSync } from 'node:fs'
import { parentPort, workerData } from 'node:worker_threads'
import SevenZip from '7z-wasm'
import { hashFile } from '../../core/filesystem/resource-files.mjs'

try {
  const { model, sourceDirectory, destination, files, compression = 5 } = workerData
  const errors = []
  const sevenZip = await SevenZip({ print: () => {}, printErr: line => errors.push(line), stdin: () => null })
  sevenZip.FS.mkdir('/models')
  sevenZip.FS.mkdir(`/models/${model}`)
  sevenZip.FS.mount(sevenZip.NODEFS, { root: sourceDirectory }, `/models/${model}`)
  sevenZip.FS.mkdir('/output')
  sevenZip.FS.mount(sevenZip.NODEFS, { root: path.dirname(destination) }, '/output')
  sevenZip.FS.chdir('/models')
  const status = sevenZip.callMain(['a', '-tzip', `-mx=${compression}`, '-mmt=1', '-bd', '-bsp0', '-sccUTF-8', '-y', '--', `/output/${path.basename(destination)}`, ...files.map(file => `${model}/${file}`)])
  if (status !== 0) throw new Error(errors.join('\n') || `7-Zip 退出：${String(status)}`)
  parentPort.postMessage({ size: statSync(destination).size, sha256: await hashFile(destination) })
} catch (error) {
  parentPort.postMessage({ error: error.message })
}
