import { createHash } from 'node:crypto'
import { createReadStream, statSync } from 'node:fs'
const blockSize = 4 * 1024 * 1024

function detectedContentType(head) {
  if (head.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg'
  if (head.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'image/png'
  if (head.subarray(0, 4).toString('ascii') === 'RIFF' && head.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp'
  if (head.subarray(0, 2).toString('ascii') === 'PK' && [[3, 4], [5, 6], [7, 8]].some(pair => head[2] === pair[0] && head[3] === pair[1])) return 'application/zip'
  if (head.subarray(0, 6).equals(Buffer.from('377abcaf271c', 'hex'))) return 'application/x-7z-compressed'
  if (head.subarray(0, 6).equals(Buffer.from('526172211a07', 'hex'))) return 'application/vnd.rar'
  if (head.subarray(0, 2).toString('ascii') === 'MZ') return 'application/vnd.microsoft.portable-executable'
  return 'application/octet-stream'
}

// 七牛 qetag 使用 4 MiB 分块 SHA-1；它不是文件 SHA-256。
export async function inspectFile(absolute) {
  const before = statSync(absolute)
  if (!before.isFile()) throw new Error(`不是普通文件：${absolute}`)
  const sha256 = createHash('sha256'), blocks = []
  let chunkHash = createHash('sha1'), inBlock = 0, size = 0, head = Buffer.alloc(0)
  for await (const data of createReadStream(absolute, { highWaterMark: 1024 * 1024 })) {
    if (head.length < 1024) head = Buffer.concat([head, data.subarray(0, 1024 - head.length)])
    sha256.update(data)
    size += data.length
    let offset = 0
    while (offset < data.length) {
      const count = Math.min(blockSize - inBlock, data.length - offset)
      chunkHash.update(data.subarray(offset, offset + count))
      offset += count
      inBlock += count
      if (inBlock === blockSize) { blocks.push(chunkHash.digest()); chunkHash = createHash('sha1'); inBlock = 0 }
    }
  }
  if (inBlock || !blocks.length) blocks.push(chunkHash.digest())
  const qetag = Buffer.concat([Buffer.from([blocks.length === 1 ? 0x16 : 0x96]), blocks.length === 1 ? blocks[0] : createHash('sha1').update(Buffer.concat(blocks)).digest()]).toString('base64url')
  const after = statSync(absolute)
  if (size !== before.size || before.size !== after.size || before.mtimeMs !== after.mtimeMs) throw new Error(`读取期间文件变化：${absolute}`)
  if (head.toString('utf8').replace(/^\uFEFF/, '').startsWith('version https://git-lfs.github.com/spec/v1')) throw new Error(`Git LFS 指针不是资源内容：${absolute}`)
  return { size, sha256: sha256.digest('hex'), etag: qetag, contentType: detectedContentType(head) }
}
