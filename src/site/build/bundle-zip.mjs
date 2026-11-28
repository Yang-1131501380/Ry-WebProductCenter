import { mkdirSync, renameSync, rmSync } from 'node:fs'
import path from 'node:path'
import { Worker } from 'node:worker_threads'

export async function buildBundle({ model, sourceDirectory, destination, files, label, compression = 5 }) {
  mkdirSync(path.dirname(destination), { recursive: true })
  const temporary = `${destination}.${process.pid}.tmp.zip`
  rmSync(temporary, { force: true })
  try {
    const generated = await new Promise((resolve, reject) => {
      const worker = new Worker(new URL('./bundle-zip.worker.mjs', import.meta.url), {
        workerData: { model, sourceDirectory, destination: temporary, files, compression }
      })
      let result
      worker.once('message', message => { result = message })
      worker.once('error', reject)
      worker.once('exit', code => {
        if (code !== 0 || !result || result.error) reject(new Error(`${model} ${label}打包失败：${result?.error ?? `进程退出 ${code}，未生成 ZIP`}`))
        else resolve(result)
      })
    })
    renameSync(temporary, destination)
    return generated
  } finally { rmSync(temporary, { force: true }) }
}
