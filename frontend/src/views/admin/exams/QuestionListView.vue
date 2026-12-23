<script setup lang="ts">
import { onMounted, ref } from 'vue'

import EmptyState from '@/components/admin/EmptyState.vue'
import StatusTag from '@/components/admin/StatusTag.vue'
import { listQuestions, setQuestionEnabled } from '@/services/questionService'
import type { Question } from '@/types/exam'

const questions = ref<Question[]>([])
const loading = ref(true)
const errorMessage = ref('')
const actionPending = ref(false)

onMounted(async () => {
  try { questions.value = await listQuestions() }
  catch (error) { errorMessage.value = error instanceof Error ? error.message : '题库读取失败' }
  finally { loading.value = false }
})

const toggle = async (question: Question) => {
  if (actionPending.value) return
  actionPending.value = true
  errorMessage.value = ''
  try {
    const updated = await setQuestionEnabled(question.id, !question.enabled)
    questions.value = questions.value.map((item) => item.id === updated.id ? updated : item)
  } catch (error) { errorMessage.value = error instanceof Error ? error.message : '题目更新失败' }
  finally { actionPending.value = false }
}
</script>

<template>
  <section>
    <header class="admin-heading"><div><p>考试管理</p><h1>题库</h1><span>题目分值创建后固定，组卷时只调整顺序。</span></div><RouterLink to="/admin/questions/create">创建题目</RouterLink></header>
    <p v-if="loading" class="admin-state" role="status">正在读取题库…</p><p v-else-if="errorMessage" class="admin-state" role="alert">{{ errorMessage }}</p>
    <div v-else-if="questions.length" class="table-wrap"><table><thead><tr><th>题干</th><th>类型</th><th>选项</th><th>正确答案</th><th>分值</th><th>状态</th><th>操作</th></tr></thead><tbody><tr v-for="question in questions" :key="question.id"><td><strong>{{ question.prompt }}</strong><small>{{ question.explanation }}</small></td><td>{{ question.type === 'single-choice' ? '单选' : '多选' }}</td><td>{{ question.options.length }} 个</td><td>{{ question.correctAnswer.join('、') }}</td><td>{{ question.score }} 分</td><td><StatusTag :label="question.enabled ? '已启用' : '已停用'" :tone="question.enabled ? 'success' : 'neutral'" /></td><td><button type="button" :disabled="actionPending" @click="toggle(question)">{{ question.enabled ? '停用' : '启用' }}</button><RouterLink :to="`/admin/questions/${question.id}/edit`">编辑</RouterLink></td></tr></tbody></table></div>
    <EmptyState v-else title="题库还是空的。" description="创建启用的单选或多选题，才能用于组卷。" action-label="创建第一道题" to="/admin/questions/create" />
  </section>
</template>

<style scoped lang="scss">
.admin-heading{display:flex;align-items:center;justify-content:space-between;margin-bottom:24px}.admin-heading p{margin:0;color:var(--zx-blue-600);font-size:12px;font-weight:800}.admin-heading h1{margin:5px 0;color:var(--zx-navy-900)}.admin-heading span{color:var(--zx-ink-600)}.admin-heading>a{padding:11px 18px;border-radius:9px;color:#fff;background:var(--zx-blue-600);font-weight:700}.table-wrap{overflow-x:auto;border:1px solid var(--zx-border);border-radius:14px;background:#fff}table{width:100%;min-width:920px;border-collapse:collapse}th,td{padding:15px;border-bottom:1px solid var(--zx-border);text-align:left}th{color:var(--zx-ink-600);background:#f7f9fc;font-size:12px}td{font-size:13px}td strong,td small{display:block}td small{margin-top:5px;color:var(--zx-ink-600)}button{padding:6px 10px;border:1px solid #c9d5e4;border-radius:7px;color:var(--zx-blue-600);background:#fff}.admin-state{padding:40px;border:1px dashed var(--zx-border);border-radius:14px;text-align:center;background:#fff}.admin-state a{color:var(--zx-blue-600);font-weight:700}
</style>
