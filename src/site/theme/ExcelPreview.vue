<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { XLSX_LIMIT } from '../../core/content/file-support.mjs'
import { readLimited, previewMessage } from './preview-utils'
import { PREVIEW_DATA_LIMIT } from '../../core/content/file-preview-data.mjs'
import type { PreviewSheet, SheetCell, SheetFont } from './excel-types'
const props = defineProps<{ file: { id: string; url: string; size: number; filename: string; previewData?: string; sha256?: string; locale?: string } }>()
const english = computed(() => props.file.locale === 'en')
const sheets = shallowRef<PreviewSheet[]>([])
const selected = ref(0)
const page = ref(0)
const retry = ref(0)
const error = ref('')
const busy = ref(false)
const PAGE_SIZE = 100
let generation = 0
let controller: AbortController | undefined
let cancelWorker: (() => void) | undefined
let stopWatching: (() => void) | undefined
const current = computed(() => sheets.value[selected.value])
const visibleColumns = computed(() => current.value?.columns.flatMap((width, index) => current.value!.hiddenColumns[index] ? [] : [{ width, index }]) ?? [])
const tableWidth = computed(() => 52 + visibleColumns.value.reduce((sum, column) => sum + column.width, 0))
const pageCount = computed(() => Math.max(1, Math.ceil((current.value?.rows.length ?? 0) / PAGE_SIZE)))
const firstRow = computed(() => page.value * PAGE_SIZE)
const lastRow = computed(() => Math.min(firstRow.value + PAGE_SIZE, current.value?.rows.length ?? 0))
function stop() { controller?.abort(); cancelWorker?.() }
function parse(bytes: Uint8Array, prepared = false) {
  return new Promise<PreviewSheet[]>((resolve, reject) => {
    const worker = new Worker(new URL('./excel.worker.ts', import.meta.url), { type: 'module' })
    const finish = () => { clearTimeout(timer); worker.terminate(); cancelWorker = undefined }
    const timer = setTimeout(() => { finish(); reject(new Error('表格加载时间较长，请重试或下载原文件。')) }, 30000)
    cancelWorker = () => { finish(); reject(new DOMException('已取消', 'AbortError')) }
    worker.onmessage = (event) => {
      finish()
      if (event.data.error) reject(new Error(event.data.error))
      else resolve(event.data.sheets)
    }
    worker.onerror = (event) => { event.preventDefault(); finish(); reject(new Error('表格暂时无法预览，请重试或下载原文件。')) }
    const buffer = bytes.slice().buffer
    worker.postMessage({ bytes: buffer, prepared, sha256: props.file.sha256 }, [buffer])
  })
}
async function load() {
  stop()
  const run = ++generation
  error.value = ''; sheets.value = []; selected.value = 0; page.value = 0; busy.value = true
  try {
    if (props.file.size > XLSX_LIMIT) throw new Error('表格较大，请下载原文件查看。')
    const abort = new AbortController()
    controller = abort
    const timer = setTimeout(() => abort.abort(), 20000)
    const prepared = props.file.previewData
    let bytes: Uint8Array
    try { bytes = await readLimited(prepared ?? props.file.url, prepared ? PREVIEW_DATA_LIMIT : XLSX_LIMIT, abort.signal) }
    finally { clearTimeout(timer) }
    if (run !== generation) return
    const parsed = await parse(bytes, Boolean(prepared))
    if (run === generation) sheets.value = parsed
  } catch (reason) {
    if (run !== generation) return
    error.value = reason instanceof DOMException && reason.name === 'AbortError'
      ? '表格读取时间较长，请重试。'
      : reason instanceof Error && /下载原文件/.test(reason.message) ? reason.message : '表格暂时无法预览，请重试或下载原文件。'
  } finally { if (run === generation) busy.value = false }
}
function columnLabel(index: number) {
  let value = index + 1
  let label = ''
  while (value > 0) { value--; label = String.fromCharCode(65 + value % 26) + label; value = Math.floor(value / 26) }
  return label
}
const visibleRows = computed(() => {
  const sheet = current.value
  if (!sheet) return []
  const width = sheet.columns.length
  const hidden = new Set<number>()
  const spans = new Map<number, { rowSpan: number; colSpan: number; cell: SheetCell }>()
  for (const merge of sheet.merges) {
    let top = Math.max(firstRow.value, merge.top)
    const bottom = Math.min(lastRow.value - 1, merge.bottom)
    while (top <= bottom && sheet.hiddenRows[top]) top++
    let left = merge.left
    while (left <= merge.right && sheet.hiddenColumns[left]) left++
    if (left > merge.right) continue
    if (bottom < top) continue
    spans.set(top * width + left, { rowSpan: sheet.hiddenRows.slice(top, bottom + 1).filter((hidden) => !hidden).length, colSpan: sheet.hiddenColumns.slice(left, merge.right + 1).filter((hidden) => !hidden).length, cell: sheet.rows[merge.top][merge.left] })
    for (let row = top; row <= bottom; row++) for (let col = merge.left; col <= merge.right; col++) {
      if (row !== top || col !== left) hidden.add(row * width + col)
    }
  }
  return sheet.rows.slice(firstRow.value, lastRow.value).flatMap((row, offset) => {
    const index = firstRow.value + offset
    if (sheet.hiddenRows[index]) return []
    return [{ number: index + 1, height: sheet.rowHeights[index], cells: row.flatMap((cell, col) => {
      const key = index * width + col
      if (hidden.has(key) || sheet.hiddenColumns[col]) return []
      const span = spans.get(key)
      return [{ key, cell: span?.cell ?? cell, rowSpan: span?.rowSpan ?? 1, colSpan: span?.colSpan ?? 1 }]
    }) }]
  })
})
function fontStyle(font: SheetFont) {
  return { color: font.color, fontFamily: font.fontName ? `"${font.fontName.replace(/["\\]/g, '')}", sans-serif` : undefined, fontSize: font.fontSize ? `${font.fontSize}pt` : undefined, fontWeight: font.bold === undefined ? undefined : font.bold ? 'bold' : 'normal', fontStyle: font.italic === undefined ? undefined : font.italic ? 'italic' : 'normal', textDecoration: [font.underline && 'underline', font.strike && 'line-through'].filter(Boolean).join(' ') || undefined }
}
function cellStyle(cell: SheetCell) {
  return { ...fontStyle(cell), backgroundColor: cell.background ?? 'var(--ry-file-background)', textAlign: cell.alignment, verticalAlign: cell.verticalAlignment, whiteSpace: cell.wrap ? 'pre-wrap' : 'pre', overflowWrap: cell.wrap ? 'anywhere' : 'normal', borderTop: cell.borders?.top, borderRight: cell.borders?.right, borderBottom: cell.borders?.bottom, borderLeft: cell.borders?.left }
}
watch(selected, () => { page.value = 0 })
onMounted(() => { stopWatching = watch(() => [props.file.url, props.file.previewData, props.file.sha256, retry.value], load, { immediate: true }) })
onUnmounted(() => { generation++; stopWatching?.(); stop() })
</script>

