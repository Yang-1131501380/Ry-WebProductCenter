export const largeUpload = 200 * 1024 * 1024

export async function uploadResource(file: File, chapterId: string, kind: 'media' | 'attachment', signal?: AbortSignal) {
  async function post<T>(url: string, body: unknown): Promise<T> {
    const result = await fetch(url, { method: 'POST', signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    if (!result.ok) throw Error('七牛上传凭证或资源登记失败。')
    return result.json()
  }
  const { endpoint, key, token, ticket } = await post<{ endpoint: string; key: string; token: string; ticket: string }>(
    '/api/resources/upload-token', { chapterId, kind, filename: file.name, bytes: file.size })
  const form = new FormData()
  form.append('key', key)
  form.append('token', token)
  form.append('file', file, 'object')
  const uploaded = await fetch(endpoint, { method: 'POST', signal, body: form })
  if (!uploaded.ok) throw Error('七牛未接受文件，请重试。')
  return post<{ resourceId: string; filename: string }>('/api/resources', { ticket })
}
