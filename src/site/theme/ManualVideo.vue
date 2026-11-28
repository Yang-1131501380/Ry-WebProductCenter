<script setup lang="ts">
import { computed, ref, watch } from 'vue'
const props = defineProps<{ file: { id: string; url: string } }>()
const source = computed(() => props.file.url.startsWith('https://') ? props.file.url : props.file.url + '?preview=1')
const failed = ref(false)
const retry = ref(0)
watch(() => props.file.url, () => { failed.value = false; retry.value = 0 })
function retryPlayback() { failed.value = false; retry.value++ }
</script>

<template>
  <div :id="`video-${file.id}`" class="manual-video">
    <video v-if="!failed" :key="file.url + retry" :src="source" controls controlslist="nodownload" playsinline preload="metadata" @error="failed = true"></video>
    <div v-else class="preview-error" role="alert">视频暂时无法播放，请稍后重试。 <button class="preview-control" type="button" @click="retryPlayback">重试</button></div>
  </div>
</template>