<template>
  <div class="excel-preview">
    <p v-if="busy" role="status">{{ english ? 'Loading spreadsheet…' : '正在加载表格……' }}</p>
    <div v-if="error" class="preview-error" role="alert">{{ previewMessage(error, english) }} <button class="preview-control" type="button" @click="retry++">{{ english ? 'Retry' : '重试' }}</button></div>
    <template v-if="current">
      <div class="excel-preview__sheets" role="tablist" :aria-label="english ? 'Worksheets' : '工作表'">
        <button class="preview-control" v-for="(sheet, index) in sheets" :id="`${file.id}-sheet-${index}`" :key="index" type="button" role="tab" :aria-selected="selected === index" :aria-controls="`${file.id}-sheet-panel`" @click="selected = index">{{ sheet.name }}</button>
      </div>
      <div :id="`${file.id}-sheet-panel`" role="tabpanel" :aria-labelledby="`${file.id}-sheet-${selected}`">
        <p v-if="!current.rows.length">{{ english ? 'This worksheet is empty.' : '此工作表暂无内容。' }}</p>
        <div v-else class="excel-preview__scroll" tabindex="0" :aria-label="english ? 'Read-only spreadsheet, scroll horizontally' : '只读表格，可横向滚动'">
          <table class="excel-preview__table" :style="{ width: `${tableWidth}px` }" :aria-label="`${file.filename}：${current.name}`">
            <colgroup><col style="width: 52px"><col v-for="column in visibleColumns" :key="column.index" :style="{ width: `${column.width}px` }"></colgroup>
            <thead><tr><th scope="col" :aria-label="english ? 'Row number' : '行号'"></th><th v-for="column in visibleColumns" :key="column.index" scope="col">{{ columnLabel(column.index) }}</th></tr></thead>
            <tbody><tr v-for="row in visibleRows" :key="row.number" :style="{ height: `${row.height}px` }"><th scope="row">{{ row.number }}</th><td v-for="entry in row.cells" :key="entry.key" :rowspan="entry.rowSpan" :colspan="entry.colSpan" :style="cellStyle(entry.cell)"><div class="excel-preview__cell"><template v-if="entry.cell.runs"><span v-for="(run, index) in entry.cell.runs" :key="index" :style="fontStyle(run)">{{ run.text }}</span></template><template v-else>{{ entry.cell.text }}</template></div></td></tr></tbody>
          </table>
        </div>
        <div v-if="pageCount > 1" class="excel-preview__pagination">
          <button class="preview-control" type="button" :disabled="page === 0" @click="page--">{{ english ? 'Previous' : '上一页' }}</button>
          <span role="status">{{ english ? `Rows ${firstRow + 1}–${lastRow} of ${current.rows.length}` : `第 ${firstRow + 1}–${lastRow} 行，共 ${current.rows.length} 行` }}</span>
          <button class="preview-control" type="button" :disabled="page + 1 >= pageCount" @click="page++">{{ english ? 'Next' : '下一页' }}</button>
        </div>
        <p v-if="current.formulaNotice" class="preview-hint">{{ english ? 'Formulas show results saved in the file; use Excel/WPS for the complete workbook.' : '公式显示文件中已保存的结果；完整内容请以 Excel/WPS 为准。' }}</p>
      </div>
    </template>
    <p v-else-if="!busy && !error">{{ english ? 'This file has no visible worksheets.' : '此文件没有可显示的工作表。' }}</p>
  </div>
</template>
