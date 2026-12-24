<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import ConfirmActionDialog, {
  type ConfirmActionOptions,
} from '@/components/common/ConfirmActionDialog.vue'
import TimePickerClockIcon from '@/components/common/TimePickerClockIcon.vue'
import {
  createCoupon,
  getCouponTemplate,
  updateCoupon,
} from '@/services/couponService'
import { listAllAdminCourses } from '@/services/courseService'
import type { Course } from '@/types/course'
import { parseMoneyInput } from '@/utils/money'
import { endTimePickerLimits, startTimePickerLimits } from '@/utils/endTimePicker'
import {
  fromShanghaiDateTimeLocal,
  toShanghaiDateTimeLocal,
} from '@/utils/time'

type ConfirmDialogInstance = InstanceType<typeof ConfirmActionDialog> & {
  request: (options: ConfirmActionOptions) => Promise<boolean>
}

const route = useRoute()
const router = useRouter()
const courses = ref<Course[]>([])
const errorMessage = ref('')
const submitting = ref(false)
const submitKey = ref<string | null>(null)
const loading = ref(true)
const confirmation = ref<ConfirmDialogInstance | null>(null)
const couponId = computed(() =>
  typeof route.params.id === 'string' ? route.params.id : '',
)
const isEditing = computed(() => Boolean(couponId.value))
const templateEnabled = ref(false)
const editable = computed(() => !isEditing.value || !templateEnabled.value)
const form = reactive({
  name: '',
  amount: '',
  startAt: '',
  endAt: '',
  courseIds: [] as string[],
  totalQuantity: 100,
  enabled: false,
})
const startTimeLimits = startTimePickerLimits(() => form.startAt)
const endTimeLimits = endTimePickerLimits(() => form.startAt, () => form.endAt)
watch(() => form.startAt, (start) => {
  if (start && form.endAt && form.endAt <= start) form.endAt = ''
})
watch(form, () => { if (!submitting.value) submitKey.value = null }, { deep: true })
const timeErrors = reactive({ startAt: '', endAt: '' })
const selectedCourses = computed(() =>
  courses.value.filter((course) => form.courseIds.includes(course.id)),
)

onMounted(async () => {
  try {
  courses.value = (await listAllAdminCourses()).filter((course) => course.status === 'published')
  if (couponId.value) {
    const template = await getCouponTemplate(couponId.value)
    if (!template) {
      errorMessage.value = '优惠券不存在'
      loading.value = false
      return
    }
    form.name = template.name
    form.amount = (template.amount / 100).toFixed(2)
    form.startAt = toShanghaiDateTimeLocal(template.startAt)
    form.endAt = toShanghaiDateTimeLocal(template.endAt)
    form.courseIds = [...template.courseIds]
    form.totalQuantity = template.totalQuantity
    templateEnabled.value = template.enabled
  }
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '优惠券读取失败'
  } finally { loading.value = false }
})

const validateTimes = (): boolean => {
  timeErrors.startAt = form.startAt ? '' : '请选择生效时间'
  timeErrors.endAt = form.endAt ? '' : '请选择失效时间'
  if (timeErrors.startAt || timeErrors.endAt) return false

  if (
    new Date(fromShanghaiDateTimeLocal(form.endAt)).getTime() <=
    new Date(fromShanghaiDateTimeLocal(form.startAt)).getTime()
  ) {
    timeErrors.endAt = '失效时间不得早于生效时间'
    return false
  }
  return true
}

