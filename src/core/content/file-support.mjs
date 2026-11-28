export const TEXT_LIMIT = 1024 * 1024
export const TEXT_LINE_LIMIT = 10000
export const DOCX_LIMIT = 20 * 1024 * 1024
export const XLSX_LIMIT = 20 * 1024 * 1024
const languages = {
  h: 'c', c: 'c', cpp: 'cpp', hpp: 'cpp', cc: 'cpp', cxx: 'cpp',
  py: 'python', sh: 'bash', bash: 'bash', xml: 'xml', json: 'json',
  txt: 'text', md: 'markdown', markdown: 'markdown'
}
export function previewFormat(filename) {
  const extension = filename.split('.').pop().toLowerCase()
  if (languages[extension]) return { kind: 'text', language: languages[extension] }
  if (extension === 'docx') return { kind: 'docx' }
  if (extension === 'xlsx') return { kind: 'xlsx' }
  if (['zip', '7z', 'rar', 'tar', 'gz', 'bz2', 'xz'].includes(extension)) return { kind: 'archive' }
  if (['step', 'stp', 'iges', 'igs', 'brep'].includes(extension)) return { kind: 'cad' }
  if (extension === 'pdf') return { kind: 'pdf' }
  if (isImageFile(filename)) return { kind: 'image' }
  if (isVideoFile(filename)) return { kind: 'video' }
  return { kind: 'binary' }
}
export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
export function isWebImageFile(filename) {
  return /\.(?:avif|gif|jpe?g|png|svg|webp|bmp|ico)$/i.test(filename)
}
export function isImageFile(filename) {
  return /\.(?:png|jpe?g|jfif|gif|webp|svg|bmp|avif|ico|tiff?|heic|heif|apng|psd|eps|ai|raw)$/i.test(filename)
}
export function isDownloadableFile(filename) {
  return !isImageFile(filename) && !isVideoFile(filename)
}
export function isVideoFile(filename) {
  return /\.(?:mp4|webm|mov|ogv|avi|mkv|m4v|mpeg|mpg|wmv|flv|3gp|ts)$/i.test(filename)
}
