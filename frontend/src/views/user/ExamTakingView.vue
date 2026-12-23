<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'

import { useAuthStore } from '@/stores/authStore'
import { useExamStore } from '@/stores/examStore'
import type { ExamAnswers } from '@/types/exam'

const route = useRoute()
const authStore = useAuthStore()
const examStore = useExamStore()
const answers = reactive<ExamAnswers>({})
const remainingSeconds = ref(0)
const showConfirmation = ref(false)
let timer: ReturnType<typeof setInterval> | null = null

const exam = computed(() => examStore.currentExam)
const attempt = computed(() => examStore.currentAttempt)
const answeredCount = computed(() =>
  exam.value?.questions.filter((question) => (answers[question.id]?.length ?? 0) > 0).length ?? 0,
)
const unansweredCount = computed(() => (exam.value?.questions.length ?? 0) - answeredCount.value)
const countdown = computed(() => {
  const minutes = Math.floor(remainingSeconds.value / 60).toString().padStart(2, '0')
  const seconds = (remainingSeconds.value % 60).toString().padStart(2, '0')
  return `${minutes}:${seconds}`
})
const finished = computed(() => attempt.value && attempt.value.status !== 'in_progress')
const result = computed(() => finished.value ? attempt.value : null)

const stopTimer = () => {
  if (timer) clearInterval(timer)
  timer = null
}

const submit = async (force = false) => {
  if (!exam.value || finished.value || examStore.submitting) return
  if (!force && unansweredCount.value > 0) {
    showConfirmation.value = true
    return
  }
  const userId = authStore.session?.role === 'user' ? authStore.session.userId : null
  if (!userId) return
  showConfirmation.value = false
  const plainAnswers = Object.fromEntries(
    Object.entries(answers).map(([questionId, selected]) => [
      questionId,
      [...selected],
    ]),
  )
  try { await examStore.submit(userId, plainAnswers); stopTimer() } catch { /* Store shows the error. */ }
}

const save = async (questionId: string) => {
  try { await examStore.saveAnswer(questionId, answers[questionId] ?? []) }
  catch (error) { examStore.errorMessage = error instanceof Error ? error.message : '答案保存失败' }
}

onMounted(async () => {
  const userId = authStore.session?.role === 'user' ? authStore.session.userId : undefined
  await examStore.loadExam(String(route.params.id), userId)
  if (!exam.value) return
  if (!attempt.value) {
    try { await examStore.start() } catch { return }
  }
  if (!attempt.value) return
  for (const question of attempt.value.questions) answers[question.id] = [...question.selectedOptionIds]
  if (finished.value) return
  const offset = Date.parse(attempt.value.serverTime) - Date.now()
  const updateTime = () => {
    remainingSeconds.value = Math.max(0, Math.ceil((Date.parse(attempt.value!.deadlineAt) - Date.now() - offset) / 1000))
    if (remainingSeconds.value === 0) { stopTimer(); void submit(true) }
  }
  timer = setInterval(updateTime, 1000)
  updateTime()
})
onBeforeUnmount(stopTimer)
</script>

