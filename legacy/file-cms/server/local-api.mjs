import { isProductResource } from '../../shared/content/layout.mjs'
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { safePath } from '../../shared/filesystem/resource-files.mjs'
import { linkAddressError } from '../../shared/content/manual-links.mjs'
import { writeChanged } from '../../shared/filesystem/generation-cache.mjs'
import { replaceMarkdownImageSources, replaceMarkdownLinkSources, splitFrontmatter, toEditorDocument } from '../editor/markdown.mjs'

export class EditorError extends Error {
  constructor(message, status = 400) { super(message); this.status = status }
}

const imagePattern = /\.(?:png|jpe?g|gif|webp|avif)$/i
const pendingSourcePattern = /^__pending__\/[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)?$/
const versionOf = bytes => createHash('sha256').update(bytes).digest('hex')
const hashKey = bytes => versionOf(bytes)
const encodeImageName = (name, manual) => manual?.images?.includes('/assets/images') ? `../assets/images/${encodeURIComponent(name)}` : `Assets/Picture/${encodeURIComponent(name)}`

export function readManual(manual, root) {
  const bytes = readFileSync(safePath(root, manual.source))
  return { slug: manual.slug, title: manual.title, source: manual.source, body: splitFrontmatter(bytes.toString('utf8')).body, version: versionOf(bytes) }
}

function validateImageUpload(image) {
  if (!image || typeof image.name !== 'string' || !image.name || /[\\/\u0000-\u001f:]/.test(image.name) || !imagePattern.test(image.name) || !Buffer.isBuffer(image.bytes) || !image.bytes.length) {
    throw new EditorError('图片文件名、类型或内容不正确。')
  }
}

function imageSources(document, includeLinks = false) {
  const result = []
  function visit(node) {
    if (!node || typeof node !== 'object') return
    if (node.type === 'image' && typeof node.attrs?.src === 'string') result.push(node.attrs.src)
    for (const mark of includeLinks ? node.marks ?? [] : []) if (mark.type === 'link' && typeof mark.attrs?.href === 'string') result.push(mark.attrs.href)
    if (node.type === 'rawHtml' && typeof node.attrs?.html === 'string') {
      const pattern = /\b(?:src|href|poster)\s*=\s*(?:"([^"<>]*)"|'([^'<>]*)'|([^\s>]+))/gi
      for (const match of node.attrs.html.matchAll(pattern)) {
        result.push((match[1] ?? match[2] ?? match[3]).replace(/&(?:amp|quot|apos|lt|gt|#(\d+)|#x([0-9a-f]+));/gi, (entity, decimal, hex) => {
          if (decimal || hex) {
            const point = parseInt(decimal ?? hex, decimal ? 10 : 16)
            return point <= 0x10ffff ? String.fromCodePoint(point) : entity
          }
          return { '&amp;': '&', '&quot;': '"', '&apos;': "'", '&lt;': '<', '&gt;': '>' }[entity.toLowerCase()] ?? entity
        }))
      }
    }
    for (const child of node.content ?? []) visit(child)
  }
  visit(document)
  return result
}

