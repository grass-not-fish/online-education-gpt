<script setup lang="ts">
import type { VideoChapter } from '@/types/course'

defineProps<{ chapter: VideoChapter }>()

const demoPoster = `data:image/svg+xml,${encodeURIComponent(`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540">
    <defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#1769e8"/><stop offset="1" stop-color="#06162e"/></linearGradient></defs>
    <rect width="960" height="540" fill="url(#g)"/>
    <circle cx="720" cy="110" r="190" fill="none" stroke="#e8b94f" stroke-opacity=".35" stroke-width="2"/>
    <circle cx="720" cy="110" r="110" fill="#e8b94f" fill-opacity=".12"/>
    <text x="80" y="230" fill="#e8b94f" font-size="24" font-family="sans-serif" letter-spacing="8">ZHIXU CLASSROOM</text>
    <text x="80" y="310" fill="white" font-size="64" font-family="serif">知序课堂 · 视频课程</text>
    <text x="80" y="370" fill="#bfd1e8" font-size="26" font-family="sans-serif">沿着章节，把知识学成自己的能力</text>
  </svg>
`)}`
</script>

<template>
  <section class="media-lesson" data-lesson-type="video">
    <video :key="chapter.id" controls preload="metadata" :poster="demoPoster" :src="chapter.source">
      当前浏览器不支持视频播放。
    </video>
    <p>视频进度不会保存；访问章节即计入课程学习进度。</p>
  </section>
</template>

<style scoped lang="scss">
.media-lesson video { display: block; width: 100%; max-height: 66vh; border-radius: 16px; background: #020914; }
.media-lesson p { margin: 12px 0 0; color: #8fa3bf; font-size: 12px; }
</style>
