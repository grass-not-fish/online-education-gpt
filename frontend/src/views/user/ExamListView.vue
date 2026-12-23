<script setup lang="ts">
import { onMounted } from 'vue'

import { useAuthStore } from '@/stores/authStore'
import { useExamStore } from '@/stores/examStore'

const authStore = useAuthStore()
const examStore = useExamStore()
onMounted(() => void examStore.loadPublished())
</script>

<template>
  <section class="exam-list user-page-shell">
    <header><p>KNOWLEDGE CHECK</p><h1>用一次测验，确认真正掌握</h1><span>每场考试仅可正式提交一次，交卷后立即查看得分与解析。</span></header>
    <p v-if="examStore.loading" class="exam-state" role="status">正在读取考试…</p>
    <p v-else-if="examStore.errorMessage" class="exam-state is-error" role="alert">{{ examStore.errorMessage }}</p>
    <div v-else-if="examStore.exams.length" class="exam-grid">
      <article v-for="exam in examStore.exams" :key="exam.id">
        <span>{{ exam.durationMinutes }} 分钟 · {{ exam.totalScore }} 分</span>
        <h2>{{ exam.title }}</h2><p>{{ exam.description || '完成全部题目，检验当前学习成果。' }}</p>
        <dl><div><dt>考试时长</dt><dd>{{ exam.durationMinutes }} 分钟</dd></div><div><dt>及格</dt><dd>{{ exam.passScore }} 分</dd></div></dl>
        <RouterLink :to="`/exams/${exam.id}`">{{ authStore.session?.role === 'user' ? '查看考试' : '登录后参加' }}</RouterLink>
      </article>
    </div>
    <p v-else class="exam-state">当前没有已发布考试。</p>
  </section>
</template>

<style scoped lang="scss">
.exam-list{padding:52px 0 80px}.exam-list>header{padding:clamp(30px,5vw,58px);border-radius:var(--zx-radius-lg);color:#fff;background:linear-gradient(125deg,#071b35,#134b85)}header>p{margin:0;color:var(--zx-gold-500);font-size:12px;font-weight:800;letter-spacing:.14em}h1{margin:12px 0;font-family:var(--zx-font-display);font-size:clamp(30px,5vw,50px)}header>span{color:#c5d4e7}.exam-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;margin-top:28px}.exam-grid article{padding:26px;border:1px solid var(--zx-border);border-radius:var(--zx-radius-md);background:#fff;box-shadow:var(--zx-shadow-soft)}article>span{color:var(--zx-blue-600);font-size:12px;font-weight:800}h2{margin:12px 0 8px;color:var(--zx-navy-900)}article>p{min-height:48px;color:var(--zx-ink-600);line-height:1.6}dl{display:flex;gap:28px;margin:20px 0}dt{color:var(--zx-ink-600);font-size:11px}dd{margin:3px 0 0;font-weight:800}article>a{display:inline-flex;padding:10px 16px;border-radius:999px;color:#fff;background:var(--zx-blue-600);font-weight:700}.exam-state{margin-top:28px;padding:34px;border:1px dashed var(--zx-border);border-radius:16px;text-align:center}.is-error{color:var(--zx-danger)}@media(max-width:700px){.exam-grid{grid-template-columns:1fr}.exam-list{padding-top:24px}}
</style>
