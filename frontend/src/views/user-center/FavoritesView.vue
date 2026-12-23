<script setup lang="ts">
import { onMounted, ref } from 'vue'

import CourseCard from '@/components/common/CourseCard.vue'
import { listFavoriteCourses } from '@/services/favoriteService'
import { useAuthStore } from '@/stores/authStore'
import type { CourseSummary } from '@/api/courses'

const authStore = useAuthStore()
const courses = ref<CourseSummary[]>([])
const loading = ref(true)
const errorMessage = ref('')

onMounted(async () => {
  try {
    if (authStore.session?.role === 'user') {
      courses.value = await listFavoriteCourses(authStore.session.userId)
    }
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '收藏暂时无法读取。'
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <section class="center-page">
    <header><p>课程书签</p><h1>我的收藏</h1><span>收藏仅用于课程，方便稍后继续了解。</span></header>
    <div v-if="loading" class="empty-state" role="status">正在读取收藏…</div>
    <div v-else-if="errorMessage" class="empty-state" role="alert">{{ errorMessage }}</div>
    <div v-else-if="courses.length" class="favorite-grid"><CourseCard v-for="course in courses" :key="course.id" :course="course" /></div>
    <div v-else class="empty-state"><p>还没有收藏课程。</p><RouterLink to="/courses">浏览课程</RouterLink></div>
  </section>
</template>

<style scoped lang="scss">
.center-page header{margin-bottom:24px}.center-page header p{margin:0 0 6px;color:var(--zx-blue-600);font-size:12px;font-weight:800}.center-page h1{margin:0;color:var(--zx-navy-900)}.center-page header span{display:block;margin-top:7px;color:var(--zx-ink-600)}.favorite-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}.empty-state{padding:42px;border:1px dashed var(--zx-border);border-radius:16px;text-align:center;background:#fff}.empty-state a{color:var(--zx-blue-600);font-weight:700}@media(max-width:820px){.favorite-grid{grid-template-columns:1fr}}
</style>
