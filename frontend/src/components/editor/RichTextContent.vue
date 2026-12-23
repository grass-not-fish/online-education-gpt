<script setup lang="ts">
import { computed } from 'vue'

import { sanitizeRichText, type RichTextImagePolicy } from '@/utils/richText'

const props = withDefaults(defineProps<{ html: string; imagePolicy?: RichTextImagePolicy }>(), {
  imagePolicy: 'api',
})
const safeHtml = computed(() => sanitizeRichText(props.html, props.imagePolicy))
</script>

<template>
  <!-- eslint-disable-next-line vue/no-v-html -- safeHtml is sanitized by the shared DOMPurify allowlist. -->
  <div class="rich-text-content" v-html="safeHtml"></div>
</template>

<style scoped lang="scss">
.rich-text-content { color: inherit; line-height: 1.9; }
.rich-text-content :deep(h2), .rich-text-content :deep(h3) { color: var(--zx-navy-900); font-family: var(--zx-font-display); }
.rich-text-content :deep(img) { display: block; max-width: 100%; height: auto; margin: 20px 0; border-radius: 10px; }
.rich-text-content :deep(table) { width: 100%; margin: 20px 0; border-collapse: collapse; }
.rich-text-content :deep(th), .rich-text-content :deep(td) { padding: 10px 12px; border: 1px solid var(--zx-border); text-align: left; }
.rich-text-content :deep(a) { color: var(--zx-blue-600); text-decoration: underline; }
</style>
