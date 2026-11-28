export const resourceSource = source => source.replaceAll('\\', '/').replace(/^(?:\.\/)?(?:content\/)?/, 'content/')
export const resourceUnavailable = status => !!status && (status.delivery === 'pending' || ['missing', 'mismatch', 'pending'].includes(status.verification) || (status.delivery !== 'local' && !status.url))
export const resourceDownloadUrl = file => resourceUnavailable(file.resourceDelivery) ? '' : file.externalUrl || file.url

export const resourceDeliveryForPage = status => status

export function resourceStatusMessage(status, locale = 'zh-CN') {
  if (!status) return ''
  const english = locale === 'en'
  const messages = english ? {
    missing: 'The cloud object is confirmed missing. Download is disabled.',
    mismatch: 'The file does not match the registered version. Download is disabled.',
    pending: 'The original filename or delivery address needs confirmation. Download is disabled.'
  } : {
    missing: '已确认云端文件缺失，下载已停用。',
    mismatch: '文件内容与登记不符，下载已停用。',
    pending: '原文件名或交付地址待确认，下载已停用。'
  }
  const state = status.delivery === 'pending' ? 'pending' : status.verification === 'unverifiable' ? 'unverified' : status.verification
  // 内部核验原因仅供日志诊断，不向客户泄露错误码、路径或混入其他语言。
  return messages[state] ?? ''
}

export function resourcePlaceholder(status, locale = 'zh-CN') {
  const label = locale === 'en' ? 'Image unavailable' : '图片暂不可用'
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="120" viewBox="0 0 480 120"><rect width="480" height="120" fill="#f6f6f8" stroke="#c8c8d0" stroke-dasharray="8 6"/><text x="240" y="66" text-anchor="middle" fill="#555" font-size="18">${label}</text></svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

export function withResourceDelivery(file, status) {
  if (!status) return file
  return {
    ...file,
    originalName: status.originalName,
    filename: status.originalName ?? file.filename,
    resourceDelivery: status,
    downloadAvailable: !resourceUnavailable(status),
    ...(status.delivery !== 'local' ? { externalUrl: status.url ?? '' } : {})
  }
}
