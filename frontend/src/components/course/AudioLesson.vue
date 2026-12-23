<script setup lang="ts">
import type { AudioChapter } from '@/types/course'

defineProps<{ chapter: AudioChapter }>()
</script>

<template>
  <section class="audio-lesson" data-lesson-type="audio">
    <div class="audio-lesson__disc" aria-hidden="true"><span>知序</span></div>
    <div>
      <p>正在学习</p>
      <h2>{{ chapter.title }}</h2>
      <audio :key="chapter.id" controls preload="metadata" :src="chapter.source">
        当前浏览器不支持音频播放。
      </audio>
    </div>
  </section>
</template>

<style scoped lang="scss">
.audio-lesson { display: grid; grid-template-columns: 160px minmax(0, 1fr); gap: 32px; align-items: center; min-height: 340px; padding: clamp(28px, 6vw, 64px); border-radius: 18px; background: radial-gradient(circle at 15% 20%, rgba(47,125,244,.3), transparent 30%), #0a2342; }
.audio-lesson__disc { display: grid; width: 160px; height: 160px; place-items: center; border: 1px solid rgba(255,255,255,.16); border-radius: 50%; color: var(--zx-gold-500); background: repeating-radial-gradient(circle, #102f57 0 5px, #0a2342 6px 10px); box-shadow: 0 24px 50px rgba(0,0,0,.3); }
.audio-lesson p { margin: 0; color: var(--zx-gold-500); font-size: 12px; letter-spacing: .14em; }
.audio-lesson h2 { margin: 10px 0 28px; color: #fff; font-family: var(--zx-font-display); }
.audio-lesson audio { width: 100%; }
@media (max-width: 560px) { .audio-lesson { grid-template-columns: 1fr; } .audio-lesson__disc { width: 110px; height: 110px; } }
</style>
