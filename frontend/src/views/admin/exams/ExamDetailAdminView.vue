<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { getExam, publishExam } from '@/services/examService'
import type { Exam } from '@/types/exam'
const route=useRoute();const exam=ref<Exam|null>(null);const loading=ref(true);const errorMessage=ref('');const publishing=ref(false)
onMounted(async()=>{try{exam.value=await getExam(String(route.params.id))}catch(error){errorMessage.value=error instanceof Error?error.message:'考试读取失败'}finally{loading.value=false}})
const publish=async()=>{if(publishing.value||!exam.value)return;publishing.value=true;errorMessage.value='';try{await publishExam(exam.value.id);exam.value=await getExam(exam.value.id)}catch(error){errorMessage.value=error instanceof Error?error.message:'考试发布失败'}finally{publishing.value=false}}
</script>

<template><section><header class="admin-heading"><div><p>考试详情</p><h1>{{ exam?.title || '考试' }}</h1></div><RouterLink to="/admin/exams">返回列表</RouterLink></header><p v-if="loading" class="state">正在读取考试…</p><p v-else-if="errorMessage" class="state" role="alert">{{ errorMessage }}</p><p v-else-if="!exam" class="state">考试不存在。</p><div v-else class="detail"><RouterLink v-if="exam.status === 'draft'" :to="`/admin/exams/${exam.id}/edit`">编辑草稿</RouterLink><button v-if="exam.status === 'draft'" type="button" :disabled="publishing" @click="publish">{{ publishing ? '发布中…' : '发布考试' }}</button><p>{{ exam.description }}</p><dl><div><dt>状态</dt><dd>{{ exam.status }}</dd></div><div><dt>时长</dt><dd>{{ exam.durationMinutes }} 分钟</dd></div><div><dt>总分 / 及格</dt><dd>{{ exam.totalScore }} / {{ exam.passScore }}</dd></div></dl><h2>题目快照</h2><ol><li v-for="question in exam.questions" :key="question.id"><strong>{{ question.prompt }}</strong><span>{{ question.type==='single-choice'?'单选':'多选' }} · {{ question.score }} 分</span><ul><li v-for="option in question.options" :key="option.id">{{ option.label }}. {{ option.content }}</li></ul><p>答案：{{ question.correctAnswer.join('、') }} · 解析：{{ question.explanation }}</p></li></ol></div></section></template>

<style scoped lang="scss">
.admin-heading{display:flex;justify-content:space-between;margin-bottom:24px}.admin-heading p{margin:0;color:var(--zx-blue-600);font-size:12px;font-weight:800}.admin-heading h1{margin:5px 0}.admin-heading>a{color:var(--zx-blue-600);font-weight:700}.detail,.state{padding:28px;border:1px solid var(--zx-border);border-radius:16px;background:#fff}.detail>p{color:var(--zx-ink-600)}dl{display:flex;gap:14px}dl div{padding:13px 18px;border-radius:9px;background:#f2f6fb}dt{color:var(--zx-ink-600);font-size:11px}dd{margin:4px 0 0;font-weight:800}.detail>ol{display:grid;gap:12px;padding-left:24px}.detail>ol>li{padding:18px;border:1px solid var(--zx-border);border-radius:10px}.detail>ol>li>strong,.detail>ol>li>span{display:block}.detail>ol>li>span,.detail>ol>li>p{margin-top:5px;color:var(--zx-ink-600);font-size:12px}
</style>
