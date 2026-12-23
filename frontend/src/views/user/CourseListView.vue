<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import CourseCard from '@/components/common/CourseCard.vue'
import { useCourseStore } from '@/stores/courseStore'

const courseStore = useCourseStore()
const keyword = ref('')
const totalPages = computed(() => Math.max(1, Math.ceil(courseStore.publicTotal / courseStore.publicPageSize)))
let searchTimer: ReturnType<typeof setTimeout> | null = null

onMounted(() => {
  void courseStore.loadPublished()
})
watch(keyword, (value) => {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => { void courseStore.loadPublished(1, value) }, 250)
})
onBeforeUnmount(() => { if (searchTimer) clearTimeout(searchTimer) })
</script>

<template>
  <div class="course-catalog">
    <header class="catalog-heading">
      <div class="user-page-shell catalog-heading__inner">
        <p>COURSE PATHS · 课程路径</p>
        <h1>选择一门，值得学完的课</h1>
        <span>只展示已经发布的课程。每一门都按清晰章节组织，不提供碎片化试看。</span>
      </div>
    </header>

    <section class="user-page-shell catalog-content">
      <label class="catalog-search" for="course-search">
        <span>查找课程</span>
        <input id="course-search" v-model="keyword" type="search" placeholder="搜索课程、讲师或关键词" />
      </label>

      <p v-if="courseStore.loading" class="catalog-state" role="status">正在整理课程…</p>
      <p v-else-if="courseStore.errorMessage" class="catalog-state catalog-state--error" role="alert">{{ courseStore.errorMessage }}</p>
      <p v-else-if="courseStore.publicCourses.length === 0" class="catalog-state">{{ keyword.trim() ? `没有找到匹配“${keyword}”的课程，请更换关键词。` : '当前暂无已发布课程。' }}</p>
      <div v-else class="catalog-grid" data-course-catalog>
        <CourseCard v-for="course in courseStore.publicCourses" :key="course.id" :course="course" />
      </div>
      <nav v-if="courseStore.publicTotal > courseStore.publicPageSize" class="catalog-pagination" aria-label="课程分页">
        <button type="button" :disabled="courseStore.loading || courseStore.publicPage <= 1" @click="courseStore.loadPublished(courseStore.publicPage - 1, keyword)">上一页</button>
        <span>第 {{ courseStore.publicPage }} / {{ totalPages }} 页</span>
        <button type="button" :disabled="courseStore.loading || courseStore.publicPage >= totalPages" @click="courseStore.loadPublished(courseStore.publicPage + 1, keyword)">下一页</button>
      </nav>
    </section>
  </div>
</template>

<style scoped lang="scss">
.course-catalog { padding-bottom: 88px; }
.catalog-heading { color: #fff; background: linear-gradient(120deg, var(--zx-navy-950), var(--zx-navy-900)); }
.catalog-heading__inner { padding-block: 68px 78px; }
.catalog-heading p { margin: 0 0 14px; color: var(--zx-gold-500); font-size: 11px; font-weight: 800; letter-spacing: .16em; }
.catalog-heading h1 { margin: 0; font-family: var(--zx-font-display); font-size: clamp(36px, 5vw, 60px); }
.catalog-heading span { display: block; max-width: 640px; margin-top: 18px; color: #bdcce0; line-height: 1.8; }
.catalog-content { padding-top: 40px; }
.catalog-search { display: grid; grid-template-columns: auto minmax(220px, 430px); gap: 18px; align-items: center; justify-content: end; margin-bottom: 28px; color: var(--zx-navy-900); font-size: 13px; font-weight: 800; }
.catalog-search input { min-height: 44px; padding: 0 15px; border: 1px solid var(--zx-border); border-radius: 999px; background: #fff; }
.catalog-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 24px; }
.catalog-state { padding: 44px; border: 1px dashed var(--zx-border); border-radius: var(--zx-radius-md); color: var(--zx-ink-600); text-align: center; background: #fff; }
.catalog-state--error { color: var(--zx-danger); }
.catalog-pagination { display: flex; gap: 14px; align-items: center; justify-content: center; margin-top: 28px; }
.catalog-pagination button { min-height: 40px; padding: 0 16px; border: 1px solid var(--zx-border); border-radius: 10px; background: #fff; cursor: pointer; }
.catalog-pagination button:disabled { cursor: default; opacity: .5; }
@media (max-width: 900px) { .catalog-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 620px) { .catalog-heading__inner { padding-block: 52px 60px; } .catalog-search { grid-template-columns: 1fr; gap: 8px; } .catalog-grid { grid-template-columns: 1fr; } }
</style>
