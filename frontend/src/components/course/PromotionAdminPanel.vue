<script setup lang="ts">
import { ElMessage } from 'element-plus'
import {
  computed,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch,
} from 'vue'
import { useRouter } from 'vue-router'

import EmptyState from '@/components/admin/EmptyState.vue'
import StatusTag from '@/components/admin/StatusTag.vue'
import TimePickerClockIcon from '@/components/common/TimePickerClockIcon.vue'
import { listAllAdminCourses } from '@/services/courseService'
import {
  cancelPromotion,
  createPromotion,
  getPromotionState,
  listPromotions,
  updatePromotion,
  publishPromotion,
} from '@/services/promotionService'
import type { Course } from '@/types/course'
import type { Promotion, PromotionType, TimedState } from '@/types/promotion'
import { parseMoneyInput } from '@/utils/money'
import {
  formatShanghaiTime,
  fromShanghaiDateTimeLocal,
  toShanghaiDateTimeLocal,
} from '@/utils/time'

const props = withDefaults(
  defineProps<{
    type: PromotionType
    page?: 'list' | 'form'
    editId?: string | null
  }>(),
  {
    page: 'list',
    editId: null,
  },
)

const router = useRouter()
const activities = ref<Promotion[]>([])
const courses = ref<Course[]>([])
const loading = ref(true)
const saving = ref(false)
const submitKey = ref<string | null>(null)
const errorMessage = ref('')
const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | null = null

const form = reactive({
  courseId: '',
  title: '',
  price: '',
  startAt: '',
  endAt: '',
  targetSize: 2,
  totalStock: 20,
})
watch(form, () => { if (!saving.value) submitKey.value = null }, { deep: true })

const title = computed(() => (props.type === 'group-buy' ? '拼团活动' : '秒杀活动'))
const isFormPage = computed(() => props.page === 'form')
const isEditing = computed(() => Boolean(props.editId))
const listPath = computed(() =>
  props.type === 'group-buy' ? '/admin/group-buys' : '/admin/seckills',
)
const createPath = computed(() => `${listPath.value}/create`)
const publishedCourses = computed(() =>
  courses.value.filter((course) => course.status === 'published'),
)

const resetForm = () => {
  Object.assign(form, {
    courseId: publishedCourses.value[0]?.id ?? '',
    title: '',
    price: '',
    startAt: '',
    endAt: '',
    targetSize: 2,
    totalStock: 20,
  })
}

const fillForm = (activity: Promotion) => {
  Object.assign(form, {
    courseId: activity.courseId,
    title: activity.title,
    price: (activity.price / 100).toFixed(2),
    startAt: toShanghaiDateTimeLocal(activity.startAt),
    endAt: toShanghaiDateTimeLocal(activity.endAt),
    targetSize: activity.type === 'group-buy' ? activity.targetSize : 2,
    totalStock: activity.type === 'seckill' ? activity.totalStock : 20,
  })
}

const load = async () => {
  loading.value = true
  errorMessage.value = ''
  try {
    const [promotionList, courseList] = await Promise.all([
      listPromotions(props.type),
      listAllAdminCourses(),
    ])
    activities.value = promotionList
    courses.value = courseList

    if (isEditing.value) {
      const activity = promotionList.find((item) => item.id === props.editId)
      if (!activity) throw new Error('活动不存在')
      fillForm(activity)
    } else if (isFormPage.value) {
      resetForm()
    }
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '活动数据读取失败'
  } finally {
    loading.value = false
  }
}

const getState = (activity: Promotion): TimedState =>
  getPromotionState(activity, new Date(now.value))

const stateLabel = (activity: Promotion) =>
  activity.cancelled
    ? '已取消'
    : ({ upcoming: '未开始', active: '进行中', ended: '已结束' })[
        getState(activity)
      ]

const stateTone = (activity: Promotion) => {
  if (activity.cancelled || getState(activity) === 'ended') return 'neutral' as const
  return getState(activity) === 'active' ? 'success' as const : 'info' as const
}

const edit = async (activity: Promotion) => {
  await router.push(`${listPath.value}/${activity.id}/edit`)
}

