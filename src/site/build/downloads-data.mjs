import { products } from '../../../content/site-definitions/products.mjs'
import { isDownloadableFile } from '../../core/content/file-support.mjs'
import { classifyFile, groupDownloads, isCAD } from '../../core/filesystem/resource-files.mjs'
import { resourceRelative } from '../../core/content/layout.mjs'

// TwinCAT projects and the RealMan demo tested on Windows.
const windowsExamples = /^(?:SmartHand\.(?:zip|7z)|rh6_rm\.zip|RyClaw[- ]110\.rar|ecat2xx\.rar|ryhand15\.rar)$/i

export function downloadModules(file) {
  const relative = resourceRelative(file).toLowerCase()
  const name = file.filename
  const inferred = classifyFile(name)
  if (!isDownloadableFile(name) || ['image', 'video'].includes(file.kind) || inferred === 'Document' ||
      /\.(?:md|markdown)$/i.test(name) || /^(?:videos?|images|picture|documents?|attachments|附件)\//.test(relative)) return []

  if (relative.startsWith('software/repair/') || /^DirectXRepair/i.test(name)) return ['repair']
  if (/^(?:software|drivers?)\//.test(relative) || /^(?:Rui_Hand_setup|rui-hand_|Upgrade-tools\.|JCurve|PCAN|USB[-_]?CAN|npcap)/i.test(name) || inferred === 'Driver') return ['software']
  if (/^(?:mechanical|models?)\//.test(relative) || inferred.startsWith('Model/') || /(?:urdf|mujoco).*\.(?:zip|7z|rar)$/i.test(name)) return ['mechanical']
  if (/^actions?\//.test(relative)) return ['actions']
  if (relative.startsWith('config/')) return ['config']
  if (/^ryhandlib\.h$/i.test(name)) return ['sdk-windows', 'sdk-linux']
  if (relative.startsWith('sdk/arm/') || /(?:^|[-_])arm(?:64|v[78])?(?=[-_.])|^libryhandarm.*\.so$|^ryhandlib[-_]m\w+\.lib$/i.test(name)) return ['sdk-arm']
  if (relative.startsWith('sdk/windows/') || /windows|\.(?:dll|lib)$/i.test(name) || windowsExamples.test(name)) return ['sdk-windows']
  if (relative.startsWith('sdk/linux/') || /linux|socketcan|\.(?:so|sh|bash)$/i.test(name)) return ['sdk-linux']
  // Linux IgH and portable C/Python reference examples.
  if (relative.startsWith('sdk/examples/') || inferred === 'SDK/Examples') return ['sdk-linux']
  if (inferred === 'Config') return ['config']
  if (inferred === 'Action') return ['actions']
  throw new Error(`请登记下载模块：${file.source}`)
}

// Multi-manual products (for example, EtherCAT single/dual-channel) share one
// download page; map each manual's resource owner to its catalog product.
export function manualProductAliasesFrom(model) {
  return Object.fromEntries(Object.values(model?.manuals ?? {}).flatMap(manual => {
    const owner = manual.productId ?? (manual.kind === 'software' ? manual.translationOf : undefined)
    return owner && owner !== manual.id ? [[manual.id, owner]] : []
  }))
}

const sourceBelongsToProduct = (source, product, aliases) => {
  const owner = aliases[source] ?? source
  return owner === product.slug || product.software?.includes(owner)
}

// Keep the registered owning manual even when it is not a legacy catalog record.
export function productDownloadFiles({ sharedFiles = [], filesByProduct = {}, modelOnlyFiles = [] } = {}, manualProductAliases = {}) {
  const files = new Map()
  for (const file of [...sharedFiles, ...Object.values(filesByProduct).flat(), ...modelOnlyFiles]) {
    const key = `${file.product}\0${file.source}`
    if (!files.has(key)) files.set(key, file)
  }
  const belongsToCatalog = file => products.some(product => sourceBelongsToProduct(file.product, product, manualProductAliases))
  const assigned = new Set([...files.values()].filter(belongsToCatalog).map(file => file.source))
  const filesByModule = new Map()
  for (const file of files.values()) {
    if (file.product === 'shared' ? isCAD(file.filename) || !assigned.has(file.source) : !belongsToCatalog(file)) continue
    for (const module of downloadModules(file)) {
      const entries = filesByModule.get(module) ?? []
      entries.push(file)
      filesByModule.set(module, entries)
    }
  }
  return [...filesByModule].flatMap(([category, entries]) => groupDownloads(entries).map(file => ({
    ...file, category,
    shared: file.shared || file.sources.some(source => (manualProductAliases[source] ?? source) === 'hand-software'),
    applicableProducts: products.filter(product => file.sources.some(source => sourceBelongsToProduct(source, product, manualProductAliases))).map(product => product.slug)
  })).filter(file => file.applicableProducts.length))
}