function ownImageName(manual, source) {
  if (typeof source !== 'string' || !source || /^[a-z]+:/i.test(source) || source.startsWith('/')) return null
  let decoded
  try { decoded = decodeURIComponent(source.split(/[?#]/, 1)[0]) } catch { return null }
  const relative = path.posix.normalize(`${path.posix.dirname(manual.source)}/${decoded}`)
  const prefix = `${manual.images}/`
  if (!relative.startsWith(prefix)) return null
  const name = relative.slice(prefix.length)
  if (!name || name.includes('/') || !imagePattern.test(name)) return null
  return name
}

function ownImageFiles(manual, root) {
  const directory = safePath(root, manual.images, { optional: true })
  if (!existsSync(directory)) return []
  return readdirSync(directory, { withFileTypes: true })
    .filter(entry => entry.isFile() && imagePattern.test(entry.name))
    .map(entry => ({ name: entry.name, filename: safePath(root, `${manual.images}/${entry.name}`), bytes: readFileSync(safePath(root, `${manual.images}/${entry.name}`)) }))
}

function uploadEntries(images, imageRefs) {
  if (!Array.isArray(images)) throw new EditorError('保存请求格式不正确。')
  if (imageRefs === undefined || imageRefs === null) {
    return images.map(image => ({ image, source: typeof image?.name === 'string' ? encodeImageName(image.name) : '' }))
  }
  if (!Array.isArray(imageRefs) || imageRefs.length !== images.length) throw new EditorError('图片引用与上传文件不匹配。')
  const sources = new Set()
  return images.map((image, index) => {
    const ref = imageRefs[index]
    if (!ref || typeof ref.source !== 'string' || !pendingSourcePattern.test(ref.source) || sources.has(ref.source) || (ref.name !== undefined && ref.name !== image?.name)) throw new EditorError('图片临时引用不正确。')
    sources.add(ref.source)
    return { image, source: ref.source }
  })
}

function chooseImageName(name, reserved) {
  if (!reserved.has(name.toLowerCase())) return name
  const parsed = path.parse(name)
  for (let suffix = 1; suffix < 100000; suffix++) {
    const candidate = `${parsed.name}-${suffix}${parsed.ext}`
    if (!reserved.has(candidate.toLowerCase())) return candidate
  }
  throw new EditorError(`无法为图片生成可用文件名：${name}`, 409)
}


const pendingAttachmentPattern = /^__attachment__\/[A-Za-z0-9_-]+$/
function attachmentLinks(document) {
  const links = []
  const visit = node => {
    for (const mark of node.marks ?? []) if (mark.type === 'link') links.push(mark.attrs.href)
    for (const child of node.content ?? []) visit(child)
  }
  visit(document)
  return links
}

function validateNewAttachmentLinks(manual, root, document, previous, planned) {
  const oldLinks = new Set(attachmentLinks(previous))
  const newFiles = new Set(planned.map(file => file.filename))
  const privateAssets = `${path.posix.dirname(manual.images)}/`
  for (const href of new Set(attachmentLinks(document))) {
    // Preserve unchanged legacy links when editing unrelated parts of a manual.
    if (oldLinks.has(href)) continue
    const problem = linkAddressError(href)
    if (problem) throw new EditorError(problem)
    if (!/^(?:\.\/)?(?:Assets[\\/]|\.\.\/)/i.test(href)) continue
    let decoded
    try { decoded = decodeURIComponent(href.split(/[?#]/, 1)[0]) } catch { throw new EditorError(`链接地址编码不正确：${href}`) }
    if (/[\\\u0000-\u001f]/.test(decoded)) throw new EditorError(`链接文件路径不正确：${href}`)
    const relative = path.posix.normalize(`${path.posix.dirname(manual.source)}/${decoded}`)
    if (!(relative.startsWith(privateAssets) || relative.startsWith('content/Resources/') || relative.startsWith('content/shared/') || (isProductResource(relative) && relative.split('/')[1] === manual.source.split('/')[1])) || relative.split('/').includes('.originals')) throw new EditorError(`链接文件必须位于当前产品 assets 或同语言产品资料目录：${href}`)
    const filename = safePath(root, relative, { optional: true })
    if (newFiles.has(filename)) continue
    if (!existsSync(filename)) throw new EditorError(`链接找不到本地附件：${href}。请核对文件名、空格和路径；链接地址不需要外围括号。`)
    if (!statSync(filename).isFile()) throw new EditorError(`链接必须指向具体文件，不能指向目录：${href}`)
  }
}

function planAttachments(manual, root, document, attachments, refs) {
  if (!Array.isArray(attachments) || !Array.isArray(refs) || attachments.length !== refs.length) throw new EditorError('附件引用与上传文件不匹配。')
  const links = attachmentLinks(document)
  const directory = `${path.posix.dirname(manual.images)}/${manual.images.includes('/assets/') ? 'attachments' : 'Attachments'}`
  const absolute = safePath(root, directory, { optional: true })
  const files = existsSync(absolute) ? readdirSync(absolute, { withFileTypes: true }).filter(entry => entry.isFile()).map(entry => ({ name: entry.name, bytes: readFileSync(safePath(root, `${directory}/${entry.name}`)) })) : []
  const names = new Set(files.map(file => file.name.toLowerCase()))
  const hashes = new Map(files.map(file => [hashKey(file.bytes), file.name]))
  const replacements = new Map(), planned = [], sources = new Set()
  attachments.forEach((file, index) => {
    const ref = refs[index]
    if (!file || typeof file.name !== 'string' || !file.name || /[\\/:\u0000-\u001f<>"|?*]/.test(file.name) || /[. ]$/.test(file.name) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(file.name) || !Buffer.isBuffer(file.bytes) || !file.bytes.length) throw new EditorError('附件文件名或内容不正确。')
    if (!ref || typeof ref.source !== 'string' || !pendingAttachmentPattern.test(ref.source) || sources.has(ref.source) || (ref.name !== undefined && ref.name !== file.name)) throw new EditorError('附件临时引用不正确。')
    sources.add(ref.source)
    if (!links.includes(ref.source)) return
    const hash = hashKey(file.bytes)
    let name = hashes.get(hash)
    if (!name) {
      name = chooseImageName(file.name, names)
      names.add(name.toLowerCase()); hashes.set(hash, name)
      planned.push({ name, bytes: file.bytes, filename: safePath(root, `${directory}/${name}`, { optional: true }) })
    }
    replacements.set(ref.source, `${manual.images.includes('/assets/') ? '../assets/attachments' : 'Assets/Attachments'}/${encodeURIComponent(name)}`)
  })
  if (links.some(source => pendingAttachmentPattern.test(source) && !replacements.has(source))) throw new EditorError('正文中有未处理的临时附件，请重新选择后保存。')
  return { replacements, planned }
}

export function saveManual(manual, root, { body, version, images = [], imageRefs, cropRefs = [], attachments = [], attachmentRefs = [] } = {}) {
  if (typeof body !== 'string' || typeof version !== 'string' || !Array.isArray(images)) throw new EditorError('保存请求格式不正确。')
  body = body.replace(/\r\n?/g, '\n')
  const filename = safePath(root, manual.source)
  const original = readFileSync(filename)
  if (versionOf(original) !== version) throw new EditorError('源文件已在其他地方修改。请复制未保存的内容，再重新载入手册。', 409)

  const previousDocument = toEditorDocument(splitFrontmatter(original.toString('utf8')).body)
  const document = toEditorDocument(body)
  const attachmentPlan = planAttachments(manual, root, document, attachments, attachmentRefs)
  const sources = imageSources(document)
  const entries = uploadEntries(images, imageRefs)
  const entryBySource = new Map()
  for (const entry of entries) {
    validateImageUpload(entry.image)
    if (entryBySource.has(entry.source)) throw new EditorError('图片临时引用重复。')
    entryBySource.set(entry.source, entry)
  }
  for (const source of sources) {
    if (pendingSourcePattern.test(source) && !entryBySource.has(source)) throw new EditorError('正文中有未处理的临时图片，请重新粘贴后保存。')
  }

  const existing = ownImageFiles(manual, root)
  // Only an uploaded replacement still present in the body can retain a crop source.
  if (!Array.isArray(cropRefs)) throw new EditorError('裁剪来源格式不正确。')
  const initialSources = new Set(imageSources(previousDocument, true).map(source => ownImageName(manual, source)?.toLowerCase()).filter(Boolean))
  const cropNames = new Set()
  const pendingOriginals = new Set()
  for (const ref of cropRefs) {
    if (!ref || typeof ref.source !== 'string' || typeof ref.replacement !== 'string' || ref.source === ref.replacement || !sources.includes(ref.replacement) || !entryBySource.has(ref.replacement)) throw new EditorError('裁剪来源必须对应正文中的新图片。')
    if (pendingSourcePattern.test(ref.source)) {
      if (!entryBySource.has(ref.source)) throw new EditorError('缺少裁剪原图文件。')
      pendingOriginals.add(ref.source)
    } else {
      const name = ownImageName(manual, ref.source)?.toLowerCase()
      if (!name || !initialSources.has(name) || !existing.some(image => image.name.toLowerCase() === name)) throw new EditorError('裁剪原图不属于当前文档。')
      cropNames.add(name)
    }
  }
  const existingByHash = new Map()
  const reservedNames = new Set()
  for (const image of existing) {
    reservedNames.add(image.name.toLowerCase())
    const hash = hashKey(image.bytes)
    if (!existingByHash.has(hash)) existingByHash.set(hash, image.name)
  }

  const activeEntries = entries.filter(entry => sources.some(source => {
    if (imageRefs !== undefined && imageRefs !== null) return source === entry.source
    try { return decodeURIComponent(source) === decodeURIComponent(entry.source) } catch { return source === entry.source }
  }))
  const plannedByHash = new Map()
  const planned = []
  const replacements = new Map()
  for (const entry of activeEntries) {
    const hash = hashKey(entry.image.bytes)
    let targetName = existingByHash.get(hash) ?? plannedByHash.get(hash)
    if (!targetName) {
      targetName = chooseImageName(entry.image.name, reservedNames)
      reservedNames.add(targetName.toLowerCase())
      plannedByHash.set(hash, targetName)
      planned.push({ name: targetName, filename: safePath(root, `${manual.images}/${targetName}`, { optional: true }), bytes: entry.image.bytes })
    }
    replacements.set(entry.source, encodeImageName(targetName, manual))
  }

  const finalBody = replaceMarkdownLinkSources(replaceMarkdownImageSources(body, replacements), attachmentPlan.replacements)
  const finalDocument = toEditorDocument(finalBody)
  validateNewAttachmentLinks(manual, root, finalDocument, previousDocument, [...planned, ...attachmentPlan.planned])
  if (imageSources(finalDocument).some(source => pendingSourcePattern.test(source))) throw new EditorError('正文中有未处理的临时图片，请重新粘贴后保存。')
  const referenced = new Set(imageSources(finalDocument, true).map(source => ownImageName(manual, source)?.toLowerCase()).filter(Boolean))
  const backupImages = [...existing.filter(image => cropNames.has(image.name.toLowerCase()) && !referenced.has(image.name.toLowerCase())), ...entries.filter(entry => pendingOriginals.has(entry.source) && !sources.includes(entry.source)).map(entry => entry.image)]
  const backupDirectory = `${manual.images}/.originals`
  const backupPath = backupImages.length ? safePath(root, backupDirectory, { optional: true }) : null
  const backups = backupPath && existsSync(backupPath) ? readdirSync(backupPath, { withFileTypes: true }).filter(entry => entry.isFile()).map(entry => ({ name: entry.name, bytes: readFileSync(safePath(root, `${backupDirectory}/${entry.name}`)) })) : []
  const backupHashes = new Set(backups.map(image => hashKey(image.bytes)))
  const backupNames = new Set(backups.map(image => image.name.toLowerCase()))
  const plannedBackups = []
  for (const image of backupImages) {
    const hash = hashKey(image.bytes)
    if (backupHashes.has(hash)) continue
    const name = chooseImageName(image.name, backupNames)
    backupHashes.add(hash); backupNames.add(name.toLowerCase())
    plannedBackups.push({ name, bytes: image.bytes, filename: safePath(root, `${backupDirectory}/${name}`, { optional: true }) })
  }
  const created = []
  const removed = []
  let bodyWritten = false
  const originalText = original.toString('utf8')
  try {
    for (const image of [...planned, ...plannedBackups, ...attachmentPlan.planned]) {
      mkdirSync(path.dirname(image.filename), { recursive: true })
      let descriptor
      try { descriptor = openSync(image.filename, 'wx') } catch (error) {
        if (error.code === 'EEXIST') throw new EditorError(`图片保存时发现同名文件，请重试：${image.name}`, 409)
        throw error
      }
      created.push(image.filename)
      try { writeFileSync(descriptor, image.bytes) } finally { closeSync(descriptor) }
    }
    bodyWritten = writeChanged(filename, splitFrontmatter(originalText).prefix + finalBody)
    for (const image of existing) {
      if (referenced.has(image.name.toLowerCase())) continue
      // Recheck the exact product path immediately before deleting a single file.
      const target = safePath(root, `${manual.images}/${image.name}`)
      rmSync(target)
      removed.push(image)
    }
    return { ...readManual(manual, root), imageMap: Object.fromEntries(replacements), attachmentMap: Object.fromEntries(attachmentPlan.replacements) }
  } catch (failure) {
    const recoveryErrors = []
    for (const image of removed) {
      try { writeFileSync(image.filename, image.bytes, { flag: 'wx' }) } catch (error) { recoveryErrors.push(error) }
    }
    let restoredBody = !bodyWritten
    if (bodyWritten) {
      try { writeChanged(filename, originalText); restoredBody = true } catch (error) { recoveryErrors.push(error) }
    }
    if (restoredBody) for (const image of created) {
      try { rmSync(image, { force: true }) } catch (error) { recoveryErrors.push(error) }
    }
    if (recoveryErrors.length) throw new EditorError(`保存失败，部分文件无法恢复，请检查手册目录：${failure.message}`, 500)
    throw failure
  }
}

export function resolveImage(manual, root, reference) {
  if (typeof reference !== 'string' || !reference || /[\\\u0000-\u001f]/.test(reference) || /^[a-z]+:/i.test(reference) || reference.startsWith('/')) throw new EditorError('图片路径不正确。')
  const relative = path.posix.normalize(`${path.posix.dirname(manual.source)}/${decodeURIComponent(reference)}`)
  if (!(relative.startsWith(manual.images + '/') || relative.startsWith('content/Resources/Picture/')) || !imagePattern.test(relative)) throw new EditorError('图片不在当前产品或公共图片目录内。')
  return safePath(root, relative)
}
