<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { DOCX_LIMIT, TEXT_LIMIT, TEXT_LINE_LIMIT, formatBytes } from '../../core/content/file-support.mjs'
import { decodeText, readLimited, renderWord, previewMessage } from './preview-utils'
import FileTypeIcon from './FileTypeIcon.vue'
import { PREVIEW_DATA_LIMIT, validatePreviewData } from '../../core/content/file-preview-data.mjs'
import { resourceUnavailable, resourceStatusMessage } from '../../core/content/resource-state.mjs'
const ArchivePreview = defineAsyncComponent(() => import('./ArchivePreview.vue'))
const ExcelPreview = defineAsyncComponent(() => import('./ExcelPreview.vue'))

type PreviewFile = {
  id: string; filename: string; path: string; url: string; product: string; productTitle: string
  externalUrl?: string; resourceDelivery?: { delivery: 'local' | 'qiniu' | 'pending'; verification: 'verified' | 'missing' | 'mismatch' | 'unverified' | 'unverifiable' | 'pending' | 'directory'; directoryStatus?: string; memberStatus?: string; contentStatus?: string; reason?: string }
  size: number; kind: 'text' | 'docx' | 'xlsx' | 'archive' | 'cad' | 'pdf' | 'binary'; archiveIndex?: string; previewData?: string; sha256?: string; language?: string; locale?: string; preview?: string; returnPath: string
}
type CodeToken = { text: string; light?: string; dark?: string; fontStyle?: number }
const props = defineProps<{ file: PreviewFile }>()
const file = computed(() => props.file)
const english = computed(() => file.value.locale === 'en')
const cloudPreview = computed(() => file.value.resourceDelivery?.delivery === 'qiniu' && ['text', 'docx', 'xlsx', 'archive', 'pdf'].includes(file.value.kind))
const metadataOnly = computed(() => !cloudPreview.value && ((file.value.resourceDelivery && file.value.resourceDelivery.delivery !== 'local') || !!file.value.externalUrl || /^https?:\/\//i.test(file.value.url)))
// 跨域链接的 download 属性不会强制保存，七牛下载参数让原件以附件响应。
const downloadUrl = computed(() => {
  if (file.value.resourceDelivery?.delivery !== 'qiniu') return file.value.url
  const url = new URL(file.value.url)
  url.searchParams.set('attname', file.value.filename)
  return url.href
})
const downloadLabel = computed(() => (english.value ? 'Download' : '下载'))
const unavailable = computed(() => resourceUnavailable(file.value.resourceDelivery) || !file.value.url)
const deliveryMessage = computed(() => resourceStatusMessage(file.value.resourceDelivery, file.value.locale))
const fileType = computed(() => file.value.filename.split('.').pop()?.toUpperCase() || (english.value ? 'File' : '文件'))
const error = ref('')
const notice = ref('')
const busy = ref(false)
const encoding = ref('auto')
const actualEncoding = ref('')
const retry = ref(0)
const text = ref('')
const lines = shallowRef<CodeToken[][]>([])
const wordDocument = ref('')
const wordPageWidth = ref(848)
const wordZoom = ref('fit')
const previewElement = ref<HTMLElement>()
const viewportWidth = ref(960)
const wordScale = computed(() => wordZoom.value === 'fit' ? Math.min(1, Math.max(1, viewportWidth.value - 20) / wordPageWidth.value) : Number(wordZoom.value))
const wordSrcdoc = computed(() => wordDocument.value.replace('--word-scale:1;', `--word-scale:${wordScale.value};`))
const copyStatus = ref('')
let resizeObserver: ResizeObserver | undefined
let generation = 0
let controller: AbortController | undefined
let cancelHighlight: (() => void) | undefined
let stopWatching: (() => void) | undefined
let fetchTimer: ReturnType<typeof setTimeout> | undefined
let wordTimer: ReturnType<typeof setTimeout> | undefined

function exitPreview() {
  // Same-tab previews return to the exact page/hash (and its restored scroll position).
  // Chrome counts the initial about:blank in history.length, but it is not a
  // documentation page to return to. Navigation API entries exclude it.
  const canGoBack = (window as Window & { navigation?: { canGoBack: boolean } }).navigation?.canGoBack ?? (window.history.length > 1)
  if (canGoBack) { window.history.back(); return }
  // A preview opened in a new tab has no in-tab history: close only that preview.
  window.close()
  const fallback = file.value.returnPath
  setTimeout(() => { window.location.assign(fallback) }, 100)
}

function cancelPending() {
  controller?.abort()
  controller = undefined
  if (fetchTimer) clearTimeout(fetchTimer)
  if (wordTimer) clearTimeout(wordTimer)
  cancelHighlight?.()
  cancelHighlight = undefined
}

function highlight(code: string, language: string) {
  return new Promise<CodeToken[][]>((resolve, reject) => {
    const worker = new Worker(new URL('./highlight.worker.ts', import.meta.url), { type: 'module' })
    const finish = () => {
      clearTimeout(timer)
      worker.terminate()
      cancelHighlight = undefined
    }
    const timer = setTimeout(() => { finish(); reject(new Error('代码高亮超时，已显示纯文本；仍可复制和下载。')) }, 10000)
    cancelHighlight = () => { finish(); reject(new DOMException('预览已取消', 'AbortError')) }
    worker.onmessage = (event) => {
      finish()
      if (event.data.error) reject(new Error(event.data.error))
      else resolve(event.data.lines)
    }
    worker.onerror = (event) => {
      event.preventDefault()
      finish()
      reject(new Error('代码高亮不可用，已显示纯文本；仍可复制和下载。'))
    }
    worker.postMessage({ code, language })
  })
}

async function load() {
  cancelPending()
  const run = ++generation
  const item = file.value
  error.value = ''; notice.value = ''; copyStatus.value = ''; actualEncoding.value = ''
  text.value = ''; lines.value = []; wordDocument.value = ''; busy.value = false
  if (!item) { error.value = '缺少文件信息，请刷新使用手册后重试。'; return }
  if (metadataOnly.value || unavailable.value || ['xlsx', 'archive', 'cad', 'pdf', 'binary'].includes(item.kind)) return
  busy.value = true
  try {
    const limit = item.kind === 'docx' ? DOCX_LIMIT : TEXT_LIMIT
    if (item.size > limit) throw new Error(`文件大小 ${formatBytes(item.size)} 超过 ${formatBytes(limit)} 预览上限，请下载原文件。`)
    const abort = new AbortController()
    controller = abort
    const readTimer = setTimeout(() => abort.abort(), 20000)
    fetchTimer = readTimer
    let bytes: Uint8Array
    try {
      if (item.kind === 'text' && item.previewData) {
        const prepared = await readLimited(item.previewData, PREVIEW_DATA_LIMIT, abort.signal)
        const data = validatePreviewData(JSON.parse(new TextDecoder().decode(prepared)), { kind: 'text', sha256: item.sha256 })
        if (data.error) throw new Error(data.error)
        bytes = Uint8Array.from(atob(data.bytes), char => char.charCodeAt(0))
      } else bytes = await readLimited(item.url, limit, abort.signal)
    } finally { clearTimeout(readTimer) }
    if (run !== generation) return
    if (item.kind === 'text') {
      const decoded = decodeText(bytes, encoding.value)
      const plainLines = decoded.text.split(/\r\n|\r|\n/)
      if (plainLines.length > TEXT_LINE_LIMIT) throw new Error(`文件超过 ${TEXT_LINE_LIMIT} 行，已停止预览，请下载原文件。`)
      text.value = decoded.text
      actualEncoding.value = decoded.encoding.toUpperCase()
      lines.value = plainLines.map((line) => [{ text: line }])
      try {
        const colored = await highlight(decoded.text, item.language ?? 'text')
        if (run === generation) lines.value = colored
      } catch (reason) {
        if (run === generation) notice.value = reason instanceof Error ? reason.message : '已切换为纯文本显示。'
      }
    } else if (item.kind === 'docx') {
      let renderTimer: ReturnType<typeof setTimeout> | undefined
      const document = await Promise.race([
        renderWord(bytes),
        new Promise<never>((_, reject) => { renderTimer = setTimeout(() => reject(new Error('Word 预览耗时过长，请下载原文件查看。')), 30000); wordTimer = renderTimer })
      ]).finally(() => clearTimeout(renderTimer))
      if (run === generation) { wordDocument.value = document.html; wordPageWidth.value = document.pageWidth }
    }
  } catch (reason) {
    if (run !== generation) return
    error.value = reason instanceof DOMException && reason.name === 'AbortError'
      ? '读取文件超时，请重试或下载原文件。'
      : reason instanceof Error ? reason.message : '预览失败，请下载原文件。'
    if (item.kind === 'docx' && !error.value.includes('下载')) error.value = 'Word 文档损坏、格式不受支持或渲染失败，请下载原文件后使用 Word/WPS 查看。'
  } finally { if (run === generation) busy.value = false }
}

async function copyText() {
  try {
    if (window.isSecureContext && navigator.clipboard) {
      try { await navigator.clipboard.writeText(text.value); copyStatus.value = english.value ? 'Copied' : '已复制'; return } catch { /* 使用 HTTP 局域网兼容方式 */ }
    }
    const previous = document.activeElement as HTMLElement | null
    const textarea = document.createElement('textarea')
    textarea.value = text.value
    textarea.readOnly = true
    textarea.style.cssText = 'position:fixed;left:-9999px;top:0;'
    document.body.append(textarea)
    let copied = false
    try { textarea.focus(); textarea.select(); copied = document.execCommand('copy') } finally { textarea.remove(); previous?.focus() }
    if (!copied) throw new Error('copy failed')
    copyStatus.value = english.value ? 'Copied' : '已复制'
  } catch { copyStatus.value = english.value ? 'Copying is blocked by the browser. Select the code and copy it manually.' : '浏览器限制了复制，请选中代码手动复制。' }
}

function tokenStyle(token: CodeToken) {
  return {
    '--token-light': token.light ?? 'inherit', '--token-dark': token.dark ?? 'inherit',
    fontStyle: (token.fontStyle ?? 0) & 1 ? 'italic' : undefined,
    fontWeight: (token.fontStyle ?? 0) & 2 ? 'bold' : undefined,
    textDecoration: (token.fontStyle ?? 0) & 4 ? 'underline' : undefined
  }
}

onMounted(() => {
  resizeObserver = new ResizeObserver(([entry]) => { viewportWidth.value = entry.contentRect.width })
  if (previewElement.value) resizeObserver.observe(previewElement.value)
  stopWatching = watch(() => [file.value?.url, file.value?.previewData, file.value?.sha256, file.value?.resourceDelivery?.delivery, file.value?.resourceDelivery?.verification, encoding.value, retry.value], load, { immediate: true })
})
onUnmounted(() => { generation++; stopWatching?.(); cancelPending(); resizeObserver?.disconnect() })
</script>

<template>
  <section ref="previewElement" class="file-preview" :data-file-preview="file.kind" :data-preview-delivery="file.resourceDelivery?.delivery" :data-preview-data="file.previewData" :data-archive-index="file.archiveIndex" :data-preview-sha256="file.sha256">
    <header class="file-preview__toolbar">
      <button class="file-preview__exit" type="button" @click="exitPreview">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 3 10 10M13 3 3 13" /></svg><span>{{ english ? 'Close' : '退出' }}</span>
      </button>
      <div class="file-preview__identity">
        <FileTypeIcon :kind="file.kind" />
        <div class="file-preview__metadata"><h1 :title="file.filename">{{ file.filename }}</h1><span class="file-preview__size">{{ fileType }} · {{ formatBytes(file.size) }}</span></div>
      </div>
      <div v-if="!metadataOnly && !unavailable && (file.kind === 'text' || file.kind === 'docx' || error)" class="file-preview__actions">
        <a class="file-preview__download" :href="downloadUrl" :download="file.filename" data-static-asset="true">{{ english ? 'Download' : '下载' }}</a>
        <button class="preview-control" v-if="file.kind === 'text'" type="button" :disabled="!lines.length" @click="copyText">{{ english ? 'Copy all' : '复制全文' }}</button>
        <label v-if="file.kind === 'text'">{{ english ? 'Encoding' : '编码' }}
          <select class="preview-control" v-model="encoding">
            <option value="auto">{{ english ? 'Auto' : '自动' }}</option>
            <option value="utf-8">UTF-8</option>
            <option value="gb18030">GB18030 / GBK</option>
            <option value="utf-16le">UTF-16 LE</option>
            <option value="utf-16be">UTF-16 BE</option>
          </select>
        </label>
        <label v-if="file.kind === 'docx'">{{ english ? 'Zoom' : '缩放' }}
          <select class="preview-control" v-model="wordZoom" :aria-label="english ? 'Word preview zoom' : 'Word 预览缩放'">
            <option value="fit">{{ english ? 'Fit width' : '适应宽度' }}</option>
            <option v-for="scale in [0.5, 0.75, 1, 1.25, 1.5, 2]" :key="scale" :value="String(scale)">{{ scale * 100 }}%</option>
          </select>
        </label>
        <button class="preview-control" v-if="error" type="button" @click="retry++">{{ english ? 'Retry' : '重试' }}</button>
      </div>
      <a v-else-if="!unavailable" class="file-preview__download" :href="downloadUrl" :download="file.filename" :target="metadataOnly ? '_blank' : undefined" :rel="metadataOnly ? 'noopener noreferrer' : undefined" data-static-asset="true">{{ downloadLabel }}</a>
      <span v-else class="file-preview__download file-preview__download--disabled" role="link" aria-disabled="true">{{ english ? 'Download unavailable' : '下载已停用' }}</span>
    </header>
      <div v-if="deliveryMessage" class="preview-hint" :class="{ 'preview-error': unavailable }" :role="unavailable ? 'alert' : 'status'" :data-resource-verification="file.resourceDelivery?.verification">{{ deliveryMessage }}</div>
      <div v-if="metadataOnly" class="file-preview__unsupported file-preview__metadata-only" data-cloud-file-preview>
        <h2>{{ file.filename }}</h2>
        <p>{{ fileType }} · {{ formatBytes(file.size) }}</p>
        <p>{{ english ? 'Online content preview is not supported for this file. Download the original and open it with compatible software.' : '此格式不支持在线内容预览，请下载原文件后使用对应软件打开。' }}</p>
      </div>
      <template v-if="!metadataOnly && !unavailable">
      <p v-if="busy" role="status">{{ english ? 'Loading preview…' : '正在加载预览……' }}</p>
      <p v-if="copyStatus" role="status">{{ copyStatus }}</p>
      <p v-if="notice" class="preview-hint" role="status">{{ previewMessage(notice, english) }}</p>
      <div v-if="error" class="preview-error" role="alert">{{ previewMessage(error, english) }}</div>
      <div v-if="file.kind === 'text' && lines.length" class="file-preview__code" tabindex="0" :aria-label="english ? 'Read-only source code, scroll horizontally' : '只读源码，可横向滚动'">
        <pre><code><span v-for="(line, index) in lines" :key="index" class="file-preview__line" :data-line="index + 1"><span v-for="(token, tokenIndex) in line" :key="tokenIndex" :style="tokenStyle(token)">{{ token.text }}</span>{{ '\n' }}</span></code></pre>
      </div>
      <iframe v-if="file.kind === 'docx' && wordDocument" class="file-preview__word" :title="english ? 'Read-only Word preview' : 'Word 文档只读预览'" :srcdoc="wordSrcdoc" sandbox="" referrerpolicy="no-referrer"></iframe>
      <div v-if="file.kind === 'cad'" class="file-preview__unsupported file-preview__download-only" data-file-download-preview>
        <h2>{{ file.filename }}</h2>
        <p>{{ english ? 'Download this CAD file and open it with compatible software.' : '机械文件，请下载原文件后使用对应软件打开。' }}</p>
        <a class="preview-control" :href="downloadUrl" :download="file.filename" data-static-asset="true">{{ english ? 'Download original' : '下载原文件' }}</a>
      </div>
      <iframe v-if="file.kind === 'pdf'" class="file-preview__pdf" :src="file.url + '?preview=1'" :title="file.filename + (english ? ' · PDF preview' : ' · PDF 预览')" referrerpolicy="no-referrer"></iframe>
      <div v-if="file.kind === 'binary'" class="file-preview__unsupported" role="status">
        <h2>{{ english ? 'Online content preview is not supported for this format' : '此格式暂不支持在线内容预览' }}</h2>
        <p>{{ english ? 'Download the original and open it with compatible software.' : '请下载原文件后使用对应的软件打开。' }}</p>
        <a class="preview-control" :href="downloadUrl" :download="file.filename" data-static-asset="true">{{ english ? 'Download' : '下载' }} {{ file.filename }}</a>
      </div>
      <ExcelPreview v-if="file.kind === 'xlsx'" :file="file" />
      <ArchivePreview v-if="file.kind === 'archive'" :file="file" />
      </template>
  </section>
</template>