const save = async () => {
  if (saving.value) return
  saving.value = true
  try {
    const common = {
      title: courses.value.find((course) => course.id === form.courseId)?.title ?? '',
      price: parseMoneyInput(form.price),
      startAt: fromShanghaiDateTimeLocal(form.startAt),
      endAt: fromShanghaiDateTimeLocal(form.endAt),
    }
    const input =
      props.type === 'group-buy'
        ? { ...common, type: 'group-buy' as const, targetSize: form.targetSize }
        : { ...common, type: 'seckill' as const, totalStock: form.totalStock }

    if (props.editId) await updatePromotion(props.editId, input)
    else await createPromotion({ ...input, courseId: form.courseId }, submitKey.value ??= crypto.randomUUID())

    submitKey.value = null

    ElMessage.success(isEditing.value ? '活动已更新' : '活动已创建')
    await router.push(listPath.value)
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '活动保存失败')
    if (props.editId) await load()
  } finally {
    saving.value = false
  }
}

const cancel = async (activity: Promotion) => {
  try {
    await cancelPromotion(activity.id, new Date(now.value))
    ElMessage.success('活动已取消')
    await load()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '活动取消失败')
  }
}

const publish = async (activity: Promotion) => {
  if (saving.value) return
  saving.value = true
  try { await publishPromotion(activity.id); await load() }
  catch (error) { ElMessage.error(error instanceof Error ? error.message : '发布失败'); await load() }
  finally { saving.value = false }
}

onMounted(() => {
  if (!isFormPage.value) {
    timer = setInterval(() => {
      now.value = Date.now()
    }, 1000)
  }
  void load()
})

watch(() => props.editId, () => void load())

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})
</script>

<template>
  <section class="promotion-admin">
    <header class="promotion-admin__header">
      <div>
        <small>MARKETING OPERATIONS</small>
        <h1>{{ isFormPage ? `${isEditing ? '编辑' : '创建'}${title}` : `${title}管理` }}</h1>
        <p>
          {{
            isFormPage
              ? '配置活动价格、时间和参与规则。'
              : '活动状态由开始和结束时间实时计算，课程下架不会暂停计时。'
          }}
        </p>
      </div>
      <RouterLink v-if="isFormPage" class="secondary-action" :to="listPath">
        返回列表
      </RouterLink>
      <RouterLink
        v-else
        class="create-action"
        data-create-promotion
        :to="createPath"
      >
        创建{{ title }}
      </RouterLink>
    </header>

    <p v-if="loading" class="table-state">正在读取活动记录…</p>
    <p v-else-if="errorMessage" class="table-state is-error">{{ errorMessage }}</p>

    <form v-else-if="isFormPage" class="promotion-form" @submit.prevent="save">
      <label>
        课程
        <select v-model="form.courseId" :disabled="isEditing" required>
          <option value="" disabled>选择已发布课程</option>
          <option
            v-for="course in publishedCourses"
            :key="course.id"
            :value="course.id"
          >
            {{ course.title }}
          </option>
        </select>
      </label>
      <label>
        活动价（元）
        <input
          v-model="form.price"
          required
          inputmode="decimal"
          placeholder="例如 129.00"
        />
      </label>
      <label v-if="type === 'group-buy'">
        成团人数
        <input v-model.number="form.targetSize" required type="number" min="2" placeholder="例如：2" />
      </label>
      <label v-else>
        秒杀库存
        <input v-model.number="form.totalStock" required type="number" min="1" placeholder="例如：20" />
      </label>
      <label for="promotion-start">
        开始时间
        <ElDatePicker
          id="promotion-start"
          v-model="form.startAt"
          data-promotion-time
          type="datetime"
          format="YYYY-MM-DD HH:mm"
          value-format="YYYY-MM-DDTHH:mm"
          placeholder="请选择时间"
          :prefix-icon="TimePickerClockIcon"
          :teleported="false"
        />
      </label>
      <label for="promotion-end">
        结束时间
        <ElDatePicker
          id="promotion-end"
          v-model="form.endAt"
          data-promotion-time
          type="datetime"
          format="YYYY-MM-DD HH:mm"
          value-format="YYYY-MM-DDTHH:mm"
          placeholder="请选择时间"
          :prefix-icon="TimePickerClockIcon"
          :teleported="false"
        />
      </label>
      <button class="primary-action" type="submit" :disabled="saving">
        {{ saving ? '正在保存…' : isEditing ? '保存修改' : `创建${title}` }}
      </button>
    </form>

    <div v-else class="table-shell">
      <table>
        <thead>
          <tr>
            <th>活动</th>
            <th>课程</th>
            <th>时间</th>
            <th>价格 / 规则</th>
            <th>状态</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="activity in activities" :key="activity.id">
            <td><strong>{{ activity.title }}</strong><small>{{ activity.id }}</small></td>
            <td>
              {{ courses.find((course) => course.id === activity.courseId)?.title ?? activity.courseId }}
            </td>
            <td>
              <span>{{ formatShanghaiTime(activity.startAt) }}</span>
              <small>至 {{ formatShanghaiTime(activity.endAt) }}</small>
            </td>
            <td>
              <strong>¥{{ (activity.price / 100).toFixed(2) }}</strong>
              <small>
                {{
                  activity.type === 'group-buy'
                    ? `${activity.targetSize} 人成团`
                    : `库存 ${activity.remainingStock}/${activity.totalStock}`
                }}
              </small>
            </td>
            <td>
              <StatusTag
                class="status"
                :data-state="activity.cancelled ? 'cancelled' : getState(activity)"
                :label="stateLabel(activity)"
                :tone="stateTone(activity)"
              />
            </td>
            <td>
              <div class="row-actions">
                <button
                  type="button"
                  data-edit-promotion
                  :disabled="saving || activity.cancelled || getState(activity) !== 'upcoming'"
                  @click="edit(activity)"
                >
                  编辑
                </button>
                <button
                  v-if="'state' in activity && activity.state !== 'published' && !activity.cancelled"
                  type="button" :disabled="saving" @click="publish(activity)">发布</button>
                <button
                  type="button"
                  class="danger"
                  :disabled="saving || activity.cancelled || getState(activity) !== 'upcoming'"
                  @click="cancel(activity)"
                >
                  取消
                </button>
              </div>
            </td>
          </tr>
          <tr v-if="!activities.length">
            <td colspan="6" class="empty-cell">
              <EmptyState
                :title="`还没有${title}。`"
                description="只有已发布课程可用于创建活动。"
                :action-label="`创建${title}`"
                :to="createPath"
                compact
              />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped lang="scss">
