<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { listLearningRecords } from '@/services/learningService'
import { useAuthStore } from '@/stores/authStore'
import type { LearningRecord } from '@/api/learning'
import { formatShanghaiTime } from '@/utils/time'

interface StudyRecordItem {
  record: LearningRecord
}

const authStore = useAuthStore()
const items = ref<StudyRecordItem[]>([])
const loading = ref(true)

const progress = (item: StudyRecordItem): number =>
  item.record.progress.percent
const errorMessage = ref('')

onMounted(async () => {
  try {
    if (authStore.session?.role !== 'user') return
    const records = await listLearningRecords(authStore.session.userId)
    items.value = records.map((record) => ({ record }))
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '学习记录暂时无法读取。'
  } finally {
    loading.value = false
  }
})

const hasRecords = computed(() => items.value.length > 0)
</script>

<template>
  <section class="center-page">
    <header><p>学习轨迹</p><h1>学习记录</h1><span>访问过的章节会自动汇入这里。</span></header>
    <div v-if="loading" class="empty-state" role="status">正在读取学习记录…</div>
    <div v-else-if="errorMessage" class="empty-state" role="alert">{{ errorMessage }}</div>
    <div v-else-if="hasRecords" class="study-list">
      <article v-for="item in items" :key="item.record.id">
        <div class="study-list__mark" :data-type="item.record.course.type">{{ item.record.course.title.slice(0, 2) }}</div>
        <div class="study-list__body">
          <span>{{ item.record.completed ? '已学完' : '学习中' }}</span>
          <h2>{{ item.record.course.title }}</h2>
          <p>最近学习：{{ item.record.lastChapterId ? '课程章节' : '尚未访问' }}</p>
          <div class="progress-track"><i :style="{ width: `${progress(item)}%` }"></i></div>
          <small>{{ progress(item) }}% · {{ formatShanghaiTime(item.record.lastVisitedAt) }}</small>
        </div>
        <RouterLink data-continue-learning :to="`/courses/${item.record.courseId}/learn`">{{ item.record.completed ? '再次学习' : '继续学习' }}</RouterLink>
      </article>
    </div>
    <div v-else class="empty-state"><p>还没有学习记录。</p><RouterLink to="/courses">去选择课程</RouterLink></div>
  </section>
</template>

<style scoped lang="scss">
.center-page header { margin-bottom: 24px; }.center-page header p { margin: 0 0 6px; color: var(--zx-blue-600); font-size: 12px; font-weight: 800; }.center-page h1 { margin: 0; color: var(--zx-navy-900); }.center-page header span { display: block; margin-top: 7px; color: var(--zx-ink-600); }.study-list { display: grid; gap: 14px; }.study-list article { display: grid; grid-template-columns: 82px minmax(0, 1fr) auto; gap: 20px; align-items: center; padding: 20px; border: 1px solid var(--zx-border); border-radius: 18px; background: #fff; }.study-list__mark { display: grid; width: 82px; height: 82px; place-items: center; border-radius: 18px; color: #fff; background: linear-gradient(135deg, var(--zx-blue-500), var(--zx-navy-900)); font-family: var(--zx-font-display); font-size: 24px; }.study-list__body > span { color: var(--zx-success); font-size: 11px; font-weight: 800; }.study-list h2 { margin: 5px 0; color: var(--zx-navy-900); font-size: 18px; }.study-list p, .study-list small { color: var(--zx-ink-600); font-size: 12px; }.progress-track { height: 6px; margin: 14px 0 7px; overflow: hidden; border-radius: 999px; background: #edf2f8; }.progress-track i { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, var(--zx-blue-600), var(--zx-gold-500)); }.study-list article > a { padding: 10px 16px; border-radius: 999px; color: #fff; background: var(--zx-blue-600); font-size: 13px; font-weight: 700; }.empty-state { padding: 42px; border: 1px dashed var(--zx-border); border-radius: 16px; text-align: center; background: #fff; }.empty-state a { color: var(--zx-blue-600); font-weight: 700; }@media(max-width:700px){.study-list article{grid-template-columns:64px 1fr}.study-list__mark{width:64px;height:64px}.study-list article>a{grid-column:1/-1;text-align:center}}
</style>