const submit = async () => {
  if (submitting.value || !editable.value) return
  submitting.value = true
  errorMessage.value = ''
  if (!validateTimes()) { submitting.value = false; return }
  const confirmed = await confirmation.value?.request({
    title: isEditing.value ? '保存优惠券' : '创建优惠券',
    message: isEditing.value
      ? '确认保存当前优惠券的全部修改吗？'
      : `确认创建优惠券“${form.name.trim()}”吗？`,
    confirmLabel: isEditing.value ? '确认保存' : '确认创建',
  })
  if (!confirmed) { submitting.value = false; return }
  try {
    const input = {
      name: form.name,
      amount: parseMoneyInput(form.amount),
      startAt: fromShanghaiDateTimeLocal(form.startAt),
      endAt: fromShanghaiDateTimeLocal(form.endAt),
      courseIds: form.courseIds,
      totalQuantity: form.totalQuantity,
    }
    if (isEditing.value) await updateCoupon(couponId.value, input)
    else await createCoupon({ ...input, enabled: form.enabled }, submitKey.value ??= crypto.randomUUID())
    submitKey.value = null
    await router.push('/admin/coupons')
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '优惠券创建失败'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <section>
    <header class="admin-page-heading"><div><p>优惠券 / {{ isEditing ? '编辑' : '新建' }}</p><h1>{{ isEditing ? '编辑优惠券' : '创建优惠券' }}</h1><span>一期固定为每位用户限领一张。</span></div><RouterLink to="/admin/coupons">返回列表</RouterLink></header>
    <p v-if="loading" class="form-state" role="status">正在读取优惠券…</p>
    <form v-else class="coupon-form" novalidate @submit.prevent="submit">
      <p v-if="isEditing && templateEnabled" class="readonly-note" role="status">当前优惠券已启用，请先停用后编辑。</p>
      <label for="coupon-name" class="required-field-label">名称</label><input id="coupon-name" v-model="form.name" required maxlength="40" placeholder="例如：新学员立减券" :disabled="!editable || submitting" />
      <label for="coupon-amount" class="required-field-label">固定抵扣金额（元）</label><input id="coupon-amount" v-model="form.amount" required inputmode="decimal" placeholder="20.00" :disabled="!editable || submitting" />
      <div class="field-grid">
        <div>
          <label for="coupon-start" class="required-field-label">生效时间</label>
          <ElDatePicker
            id="coupon-start"
            v-model="form.startAt"
            :disabled-date="startTimeLimits.disabledDate"
            :disabled-hours="startTimeLimits.disabledHours"
            :disabled-minutes="startTimeLimits.disabledMinutes"
            data-coupon-time
            type="datetime"
            format="YYYY-MM-DD HH:mm"
            value-format="YYYY-MM-DDTHH:mm"
            placeholder="请选择时间"
            :prefix-icon="TimePickerClockIcon"
            :teleported="false"
            :class="{ 'is-invalid': Boolean(timeErrors.startAt) }"
            :aria-invalid="Boolean(timeErrors.startAt)"
            aria-describedby="coupon-start-error"
            :disabled="!editable || submitting"
            @change="timeErrors.startAt = ''"
          />
          <p v-if="timeErrors.startAt" id="coupon-start-error" class="field-error">
            {{ timeErrors.startAt }}
          </p>
        </div>
        <div>
          <label for="coupon-end" class="required-field-label">失效时间</label>
          <ElDatePicker
            id="coupon-end"
            v-model="form.endAt"
            :default-value="form.startAt ? new Date(form.startAt) : undefined"
            :disabled-date="endTimeLimits.disabledDate"
            :disabled-hours="endTimeLimits.disabledHours"
            :disabled-minutes="endTimeLimits.disabledMinutes"
            data-coupon-time
            type="datetime"
            format="YYYY-MM-DD HH:mm"
            value-format="YYYY-MM-DDTHH:mm"
            placeholder="请选择时间"
            :prefix-icon="TimePickerClockIcon"
            :teleported="false"
            :class="{ 'is-invalid': Boolean(timeErrors.endAt) }"
            :aria-invalid="Boolean(timeErrors.endAt)"
            aria-describedby="coupon-end-error"
            :disabled="!editable || submitting"
            @change="timeErrors.endAt = ''"
          />
          <p v-if="timeErrors.endAt" id="coupon-end-error" class="field-error">
            {{ timeErrors.endAt }}
          </p>
        </div>
      </div>
      <fieldset :disabled="!editable || submitting"><legend class="required-field-label">适用课程</legend><p v-if="!courses.length">暂无已发布课程，请先发布课程。</p><label v-for="course in courses" :key="course.id" class="course-option"><input v-model="form.courseIds" type="checkbox" :value="course.id" />{{ course.title }}</label></fieldset>
      <div class="selected-courses" data-selected-courses>
        <strong>已选课程</strong>
        <span v-if="!selectedCourses.length">暂未选择</span>
        <ul v-else>
          <li v-for="course in selectedCourses" :key="course.id">{{ course.title }}</li>
        </ul>
      </div>
      <label for="coupon-quantity" class="required-field-label">发放总量</label><input id="coupon-quantity" v-model.number="form.totalQuantity" required type="number" min="1" step="1" placeholder="例如：100" :disabled="!editable || submitting" />
      <label v-if="!isEditing" class="toggle"><input v-model="form.enabled" data-enable-on-create type="checkbox" :disabled="submitting" />创建后立即启用</label>
      <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>
      <button data-save-coupon type="submit" :disabled="submitting || !courses.length || !editable">{{ submitting ? '正在保存…' : isEditing ? '保存优惠券' : '创建优惠券' }}</button>
    </form>
    <ConfirmActionDialog ref="confirmation" />
  </section>
</template>

<style scoped lang="scss">
.admin-page-heading{display:flex;gap:24px;align-items:center;justify-content:space-between;margin-bottom:24px}.admin-page-heading p{margin:0 0 6px;color:var(--zx-blue-600);font-size:12px;font-weight:800}.admin-page-heading h1{margin:0;color:var(--zx-navy-900);font-size:28px}.admin-page-heading span{display:block;margin-top:7px;color:var(--zx-ink-600)}.admin-page-heading>a{color:var(--zx-blue-600);font-weight:700}.coupon-form{display:grid;gap:10px;max-width:760px;padding:28px;border:1px solid var(--zx-border);border-radius:var(--zx-radius-md);background:#fff}.coupon-form>label,.field-grid label,legend{color:var(--zx-navy-900);font-size:12px;font-weight:700}.coupon-form>input:not([type='checkbox']){width:100%;padding:11px;border:1px solid #ccd6e3;border-radius:8px}.coupon-form :disabled{cursor:not-allowed;opacity:.62}.field-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}.field-grid>div{display:grid;gap:8px;align-content:start}.field-grid :deep(.el-date-editor){width:100%}.field-grid :deep(.el-date-editor.is-invalid .el-input__wrapper){box-shadow:0 0 0 1px var(--zx-danger) inset}.field-error{margin:0;color:var(--zx-danger);font-size:12px}fieldset{display:grid;gap:8px;margin:8px 0;padding:16px;border:1px solid var(--zx-border);border-radius:10px}.course-option,.toggle{display:flex;gap:8px;align-items:center}.readonly-note,.form-state{padding:12px 14px;border-radius:9px;color:#965913;background:#fff4df}.selected-courses{padding:14px 16px;border-radius:10px;color:var(--zx-ink-600);background:#f3f7fc}.selected-courses strong{display:block;margin-bottom:6px;color:var(--zx-navy-900)}.selected-courses ul{display:flex;flex-wrap:wrap;gap:6px;margin:0;padding:0;list-style:none}.selected-courses li{padding:5px 9px;border-radius:999px;color:var(--zx-blue-600);background:#e8f1ff;font-size:12px;font-weight:700}.coupon-form button{justify-self:start;padding:11px 20px;border:0;border-radius:8px;color:#fff;background:var(--zx-blue-600);font-weight:700}.coupon-form button:disabled{opacity:.55}.form-error{color:var(--zx-danger)}@media(max-width:700px){.field-grid{grid-template-columns:1fr}}
</style>
