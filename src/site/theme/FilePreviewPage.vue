<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue'
const FilePreview = defineAsyncComponent(() => import('./FilePreview.vue'))
const props = defineProps<{ file: any }>()
const file = computed(() => props.file)
</script>

<template>
  <FilePreview v-if="file" :file="file" />
  <p v-else role="alert">此预览暂时不可用，请从使用手册重新打开。</p>
</template>