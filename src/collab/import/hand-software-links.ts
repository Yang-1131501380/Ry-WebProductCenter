import * as Y from 'yjs'

export const softwareTargets = [
  ['ry-h2', '睿研RY-H2灵巧手上位机使用说明书'],
  ['ry-h1-16', '睿研RY-H1(16)灵巧手上位机使用说明书'],
  ['ry-h6', '睿研RY-H6灵巧手上位机使用说明书'],
  ['ry-h2-a1', '睿研RY-H2-A1灵巧手上位机使用说明书'],
  ['ry-h5', '睿研RY-H5灵巧手上位机使用说明书'],
  ['ry-h1-16-a2', '睿研RY-H1(16)-A2灵巧手上位机使用说明书'],
] as const

type Destination = { id: string; route: string }
const marker = '（尚未迁移）'

/** Update the original Yjs text in place so linked content retains its history. */
export function repairSoftwareLinks(doc: Y.Doc, targets: Map<string, Destination>, apply: boolean) {
  const texts = [...doc.getXmlFragment('body').createTreeWalker(node => node instanceof Y.XmlText)] as Y.XmlText[]
  return doc.transact(() => softwareTargets.map(([manual, label]) => {
    const target = targets.get(manual)
    if (!target) return { manual, status: 'missing-target' }
    const edits: { node: Y.XmlText; offset: number }[] = []
    let linked = false
    for (const node of texts) {
      let offset = 0
      let plain = '', plainStart = 0
      const collect = () => {
        if (plain !== label + marker) return
        edits.push({ node, offset: plainStart })
      }
      for (const { insert, attributes } of node.toDelta()) {
        if (typeof insert !== 'string') { collect(); plain = ''; offset++; continue }
        if (attributes?.link) {
          collect(); plain = ''
          if (insert === label && attributes.link.chapterTarget === target.id) linked = true
        } else {
          if (!plain) plainStart = offset
          plain += insert
        }
        offset += insert.length
      }
      collect()
    }
    if (edits.length !== 1 || linked) return { manual, route: target.route, status: linked && !edits.length ? 'already-linked' : edits.length ? 'ambiguous' : 'not-matched' }
    if (apply) {
      const [{ node, offset }] = edits
      node.delete(offset + label.length, marker.length)
      node.format(offset, label.length, { link: { href: target.route, chapterTarget: target.id, target: '_blank', rel: 'noopener noreferrer' } })
    }
    return { manual, route: target.route, status: apply ? 'linked' : 'ready' }
  }))
}
