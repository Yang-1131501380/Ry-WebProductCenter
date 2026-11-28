import { createHmac, timingSafeEqual } from 'node:crypto'

const encode = (value: string | Buffer) => Buffer.from(value).toString('base64').replaceAll('+', '-').replaceAll('/', '_')
const mac = (key: string, text: string, algorithm = 'sha1') => encode(createHmac(algorithm, key).update(text).digest())
export function qiniu() {
  const { COLLAB_QINIU_AK: ak, COLLAB_QINIU_SK: sk, COLLAB_QINIU_BUCKET: bucket = 'ruiyanrobot',
    COLLAB_QINIU_UPLOAD: endpoint = 'https://up.qiniu.com', COLLAB_QINIU_PUBLIC_BASE: base = 'https://img.ruiyanrobot.com' } = process.env
  if (!ak || !sk || new URL(endpoint).protocol !== 'https:' || new URL(base).protocol !== 'https:') throw Error('七牛上传尚未配置')
  return { ak, sk, bucket, endpoint, base }
}
type Config = ReturnType<typeof qiniu>
export function uploadToken(config: Config, key: string, bytes: number, deadline: number, replace = false) {
  const policy = encode(JSON.stringify({ scope: `${config.bucket}:${key}`, insertOnly: Number(!replace), deadline,
    fsizeLimit: bytes, returnBody: '{"key":"$(key)","hash":"$(etag)","size":$(fsize)}' }))
  return `${config.ak}:${mac(config.sk, policy)}:${policy}`
}
export async function statObject(config: Config, key: string) {
  const path = `/stat/${encode(`${config.bucket}:${key}`)}`
  const host = 'rs.qiniuapi.com'
  const date = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '')
  const contentType = 'application/x-www-form-urlencoded'
  const signature = mac(config.sk, `GET ${path}\nHost: ${host}\nContent-Type: ${contentType}\nX-Qiniu-Date: ${date}\n\n`)
  const response = await fetch(`https://${host}${path}`, {
    headers: { Authorization: `Qiniu ${config.ak}:${signature}`, 'X-Qiniu-Date': date, 'Content-Type': contentType },
    redirect: 'error', signal: AbortSignal.timeout(15_000),
  })
  if (response.status === 612) { await response.body?.cancel(); return null }
  if (!response.ok) { await response.body?.cancel(); throw Error(`七牛查验失败：${response.status} ${key}`) }
  const { hash, fsize } = await response.json() as { hash: string; fsize: number }
  if (!/^[\w-]{28}$/.test(hash) || !Number.isSafeInteger(fsize)) throw Error(`七牛对象元数据无效：${key}`)
  return { hash, bytes: fsize }
}
export type UploadGrant = { key: string; manualId: string; filename: string; bytes: number; deadline: number; session: string }
export function signGrant(config: Config, grant: UploadGrant) {
  const payload = encode(JSON.stringify(grant))
  return `${payload}.${mac(config.sk, `collab-upload:${payload}`, 'sha256')}`
}
export function verifyGrant(config: Config, ticket: string, session: string, now: number): UploadGrant | null {
  const [payload, signature, ...rest] = ticket.split('.')
  if (!payload || !signature || rest.length) return null
  const a = Buffer.from(signature), b = Buffer.from(mac(config.sk, `collab-upload:${payload}`, 'sha256'))
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  const grant = JSON.parse(Buffer.from(payload, 'base64url').toString()) as UploadGrant
  return grant.session === session && grant.deadline > now ? grant : null
}
