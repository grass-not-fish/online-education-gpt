<script setup lang="ts">
defineProps<{
  chapters: Array<{ id: string; title: string; order: number }>
  entitled: boolean
}>()
</script>

<template>
  <ol v-if="chapters.length" class="chapter-list">
    <li
      v-for="chapter in chapters"
      :key="chapter.id"
      :data-chapter-locked="String(!entitled)"
    >
      <span class="chapter-list__order">{{ String(chapter.order).padStart(2, '0') }}</span>
      <div>
        <strong>{{ chapter.title }}</strong>
        <small>{{ entitled ? '可在学习页打开' : '报名后解锁本节内容' }}</small>
      </div>
      <span class="chapter-list__state">{{ entitled ? '可学习' : '已锁定' }}</span>
    </li>
  </ol>
  <p v-else class="chapter-list__empty">课程章节正在整理中。</p>
</template>

<style scoped lang="scss">
.chapter-list { display: grid; gap: 10px; margin: 0; padding: 0; list-style: none; }
.chapter-list li { display: grid; grid-template-columns: 44px minmax(0, 1fr) auto; gap: 14px; align-items: center; padding: 17px 18px; border: 1px solid var(--zx-border); border-radius: var(--zx-radius-sm); background: #fff; }
.chapter-list__order { color: var(--zx-blue-600); font-size: 12px; font-weight: 800; letter-spacing: .08em; }
.chapter-list strong, .chapter-list small { display: block; }
.chapter-list strong { color: var(--zx-navy-900); }
.chapter-list small { margin-top: 4px; color: var(--zx-ink-600); }
.chapter-list__state { color: var(--zx-ink-600); font-size: 12px; }
.chapter-list__empty { padding: 30px; border: 1px dashed var(--zx-border); border-radius: var(--zx-radius-sm); color: var(--zx-ink-600); text-align: center; }
@media (max-width: 560px) { .chapter-list li { grid-template-columns: 34px minmax(0, 1fr); } .chapter-list__state { grid-column: 2; } }
</style>
