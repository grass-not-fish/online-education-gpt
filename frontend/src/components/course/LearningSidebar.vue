<script setup lang="ts">
defineProps<{
  chapters: Array<{ id: string; title: string; order: number }>
  currentChapterId: string
  visitedChapterIds: string[]
  completed: boolean
}>()

defineEmits<{ select: [chapterId: string] }>()
</script>

<template>
  <aside class="learning-sidebar">
    <header>
      <p>LEARNING PATH</p>
      <h2>课程章节</h2>
      <span data-learning-progress>
        {{ visitedChapterIds.length }} / {{ chapters.length }}
        <b>{{ completed ? '已学完' : '学习中' }}</b>
      </span>
    </header>
    <ol>
      <li v-for="(chapter, index) in chapters" :key="chapter.id">
        <button
          type="button"
          :class="{ active: chapter.id === currentChapterId, visited: visitedChapterIds.includes(chapter.id) }"
          :aria-current="chapter.id === currentChapterId ? 'step' : undefined"
          @click="$emit('select', chapter.id)"
        >
          <i>{{ String(index + 1).padStart(2, '0') }}</i>
          <span>{{ chapter.title }}<small>{{ visitedChapterIds.includes(chapter.id) ? '已访问' : '未访问' }}</small></span>
        </button>
      </li>
    </ol>
  </aside>
</template>

<style scoped lang="scss">
.learning-sidebar { padding: 24px; color: #d9e5f3; background: #071a34; }
.learning-sidebar header { padding: 4px 4px 22px; border-bottom: 1px solid rgba(255,255,255,.1); }
.learning-sidebar header p { margin: 0; color: var(--zx-gold-500); font-size: 10px; font-weight: 800; letter-spacing: .16em; }
.learning-sidebar h2 { margin: 8px 0 14px; color: #fff; font-family: var(--zx-font-display); font-size: 24px; }
.learning-sidebar header > span { display: flex; align-items: center; justify-content: space-between; color: #91a8c4; font-size: 12px; }
.learning-sidebar header b { color: #8ed9bd; }
.learning-sidebar ol { display: grid; gap: 6px; margin: 18px 0 0; padding: 0; list-style: none; }
.learning-sidebar button { display: grid; grid-template-columns: 34px minmax(0, 1fr); gap: 10px; width: 100%; padding: 12px 10px; border: 1px solid transparent; border-radius: 12px; color: #c3d1e2; text-align: left; background: transparent; }
.learning-sidebar button:hover, .learning-sidebar button:focus-visible { border-color: rgba(47,125,244,.65); outline: 0; }
.learning-sidebar button.active { border-color: rgba(255,211,108,.35); background: rgba(255,255,255,.08); }
.learning-sidebar button i { display: grid; width: 30px; height: 30px; place-items: center; border-radius: 50%; color: #7791b0; background: rgba(255,255,255,.06); font-size: 10px; font-style: normal; }
.learning-sidebar button.visited i { color: #071a34; background: var(--zx-gold-500); }
.learning-sidebar button span, .learning-sidebar button small { display: block; }
.learning-sidebar button small { margin-top: 5px; color: #7189a7; font-size: 10px; }
</style>
