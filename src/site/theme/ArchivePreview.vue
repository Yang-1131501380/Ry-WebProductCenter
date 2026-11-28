<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { formatBytes } from '../../core/content/file-support.mjs'
import { readLimited, previewMessage } from './preview-utils'
import { ARCHIVE_DATA_LIMIT, validateArchiveIndex } from '../../core/content/file-preview-data.mjs'
import FileTypeIcon from './FileTypeIcon.vue'

type ArchiveEntry = { path: string; kind: 'file' | 'directory'; size: number | null }
type ArchiveIndex = { version: number; entries: ArchiveEntry[]; error?: string }
const props = defineProps<{ file: { filename: string; archiveIndex?: string; locale?: string } }>()
const english = computed(() => props.file.locale === 'en')
const entries = shallowRef<ArchiveEntry[]>([])
const currentPath = ref('')
const busy = ref(false)
const error = ref('')
const retry = ref(0)
const scrollElement = ref<HTMLElement>()
let generation = 0
let controller: AbortController | undefined
let stopWatching: (() => void) | undefined

const directories = computed(() => {
  const result = new Map<string, ArchiveEntry[]>()
  for (const entry of entries.value) {
    const separator = entry.path.lastIndexOf('/')
    const parent = separator === -1 ? '' : entry.path.slice(0, separator)
    const siblings = result.get(parent) ?? []
    siblings.push(entry)
    result.set(parent, siblings)
  }
  for (const siblings of result.values()) siblings.sort((left, right) =>
    (left.kind === 'directory' ? 0 : 1) - (right.kind === 'directory' ? 0 : 1) ||
    entryName(left).localeCompare(entryName(right), 'zh-CN', { numeric: true }))
  return result
})
const children = computed(() => directories.value.get(currentPath.value) ?? [])
const breadcrumbs = computed(() => currentPath.value.split('/').filter(Boolean).map((name, index, parts) => ({ name, path: parts.slice(0, index + 1).join('/') })))
const entryName = (entry: ArchiveEntry) => entry.path.slice(entry.path.lastIndexOf('/') + 1)
function openDirectory(path: string) { currentPath.value = path; scrollElement.value?.scrollTo(0, 0) }

async function load() {
  controller?.abort()
  const run = ++generation
  entries.value = []; currentPath.value = ''; error.value = ''; busy.value = true
  const abort = new AbortController()
  controller = abort
  const timer = setTimeout(() => abort.abort(), 20000)
  try {
    if (!props.file.archiveIndex) throw new Error('目录索引暂时不可用，请下载原文件查看。')
    const bytes = await readLimited(props.file.archiveIndex, ARCHIVE_DATA_LIMIT, abort.signal)
    const index: ArchiveIndex = validateArchiveIndex(JSON.parse(new TextDecoder().decode(bytes)))
    if (run !== generation) return
    if (index.error) throw new Error(index.error)
    if (index.version !== 1 || !Array.isArray(index.entries)) throw new Error('目录索引暂时不可用，请下载原文件查看。')
    entries.value = index.entries
  } catch (reason) {
    if (run !== generation) return
    error.value = abort.signal.aborted ? '目录加载超时，请重试或下载原文件。' : reason instanceof Error && /请下载原文件/.test(reason.message) ? reason.message : '目录加载失败，请重试或下载原文件。'
  } finally { clearTimeout(timer); if (run === generation) busy.value = false }
}

onMounted(() => { stopWatching = watch(() => [props.file.archiveIndex, retry.value], load, { immediate: true }) })
onUnmounted(() => { generation++; stopWatching?.(); controller?.abort() })
</script>

<template>
  <div class="archive-preview">
    <div v-if="busy" class="archive-preview__status" role="status">{{ english ? 'Loading directory…' : '正在加载目录……' }}</div>
    <div v-else-if="error" class="preview-error" role="alert">{{ previewMessage(error, english) }} <button class="preview-control" type="button" @click="retry++">{{ english ? 'Retry' : '重试' }}</button></div>
    <div v-else class="archive-preview__panel">
      <nav class="archive-preview__breadcrumbs" :aria-label="english ? 'Archive directory' : '压缩包目录'">
        <button type="button" :aria-current="!currentPath ? 'page' : undefined" @click="openDirectory('')">{{ file.filename }}</button>
        <template v-for="part in breadcrumbs" :key="part.path">
          <span aria-hidden="true">›</span>
          <button type="button" :aria-current="part.path === currentPath ? 'page' : undefined" @click="openDirectory(part.path)">{{ part.name }}</button>
        </template>
      </nav>
      <div ref="scrollElement" class="archive-preview__scroll" tabindex="0" :aria-label="english ? 'Archive entries' : '压缩包文件列表'">
        <table class="archive-preview__table">
          <thead><tr><th scope="col">{{ english ? 'Name' : '名称' }}</th><th scope="col">{{ english ? 'Size' : '大小' }}</th></tr></thead>
          <tbody>
            <tr v-for="entry in children" :key="entry.path">
              <td>
                <button v-if="entry.kind === 'directory'" class="archive-preview__entry" type="button" @click="openDirectory(entry.path)">
                  <FileTypeIcon kind="directory" /><span :title="entryName(entry)">{{ entryName(entry) }}</span>
                </button>
                <div v-else class="archive-preview__entry"><FileTypeIcon kind="file" /><span :title="entryName(entry)">{{ entryName(entry) }}</span></div>
              </td>
              <td>{{ entry.kind === 'directory' ? '—' : formatBytes(entry.size ?? 0) }}</td>
            </tr>
            <tr v-if="!children.length"><td colspan="2" class="archive-preview__empty">{{ english ? (currentPath ? 'This folder is empty' : 'This archive is empty') : (currentPath ? '此文件夹为空' : '此压缩包为空') }}</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
