<script setup lang="ts">
import { computed } from 'vue'
const props = defineProps<{ kind: string }>()
const color = computed(() => ({ xlsx: '#4bb54b', docx: '#4276f6', archive: '#536dfe', text: '#318d9a', file: '#9197a1', cad: '#4266bd', pdf: '#e24e4b', binary: '#9197a1' })[props.kind] ?? '#9197a1')
const label = computed(() => ({ xlsx: 'X', docx: 'W', text: '‹›', file: '?', cad: 'CAD', pdf: 'P', binary: '?' })[props.kind] ?? '?')
</script>

<template>
  <svg v-if="kind === 'directory'" class="file-type-icon" viewBox="0 0 32 36" aria-hidden="true">
    <path fill="#eeb94a" d="M2 8a2 2 0 0 1 2-2h8l4 4h12a2 2 0 0 1 2 2v18H2z" />
    <path fill="#f6c65b" d="M2 13h28v15a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z" />
  </svg>
  <svg v-else class="file-type-icon" viewBox="0 0 32 36" aria-hidden="true">
    <path :fill="color" d="M6 2h16l8 8v22a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z" />
    <path fill="white" opacity=".35" d="M22 2v6a2 2 0 0 0 2 2h6z" />
    <g v-if="kind === 'archive'" fill="white">
      <path d="M13 8h3v3h-3zm3 3h3v3h-3zm-3 3h3v3h-3zm3 3h3v3h-3zm-3 3h3v3h-3z" />
      <path fill-rule="evenodd" d="M13 23h6v6h-6zm2 2v2h2v-2z" />
    </g>
    <text v-else x="17" y="26" text-anchor="middle" fill="white" font-family="Arial, sans-serif" :font-size="kind === 'cad' ? 11 : kind === 'text' ? 16 : 20">{{ label }}</text>
  </svg>
</template>