<template>
  <section v-if="examStore.loading" class="taking-state user-page-shell" role="status">正在载入答题空间…</section>
  <section v-else-if="examStore.errorMessage" class="taking-state user-page-shell" role="alert">{{ examStore.errorMessage }}</section>
  <main v-else-if="exam" class="taking-page user-page-shell">
    <header><div><p>{{ exam.title }}</p><span data-answer-progress>已答 {{ answeredCount }} / {{ exam.questions.length }}</span></div><strong v-if="!finished" data-exam-countdown aria-label="考试剩余时间">{{ countdown }}</strong><span v-else>已交卷</span></header>

    <section v-if="result && attempt" data-exam-result class="result-card">
      <p>考试结果</p><h1>{{ result.score }} / {{ exam.totalScore }}</h1><strong :data-passed="result.passed">{{ result.passed ? '通过' : '未通过' }}</strong><span>交卷时间：{{ attempt.submittedAt }}</span>
    </section>

    <nav data-question-nav aria-label="题号导航"><a v-for="(question,index) in exam.questions" :key="question.id" :href="`#question-${question.id}`">{{ index + 1 }}</a></nav>

    <ol class="question-list">
      <li v-for="(question,index) in exam.questions" :id="`question-${question.id}`" :key="question.id">
        <p><strong>{{ index + 1 }}.</strong> {{ question.stem }} <span>{{ question.type === 'single' ? '单选' : '多选' }} · {{ question.score }} 分</span></p>
        <label v-for="option in question.options" :key="option.id">
          <input v-if="question.type === 'single'" v-model="answers[question.id]" type="radio" :name="question.id" :value="[option.id]" :disabled="Boolean(finished || examStore.submitKey)" @change="save(question.id)" />
          <input v-else v-model="answers[question.id]" type="checkbox" :value="option.id" :disabled="Boolean(finished || examStore.submitKey)" @change="save(question.id)" />
          {{ option.text }}
        </label>
        <div v-if="finished" class="answer-review">
          <p>你的答案：{{ attempt?.questions.find(item => item.id === question.id)?.selectedOptionIds.join('、') || '未作答' }}</p>
          <p>正确答案：{{ attempt?.questions.find(item => item.id === question.id)?.correctOptionIds?.join('、') }}</p>
          <p>解析：{{ attempt?.questions.find(item => item.id === question.id)?.explanation || '暂无解析' }}</p>
        </div>
      </li>
    </ol>

    <div v-if="!finished" class="submit-bar">
      <p v-if="examStore.errorMessage" role="alert">{{ examStore.errorMessage }}</p>
      <button data-submit-exam type="button" :disabled="examStore.submitting" @click="submit(false)">{{ examStore.submitting ? '正在交卷…' : '提交试卷' }}</button>
    </div>
    <div v-if="showConfirmation" data-submit-confirmation class="confirmation" role="dialog" aria-modal="true" aria-labelledby="submit-confirm-title">
      <div><h2 id="submit-confirm-title">确认提交试卷</h2><p>仍有 {{ unansweredCount }} 道题未作答，提交后不能再次答题。</p><button type="button" @click="showConfirmation=false">继续作答</button><button data-confirm-submit type="button" @click="submit(true)">确认交卷</button></div>
    </div>
  </main>
</template>

<style scoped lang="scss">
.taking-state{margin-block:60px;padding:40px;border:1px dashed var(--zx-border);text-align:center}.taking-page{padding:34px 0 90px}.taking-page>header{position:sticky;z-index:5;top:72px;display:flex;align-items:center;justify-content:space-between;padding:16px 22px;border:1px solid var(--zx-border);border-radius:14px;background:#fff;box-shadow:var(--zx-shadow-soft)}header p{margin:0;color:var(--zx-navy-900);font-weight:800}header span{color:var(--zx-ink-600);font-size:12px}header>strong{color:var(--zx-danger);font-size:24px;font-variant-numeric:tabular-nums}.result-card{margin:22px 0;padding:26px;border-radius:18px;color:#fff;background:linear-gradient(120deg,#0b294f,#1768e4)}.result-card p,.result-card h1{margin:0}.result-card h1{margin:8px 0;font-size:42px}.result-card>strong{display:block}.result-card>span{display:block;margin-top:8px;color:#ccdbed;font-size:12px}.taking-page>nav{display:flex;gap:8px;margin:22px 0}.taking-page>nav a{display:grid;width:36px;height:36px;place-items:center;border:1px solid var(--zx-border);border-radius:50%;color:var(--zx-blue-600);background:#fff;font-weight:800}.question-list{display:grid;gap:16px;padding:0;list-style:none}.question-list>li{scroll-margin-top:150px;padding:24px;border:1px solid var(--zx-border);border-radius:16px;background:#fff}.question-list>li>p{margin:0 0 18px;color:var(--zx-navy-900);font-size:17px}.question-list>li>p span{margin-left:8px;color:var(--zx-ink-600);font-size:11px}.question-list label{display:flex;gap:10px;align-items:flex-start;margin:8px 0;padding:12px;border:1px solid #e0e7f0;border-radius:10px}.question-list label:has(input:checked){border-color:var(--zx-blue-600);background:#eef5ff}.answer-review{margin-top:18px;padding:16px;border-radius:10px;background:#f2f6fb}.answer-review p{margin:5px 0}.submit-bar{text-align:right}.submit-bar button,.confirmation button{padding:11px 18px;border:0;border-radius:999px;color:#fff;background:var(--zx-blue-600);font-weight:800}.confirmation{position:fixed;z-index:20;inset:0;display:grid;place-items:center;padding:20px;background:rgba(4,17,34,.58)}.confirmation>div{width:min(440px,100%);padding:28px;border-radius:18px;background:#fff}.confirmation button{margin:12px 8px 0 0}.confirmation button:first-of-type{color:var(--zx-navy-900);background:#e8eef6}@media(max-width:600px){.taking-page>header{top:60px}.question-list>li{padding:18px}}
</style>
