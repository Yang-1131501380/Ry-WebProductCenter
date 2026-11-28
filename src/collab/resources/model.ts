export const inlineResourceName = 'inlineResource'
export const resourceNodeName = 'resourceBlock'
export type Ref = {
  blockId: string
  resourceId: string
  filename: string
  kind: 'media' | 'attachment'
}
export type Command = {
  requestId: string
  resourceId: string
  kind: Ref['kind']
  target: Ref | null
  action: 'replace' | 'insert'
  expected?: Ref | null
}
export const sameRef = (a: Ref | null, b: Ref | null) =>
  !a || !b
    ? a === b
    : a.blockId === b.blockId &&
      a.resourceId === b.resourceId &&
      a.filename === b.filename &&
      a.kind === b.kind
export type BatchChapter = {
  room: string
  chapterId: string
  language: string
  manual: string
  title: string
  refs: Ref[]
}
export type BatchResult = { chapterId: string; done: boolean; reason?: string }
