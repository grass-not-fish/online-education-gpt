<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'

import { useAuthStore } from '@/stores/authStore'
import { useExamStore } from '@/stores/examStore'

const route = useRoute()
const authStore = useAuthStore()
const examStore = useExamStore()
const userId = computed(() => authStore.session?.role === 'user' ? authStore.session.userId : undefined)
onMounted(() => void examStore.loadExam(String(route.params.id), userId.value))
</script>

<template>
  <section class="exam-detail user-page-shell">
    <p v-if="examStore.loading" class="detail-state">正在准备考试信息…</p>
    <p v-else-if="examStore.errorMessage" class="detail-state" role="alert">{{ examStore.errorMessage }}</p>
    <article v-else-if="examStore.currentExam">
      <p>能力检验</p><h1>{{ examStore.currentExam.title }}</h1><span>{{ examStore.currentExam.description }}</span>
      <dl><div><dt>考试时长</dt><dd>{{ examStore.currentExam.durationMinutes }} 分钟</dd></div><div><dt>题目数量</dt><dd>{{ examStore.currentExam.questions.length }} 道</dd></div><div><dt>总分 / 及格</dt><dd>{{ examStore.currentExam.totalScore }} / {{ examStore.currentExam.passScore }}</dd></div></dl>
      <p v-if="examStore.currentAttempt?.status !== 'in_progress' && examStore.currentAttempt" class="attempted">你已完成本场考试：{{ examStore.currentAttempt.score }} 分，{{ examStore.currentAttempt.passed ? '已通过' : '未通过' }}。</p>
      <RouterLink v-if="!userId" :to="`/login?redirect=${encodeURIComponent(route.fullPath)}`">登录后参加考试</RouterLink>
      <RouterLink v-else :to="`/exams/${examStore.currentExam.id}/take`">{{ examStore.currentAttempt?.status === 'in_progress' ? '继续答题' : examStore.currentAttempt ? '查看答题解析' : '开始答题' }}</RouterLink>
    </article>
  </section>
</template>

<style scoped lang="scss">
.exam-detail{padding:60px 0 90px}.exam-detail article{max-width:820px;padding:clamp(30px,6vw,64px);border:1px solid var(--zx-border);border-radius:var(--zx-radius-lg);background:#fff;box-shadow:var(--zx-shadow-soft)}article>p:first-child{margin:0;color:var(--zx-blue-600);font-size:12px;font-weight:800}h1{margin:12px 0;color:var(--zx-navy-900);font-family:var(--zx-font-display);font-size:clamp(34px,5vw,52px)}article>span{color:var(--zx-ink-600)}dl{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin:34px 0}dl div{padding:16px;border-radius:12px;background:#f2f6fb}dt{color:var(--zx-ink-600);font-size:12px}dd{margin:5px 0 0;font-weight:800}.attempted{padding:14px;border-radius:10px;color:#126a48;background:#e8f7ef}.exam-detail a{display:inline-flex;padding:12px 20px;border-radius:999px;color:#fff;background:var(--zx-blue-600);font-weight:800}.detail-state{margin:40px 0;padding:34px;border:1px dashed var(--zx-border);text-align:center}@media(max-width:600px){dl{grid-template-columns:1fr}}
</style>
