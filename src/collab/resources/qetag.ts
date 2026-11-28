import { createHash } from 'node:crypto'

const sha1 = (v: Buffer) => createHash('sha1').update(v).digest()
export function qetag(data: Buffer) {
  const block = 4 * 1024 * 1024,
    parts = []
  for (let i = 0; i < data.length; i += block)
    parts.push(sha1(data.subarray(i, i + block)))
  return Buffer.concat(
    parts.length <= 1
      ? [Buffer.from([0x16]), parts[0] ?? sha1(data)]
      : [Buffer.from([0x96]), sha1(Buffer.concat(parts))],
  ).toString('base64url')
}
