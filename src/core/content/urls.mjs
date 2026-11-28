export const manualUrl = (slug) => slug === 'modbus-rtu' ? '/protocols/modbus-rtu.html' : `/products/${slug}/index.html`
export const encodePathSegment = value => encodeURIComponent(value).replace(/[!'()*]/g, char => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)
export function assetUrl(slug, relativePath) {
  return `/attachments/${slug}/${relativePath.split('/').map(encodePathSegment).join('/')}`
}
