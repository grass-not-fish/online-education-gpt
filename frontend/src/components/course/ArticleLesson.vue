<script setup lang="ts">
import RichTextContent from '@/components/editor/RichTextContent.vue'
import type { ArticleChapter } from '@/types/course'

defineProps<{ chapter: ArticleChapter }>()
</script>

<template>
  <article class="article-lesson" data-lesson-type="article">
    <p>图文精读</p>
    <h2>{{ chapter.title }}</h2>
    <RichTextContent :html="chapter.content" />
  </article>
</template>

<style scoped lang="scss">
.article-lesson { min-height: 360px; padding: clamp(28px, 6vw, 72px); border-radius: 18px; color: var(--zx-ink-900); background: #fff; }
.article-lesson > p { margin: 0; color: var(--zx-blue-600); font-size: 11px; font-weight: 800; letter-spacing: .14em; }
.article-lesson h2 { margin: 12px 0 30px; font-family: var(--zx-font-display); font-size: clamp(28px, 4vw, 42px); }
</style>