.promotion-admin__header { display: flex; align-items: start; justify-content: space-between; margin-bottom: 22px; }
.promotion-admin__header small { color: #2878ff; font-weight: 800; letter-spacing: .13em; }
.promotion-admin h1 { margin: 7px 0; color: #142844; font-size: 28px; }
.promotion-admin__header p { color: #728096; }
.create-action, .secondary-action { display: inline-flex; align-items: center; min-height: 40px; padding: 0 16px; border-radius: 9px; font-size: 13px; font-weight: 800; }
.create-action { color: #fff; background: #2878ff; }
.secondary-action { border: 1px solid #cfdae8; color: #2878ff; background: #fff; }
.promotion-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; max-width: 920px; padding: 28px; border: 1px solid #e0e7f0; border-radius: 16px; background: #fff; }
label { display: grid; gap: 7px; color: #44536a; font-size: 13px; font-weight: 700; }
input, select { width: 100%; min-height: 40px; padding: 8px 10px; border: 1px solid #cfd9e6; border-radius: 9px; color: #182c48; background: #fff; font: inherit; font-weight: 400; }
input:focus, select:focus { border-color: #2878ff; outline: 3px solid rgba(40,120,255,.13); }
label :deep(.el-date-editor) { width: 100%; min-height: 40px; }
.primary-action { min-height: 42px; border: 0; border-radius: 9px; color: #fff; background: #2878ff; cursor: pointer; font-weight: 800; }
.primary-action:disabled { opacity: .55; }
.table-shell { overflow-x: auto; border: 1px solid #e0e7f0; border-radius: 14px; background: #fff; }
table { width: 100%; min-width: 920px; border-collapse: collapse; }
th, td { padding: 15px 17px; border-bottom: 1px solid #edf1f6; text-align: left; vertical-align: middle; }
th { color: #718097; background: #f8fafc; font-size: 12px; }
td { color: #2a3c55; font-size: 13px; }
td strong, td small, td span { display: block; }
td small { margin-top: 4px; color: #8a97aa; }
.row-actions { display: flex; gap: 6px; }
.row-actions button { padding: 6px 9px; border: 1px solid #cfdae8; border-radius: 7px; color: #2878ff; background: #fff; cursor: pointer; }
.row-actions button.danger { color: #c84646; }
.row-actions button:disabled { cursor: not-allowed; opacity: .4; }
.table-state, .empty-cell { padding: 28px; color: #728096; text-align: center; }
.table-state.is-error { color: #c84646; }
@media (max-width: 900px) { .promotion-form { grid-template-columns: 1fr; } }
</style>
