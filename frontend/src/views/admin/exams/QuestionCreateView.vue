<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { createQuestion, getQuestion, updateQuestion } from '@/services/questionService'
import type { QuestionType } from '@/types/exam'

const router = useRouter()
const route = useRoute()
const editId = computed(() => typeof route.params.id === 'string' ? route.params.id : '')
const form = reactive({ type: 'single-choice' as QuestionType, prompt: '', explanation: '', score: 10, enabled: true, correctAnswer: [] as string[], options: [{ id: 'A', label: 'A', content: '' }, { id: 'B', label: 'B', content: '' }] })
watch(form, () => { if (!submitting.value) submitKey.value = null }, { deep: true })
const errorMessage = ref('')
const submitting = ref(false)
const submitKey = ref<string | null>(null)
const letters = 'ABCDEF'
const canAdd = computed(() => form.options.length < 6)
onMounted(async () => {
  if (!editId.value) return
  try {
    const question = await getQuestion(editId.value)
    if (!question) throw new Error('题目不存在')
    Object.assign(form, { type: question.type, prompt: question.prompt, explanation: question.explanation,
      score: question.score, enabled: question.enabled, correctAnswer: [...question.correctAnswer],
      options: question.options.map((option) => ({ ...option })) })
  } catch (error) { errorMessage.value = error instanceof Error ? error.message : '题目读取失败' }
})

const addOption = () => { if (canAdd.value) { const label = letters[form.options.length]!; form.options.push({ id: label, label, content: '' }) } }
const removeOption = (index: number) => { if (form.options.length > 2) { const [removed] = form.options.splice(index, 1); form.correctAnswer = form.correctAnswer.filter((id) => id !== removed?.id) } }
const chooseSingle = (id: string) => { form.correctAnswer = [id] }
const submit = async () => {
  if (submitting.value) return
  submitting.value = true; errorMessage.value = ''
  try { if (editId.value) await updateQuestion(editId.value, form)
    else await createQuestion(form, submitKey.value ??= crypto.randomUUID())
    submitKey.value = null; await router.push('/admin/questions') }
  catch (error) { errorMessage.value = error instanceof Error ? error.message : '题目创建失败' }
  finally { submitting.value = false }
}
</script>

<template>
  <section><header class="admin-heading"><div><p>题库 / {{ editId ? '编辑' : '新建' }}</p><h1>{{ editId ? '编辑题目' : '创建题目' }}</h1></div><RouterLink to="/admin/questions">返回题库</RouterLink></header>
    <form class="question-form" @submit.prevent="submit">
      <label for="question-type" class="required-field-label">题型</label><select id="question-type" v-model="form.type" required :disabled="Boolean(editId) || submitting" @change="form.correctAnswer=[]"><option value="single-choice">单选题</option><option value="multiple-choice">多选题</option></select>
      <label for="question-prompt" class="required-field-label">题干</label><textarea id="question-prompt" v-model="form.prompt" required rows="3" placeholder="请输入题干内容"></textarea>
      <fieldset><legend class="required-field-label">选项与正确答案（2～6 个）</legend><div v-for="(option,index) in form.options" :key="option.id" class="option-row"><input v-if="form.type==='single-choice'" type="radio" name="correct" :checked="form.correctAnswer.includes(option.id)" :aria-label="`将 ${option.label} 设为正确答案`" @change="chooseSingle(option.id)" /><input v-else v-model="form.correctAnswer" type="checkbox" :value="option.id" :aria-label="`将 ${option.label} 设为正确答案`" /><strong>{{ option.label }}</strong><input v-model="option.content" required placeholder="请输入选项内容" :aria-label="`选项 ${option.label}`" /><button type="button" :disabled="form.options.length<=2" @click="removeOption(index)">删除</button></div><button type="button" :disabled="!canAdd" @click="addOption">添加选项</button></fieldset>
      <label for="question-explanation">答案解析</label><textarea id="question-explanation" v-model="form.explanation" rows="3" placeholder="请输入答案解析（可选）"></textarea>
      <label for="question-score" class="required-field-label">固定分值</label><input id="question-score" v-model.number="form.score" type="number" min="1" placeholder="例如：10" :disabled="Boolean(editId) || submitting" required />
      <label class="toggle"><input v-model="form.enabled" type="checkbox" />创建后启用</label>
      <p v-if="errorMessage" role="alert" class="error">{{ errorMessage }}</p><button type="submit" :disabled="submitting">{{ submitting ? '提交中…' : editId ? '保存题目' : '创建题目' }}</button>
    </form>
  </section>
</template>

<style scoped lang="scss">
.admin-heading{display:flex;justify-content:space-between;margin-bottom:24px}.admin-heading p{margin:0;color:var(--zx-blue-600);font-size:12px;font-weight:800}.admin-heading h1{margin:5px 0}.admin-heading>a{color:var(--zx-blue-600);font-weight:700}.question-form{display:grid;gap:10px;max-width:760px;padding:28px;border:1px solid var(--zx-border);border-radius:16px;background:#fff}.question-form>label,legend{color:var(--zx-navy-900);font-size:12px;font-weight:800}input,textarea,select{padding:11px;border:1px solid #cad5e3;border-radius:8px;font:inherit}fieldset{display:grid;gap:10px;padding:16px;border:1px solid var(--zx-border);border-radius:10px}.option-row{display:grid;grid-template-columns:auto auto 1fr auto;gap:8px;align-items:center}.question-form button{justify-self:start;padding:9px 15px;border:1px solid #b9c8db;border-radius:8px;color:var(--zx-blue-600);background:#fff;font-weight:700}.question-form>button[type='submit']{color:#fff;background:var(--zx-blue-600)}.toggle{display:flex;gap:8px;align-items:center}.error{color:var(--zx-danger)}
</style>
