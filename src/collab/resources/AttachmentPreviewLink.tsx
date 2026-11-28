import type { Ref } from './model'

export function AttachmentPreviewLink({ attachment }: { attachment: Ref }) {
  if (attachment.kind !== 'attachment' || !/^[0-9a-f-]{36}$/.test(attachment.resourceId)) return null
  return <a className="replace-context" href={`/api/resources/${attachment.resourceId}/preview`} target="_blank"
    rel="noopener noreferrer" onMouseDown={event => event.preventDefault()}>预览附件</a>
}
