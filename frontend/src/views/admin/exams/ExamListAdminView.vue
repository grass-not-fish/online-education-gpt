<script setup lang="ts">
import { onMounted, ref } from 'vue'
import EmptyState from '@/components/admin/EmptyState.vue'
import StatusTag from '@/components/admin/StatusTag.vue'
import { listExams } from '@/services/examService'
import type { Exam } from '@/types/exam'
const exams = ref<Exam[]>([]); const loading = ref(true); const errorMessage = ref('')
onMounted(async () => { try { exams.value = await listExams() } catch (error) { errorMessage.value = error instanceof Error ? error.message : '考试读取失败' } finally { loading.value = false } })
const labels = { draft: '草稿', published: '已发布', ended: '已结束' } as const
const tones = { draft: 'neutral', published: 'success', ended: 'warning' } as const
</script>

<template><section><header class="admin-heading"><div><p>考试管理</p><h1>考试列表</h1><span>发布时冻结题干、答案、解析与分值快照。</span></div><RouterLink to="/admin/exams/create">创建考试</RouterLink></header><p v-if="loading" class="admin-state">正在读取考试…</p><p v-else-if="errorMessage" role="alert" class="admin-state">{{ errorMessage }}</p><div v-else-if="exams.length" class="exam-table"><table><thead><tr><th>考试</th><th>题目</th><th>总分</th><th>及格</th><th>时长</th><th>状态</th><th></th></tr></thead><tbody><tr v-for="exam in exams" :key="exam.id"><td><strong>{{ exam.title }}</strong><small>{{ exam.description }}</small></td><td>{{ exam.questions.length }}</td><td>{{ exam.totalScore }}</td><td>{{ exam.passScore }}</td><td>{{ exam.durationMinutes }} 分钟</td><td><StatusTag :label="labels[exam.status]" :tone="tones[exam.status]" /></td><td><RouterLink :to="`/admin/exams/${exam.id}`">查看详情</RouterLink></td></tr></tbody></table></div><EmptyState v-else title="还没有考试。" description="从已启用题库选题组卷，保存后将固定题目快照。" action-label="创建第一场考试" to="/admin/exams/create" /></section></template>

<style scoped lang="scss">
.admin-heading{display:flex;align-items:center;justify-content:space-between;margin-bottom:24px}.admin-heading p{margin:0;color:var(--zx-blue-600);font-size:12px;font-weight:800}.admin-heading h1{margin:5px 0}.admin-heading span{color:var(--zx-ink-600)}.admin-heading>a{padding:11px 18px;border-radius:9px;color:#fff;background:var(--zx-blue-600);font-weight:700}.exam-table{overflow:auto;border:1px solid var(--zx-border);border-radius:14px;background:#fff}table{width:100%;min-width:800px;border-collapse:collapse}th,td{padding:15px;border-bottom:1px solid var(--zx-border);text-align:left}th{background:#f7f9fc;color:var(--zx-ink-600);font-size:12px}td strong,td small{display:block}td small{margin-top:4px;color:var(--zx-ink-600)}td a,.admin-state a{color:var(--zx-blue-600);font-weight:700}.admin-state{padding:40px;border:1px dashed var(--zx-border);border-radius:14px;text-align:center;background:#fff}
</style>
