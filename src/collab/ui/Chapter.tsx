import { createPortal } from 'react-dom'
import { FormatTools } from './FormatTools'
import { History } from './History'
import { editorExtensions } from '../editor-schema.ts'
import { ResourceTools } from './ResourceTools'
import { NodeSelection } from '@tiptap/pm/state'
import { inlineResourceName, resourceNodeName } from '../resources/model'
import { LinkTool } from './LinkTool'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import Collaboration from '@tiptap/extension-collaboration'
import { HocuspocusProvider } from '@hocuspocus/provider'
import * as Y from 'yjs'

import { Outline } from './Outline'
import { ActiveCell, TableControls, ImageControls } from './TableControls'
import { WorkbenchAnchors, titleHeading } from './sections'

import CollaborationCaret from '@tiptap/extension-collaboration-caret'
import { identity, Presence } from './Presence'
import { spreadsheetLink } from '../spreadsheet-link.ts'
import { attachmentPreviewUrl, isPreviewAttachmentSource } from '../resources/attachment-links.ts'
import { InlineVideoPreview, videoPreviewKey } from '../resources/video-preview.ts'
import type { CollabUser } from './useTree'

function Body({
  doc,
  provider,
  nickname,
  locked, toolSlot, contextSlot, outlineSlot, sectionSlot, resourcePanelSlot, manualId, manualChapterIds, showResources, resourceProvider, connected, language, avatar, title, openTarget, resolveTarget,
}: {
  toolSlot: HTMLDivElement | null
  outlineSlot: HTMLDivElement | null
  sectionSlot: HTMLUListElement | null
  contextSlot: HTMLDivElement | null
  resourcePanelSlot: HTMLDivElement | null
  manualId?: string
  manualChapterIds: string[]
  showResources: () => void
  language?: string
  avatar?: string
  locked: boolean
  doc: Y.Doc
  resourceProvider?: HocuspocusProvider
  connected: boolean
  provider?: HocuspocusProvider
  nickname: string
  title: string
  openTarget: (target: string) => void
  resolveTarget: (href: string) => string | null
}) {
  const [qiniuHost, setQiniuHost] = useState<string>()
  const sourceHost = useRef<string>(undefined)
  sourceHost.current = qiniuHost
  const links = useRef({ openTarget, resolveTarget })
  links.current = { openTarget, resolveTarget }
  const editor = useEditor(
    {
      editable: !locked,
      editorProps: {
        attributes: { spellcheck: 'false', autocorrect: 'off', 'data-gramm': 'false', 'data-gramm_editor': 'false', 'data-lt-active': 'false' },
        handleDOMEvents: { click: (_view, event) => {
          const view = _view
          const element = event.target as Element | null
          if (element?.closest?.('video, .attachment-video-strip')) return true
          const hit = element?.closest?.('figure[data-collab-resource], img[src^="/api/resources/"]')
          if (view.editable && hit && !event.altKey && !event.ctrlKey && !event.metaKey) {
            const pos = view.posAtDOM(hit, 0)
            const node = view.state.doc.nodeAt(pos)
            if (node && [resourceNodeName, inlineResourceName].includes(node.type.name)) {
              event.preventDefault()
              view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, pos)))
              return true
            }
          }
          const link = (event.target as Element | null)?.closest?.('a[href]')
          if (!link) return false
          const href = link.getAttribute('href') || ''
          if (event.altKey && view.editable) { event.preventDefault(); return false }
          if (_view.editable && link.closest('.tiptap') && !link.closest('[contenteditable="false"]') && link.firstChild) {
            const pos = _view.posAtDOM(link, 0)
            if (_view.state.doc.resolve(pos).nodeAfter?.marks.some(m=>m.type.name==='link')) {
              event.preventDefault(); _view.dom.dispatchEvent(new CustomEvent('edit-workbench-link', {detail:pos})); return true
            }
          }
          const target = link.getAttribute('data-chapter-target') || (href.startsWith('#') || href.includes('/docs/') ? links.current.resolveTarget(href) : null)
          if (target) {
            event.preventDefault(); links.current.openTarget(target); return true
          }
          const preview = isPreviewAttachmentSource(href, sourceHost.current)
            ? attachmentPreviewUrl(href, link.textContent?.trim())
            : spreadsheetLink(href, link.textContent?.trim()) ?? spreadsheetLink(href)
          if (preview) {
            event.preventDefault(); window.open(preview, '_blank', 'noopener,noreferrer'); return true
          }
          if (href && /^(?:https?:|mailto:|tel:|\/(?!\/))/i.test(href)) {
            event.preventDefault(); window.open(href, '_blank', 'noopener,noreferrer'); return true
          }
          return false
        } },
      },
      extensions: [
        ...editorExtensions(), WorkbenchAnchors, ActiveCell, InlineVideoPreview,
        Collaboration.configure({ document: doc, field: 'body' }),
        ...(provider
          ? [CollaborationCaret.configure({ provider, user: { ...identity(nickname), avatar } })]
          : []),
      ],
    },
    [doc, provider, nickname, avatar],
  )
  useLayoutEffect(() => {
    editor?.setEditable(!locked, false)
  }, [editor, locked])
  useEffect(()=>{if(!editor)return; const dom=editor.view.dom;const open=(e:Event)=>links.current.openTarget((e as CustomEvent<string>).detail);dom.addEventListener('open-workbench-target',open);return ()=>dom.removeEventListener('open-workbench-target',open)},[editor])
  useEffect(() => {
    if (!editor) return
    const controller = new AbortController()
    void fetch('/api/preview/sources', { signal: controller.signal }).then(async reply => {
      if (!reply.ok) return
      const sources: { qiniuHost?: string; publicOrigin?: string } = await reply.json()
      if (controller.signal.aborted || editor.isDestroyed) return
      setQiniuHost(sources.qiniuHost)
      if (sources.publicOrigin) editor.view.dispatch(editor.state.tr.setMeta(videoPreviewKey, sources.publicOrigin))
    }).catch(() => { /* Configured hosts become available when the workbench reconnects. */ })
    return () => controller.abort()
  }, [editor, connected])
  const hasOwnTitle = useEditorState({ editor, selector: ({ editor }) => {
    return editor ? Boolean(titleHeading(editor.state.doc, title)) : false
  } })
  const [resourceSlot, setResourceSlot] = useState<HTMLDivElement | null>(null)
  const blockedTableFormatting = (event: React.KeyboardEvent) => {
    if (!editor?.isActive('table') || event.nativeEvent.isComposing) return
    if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.key.toLowerCase() === 'h') {
      event.preventDefault()
      event.stopPropagation()
    }
  }
  return <>
    {!hasOwnTitle && <h1 className="chapter-title">{title}</h1>}
    <EditorContent editor={editor} className="chapter-prose" onKeyDownCapture={blockedTableFormatting} />
    <>{editor && outlineSlot && createPortal(<Outline locked={locked} editor={editor} title={title} sectionSlot={sectionSlot} />, outlineSlot)}</>
    {!locked && editor && <>
      {toolSlot && createPortal(<><FormatTools editor={editor} language={language} /><LinkTool editor={editor} resolveTarget={resolveTarget} chapterId={resourceProvider?.configuration.name.split(':')[0]} connected={connected} qiniuHost={qiniuHost} /><div className="tool-group" ref={setResourceSlot} /></>, toolSlot)}
      <ResourceTools editor={editor} provider={resourceProvider} connected={connected} toolbarSlot={resourceSlot} panelSlot={resourcePanelSlot} manualId={manualId} manualChapterIds={manualChapterIds} showPanel={showResources} />
      {contextSlot && createPortal(<><TableControls editor={editor} /><ImageControls editor={editor} /></>, contextSlot)}
    </>}
  </>
}

