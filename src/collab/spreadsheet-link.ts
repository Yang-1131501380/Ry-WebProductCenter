// Browser and draft HTML use a same-origin preview for spreadsheet links.
export function spreadsheetLink(href: string, filename = '') {
  try {
    const url = new URL(href, 'https://collab.invalid')
    if (!/\.xlsx$/i.test(filename || decodeURIComponent(url.pathname))) return null
    if (!(href.startsWith('/') && !href.startsWith('//') || url.protocol === 'https:')) return null
    return `/api/spreadsheet-preview?source=${encodeURIComponent(href)}`
  } catch { return null }
}
