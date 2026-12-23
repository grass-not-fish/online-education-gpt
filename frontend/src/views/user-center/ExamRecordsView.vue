<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { listAllAttemptsRequest, listAttemptsRequest, listExamRequest } from '@/api/exams'
import { useAuthStore } from '@/stores/authStore'
import type { ExamSummaryDto } from '@/api/exams'
type AttemptRow = Awaited<ReturnType<typeof listAttemptsRequest>>['items'][number]
const authStore=useAuthStore();const attempts=ref<AttemptRow[]>([]);const exams=ref<ExamSummaryDto[]>([])
const records=computed(()=>attempts.value.map(attempt=>({attempt,exam:exams.value.find(exam=>exam.id===attempt.examId)})))
onMounted(async()=>{if(authStore.session?.role==='user'){const [rows, listed]=await Promise.all([listAllAttemptsRequest(),listExamRequest()]);attempts.value=rows.filter(item=>item.status!=='in_progress');exams.value=listed}})
</script>

<template><section class="center-page"><header><p>我的考试</p><h1>考试记录</h1><span>每场考试仅保留一次正式交卷记录。</span></header><div v-if="records.length" class="records"><article v-for="record in records" :key="record.attempt.id"><div><h2>{{ record.exam?.title || '历史考试' }}</h2><span>{{ record.attempt.submittedAt }}</span></div><strong>{{ record.attempt.score }} / {{ record.exam?.totalScore ?? '-' }}</strong><b :data-passed="record.attempt.passed">{{ record.attempt.passed?'已通过':'未通过' }}</b><RouterLink :to="`/exams/${record.attempt.examId}/take`">查看解析</RouterLink></article></div><div v-else class="empty"><p>还没有考试记录。</p><RouterLink to="/exams">去参加考试</RouterLink></div></section></template>

<style scoped lang="scss">
.center-page header{margin-bottom:24px}.center-page header p{margin:0;color:var(--zx-blue-600);font-size:12px;font-weight:800}.center-page h1{margin:6px 0}.center-page header span,.records span{color:var(--zx-ink-600)}.records{display:grid;gap:12px}.records article{display:grid;grid-template-columns:1fr auto auto auto;gap:22px;align-items:center;padding:20px;border:1px solid var(--zx-border);border-radius:14px;background:#fff}.records h2{margin:0 0 5px;font-size:17px}.records b[data-passed='true']{color:#14734b}.records b[data-passed='false']{color:var(--zx-danger)}.records a,.empty a{color:var(--zx-blue-600);font-weight:700}.empty{padding:42px;border:1px dashed var(--zx-border);border-radius:14px;text-align:center;background:#fff}@media(max-width:700px){.records article{grid-template-columns:1fr auto}.records article>div{grid-column:1/-1}}
</style>