export type SyncStatus = 'Connecting' | 'Offline' | 'Syncing' | 'Saved' | 'SaveError'

export function Chapter(props: {
  id: string
  title: string
  language?: string
  currentGeneration: number
  mode: 'read' | 'edit'
  user: CollabUser | null
  onDeleted: (id: string) => void
  recheckAuth: () => void
  report: (status: SyncStatus) => void
  toolSlot: HTMLDivElement | null
  outlineSlot: HTMLDivElement | null
  sectionSlot: HTMLUListElement | null
  contextSlot: HTMLDivElement | null
  resourcePanelSlot: HTMLDivElement | null
  manualId?: string
  manualChapterIds: string[]
  showResources: () => void
  openTarget: (target: string) => void
  resolveTarget: (href: string) => string | null
  historyOpen: boolean
  closeHistory: () => void
  retrySlot: HTMLDivElement | null
  peerSlot: HTMLDivElement | null
}) {
  const [generation, setGeneration] = useState(props.currentGeneration)
  return (
    <ChapterRoom
      key={generation}
      {...props}
      generation={generation}
      openGeneration={setGeneration}
    />
  )
}

function ChapterRoom({
  id, title, language, generation, currentGeneration, user, onDeleted, mode,
  recheckAuth, report, openGeneration, toolSlot, contextSlot, outlineSlot, sectionSlot, retrySlot, historyOpen, closeHistory, resourcePanelSlot, manualId, manualChapterIds, showResources, peerSlot, openTarget, resolveTarget,
}: Parameters<typeof Chapter>[0] & {
  generation: number
  openGeneration: (generation: number) => void
}) {
  const [doc, setDoc] = useState<Y.Doc>()
  const [ready, setReady] = useState(false)
  const [provider, setProvider] = useState<HocuspocusProvider>()
  const [connected, setConnected] = useState(false)
  const [disconnected, setDisconnected] = useState(false)
  const [locked, setLocked] = useState(false)
  const [replacement, setReplacement] = useState(0)
  const [failure, setFailure] = useState('')
  const [saveError, setSaveError] = useState(false)
  const [attempt, retry] = useState(0)
  const room = `${id}:${generation}`
  const latestGeneration = Math.max(replacement, currentGeneration)
  const nextGeneration = latestGeneration > generation ? latestGeneration : 0
  const openId = user?.openId
  const name = user?.name
  const liveProvider = user && connected && navigator.onLine && !nextGeneration ? provider : undefined

  // Keep the open chapter in memory across disconnects. A generation switch drops it.
  useEffect(() => {
    const document = new Y.Doc()
    setDoc(document)
    return () => document.destroy()
  }, [])

  // Browser-online reconnects wait for useTree to reverify auth and refresh the directory.
  useEffect(() => {
    if (!doc) return
    if (!openId || nextGeneration || !navigator.onLine) {
      report('Offline')
      return
    }
    let active = true
    let synced = false
    const url = new URL('/sync', location.href)
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    setFailure('')
    setSaveError(false)
    report('Connecting')
    const markDisconnected = () => {
      setDisconnected(true)
      synced = false
      setConnected(false)
      setLocked(false)
      setSaveError(false)
      report('Offline')
    }
    const stop = () => {
      active = false
      connection.disconnect()
      markDisconnected()
    }
    const connection = new HocuspocusProvider({
      url: url.href,
      name: room,
      document: doc,
      onSynced: ({ state }) => {
        if (!active || !state || !navigator.onLine) return
        synced = true
        setConnected(true)
        setDisconnected(false)
        setReady(true)
        report('Syncing')
        connection.sendStateless('checkpoint')
      },
      onDisconnect: () => {
        if (active) markDisconnected()
      },
      onAuthenticationFailed: ({ reason }) => {
        if (!active) return
        stop()
        if (reason === 'chapter-deleted') return onDeleted(id)
        const stale = /^stale-generation:(\d+)$/.exec(reason)
        if (stale) setReplacement(Number(stale[1]))
        else {
          recheckAuth()
          setFailure('服务端未接受连接，请检查登录状态后重试。')
        }
      },
      onStateless: ({ payload }) => {
        if (!active || !navigator.onLine) return
        const receipt = JSON.parse(payload)
        if (receipt.type === 'chapter-deleted') {
          stop()
          return onDeleted(id)
        }
        if (receipt.type === 'rollback-lock') setLocked(true)
        if (receipt.type === 'rollback-unlock') setLocked(false)
        if (receipt.type === 'rollback-complete') {
          stop()
          setReplacement(receipt.generation)
          return
        }
        if (synced && receipt.type === 'save-error') {
          setSaveError(true)
          report('SaveError')
        }
        if (
          synced && receipt.type === 'committed' &&
          Y.equalSnapshots(
            Y.snapshot(doc),
            Y.decodeSnapshot(
              Uint8Array.from(atob(receipt.snapshot), (c) => c.charCodeAt(0)),
            ),
          )
        ) {
          setSaveError(false)
          report('Saved')
        }
      },
    })
    setProvider(connection)
    const dirty = () => report(synced ? 'Syncing' : 'Offline')
    doc.on('update', dirty)
    window.addEventListener('offline', stop)
    return () => {
      active = false
      window.removeEventListener('offline', stop)
      doc.off('update', dirty)
      connection.disconnect()
      connection.destroy()
      setConnected(false)
      setProvider(undefined)
      setLocked(false)
    }
  }, [doc, room, openId, nextGeneration, id, onDeleted, recheckAuth, report, attempt])

  return (
    <article className="chapter-sheet workbench-chapter">
      {!ready && <h1 className="chapter-title">{title}</h1>}
      {failure && <p role="alert">{failure}</p>}
      {nextGeneration > 0 ? (
        <section role="alert" className="chapter-notice">
          <p>章节已被还原，点击切换到最新版本</p>
          <button disabled={!user || !navigator.onLine} onClick={() => openGeneration(nextGeneration)}>切换到最新版本</button>
        </section>
      ) : !liveProvider && (disconnected || ready || !navigator.onLine || failure) ? (
        <p role="status" className="chapter-notice">连接已断开，重连后可继续编辑</p>
      ) : !ready && <p role="status">正在连接章节…</p>}
      {ready && doc && (
        <>
          {mode === 'edit' && liveProvider && peerSlot && createPortal(<Presence provider={liveProvider} avatar={user?.avatarUrl} />, peerSlot)}
          {locked && liveProvider && <p role="status">正在恢复完整章节正文，暂时禁止编辑…</p>}
          <Body contextSlot={contextSlot} outlineSlot={outlineSlot} sectionSlot={sectionSlot} resourcePanelSlot={resourcePanelSlot} manualId={manualId} manualChapterIds={manualChapterIds} showResources={showResources} resourceProvider={liveProvider} connected={Boolean(liveProvider)} title={title} openTarget={openTarget} resolveTarget={resolveTarget} toolSlot={toolSlot} language={language} avatar={user?.avatarUrl} doc={doc} provider={liveProvider} nickname={name || ''} locked={mode === 'read' || locked || !liveProvider} />
          {historyOpen && liveProvider && createPortal(<History provider={liveProvider} nickname={name || ''} title={title} onClose={closeHistory} />, document.body)}
        </>
      )}
      {!liveProvider && retrySlot && user && !nextGeneration && (disconnected || failure) && createPortal(<button onClick={() => { recheckAuth(); retry(n => n + 1) }}>重试连接</button>, retrySlot)}
      {liveProvider && saveError && retrySlot && createPortal(<button disabled={locked} onClick={() => liveProvider.sendStateless('checkpoint')}>重试保存</button>, retrySlot)}
    </article>
  )
}
