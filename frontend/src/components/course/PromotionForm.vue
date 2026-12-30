<script setup lang="ts">
import TimePickerClockIcon from '@/components/common/TimePickerClockIcon.vue'
import type { Course } from '@/types/course'
import type { PromotionType } from '@/types/promotion'
import type { endTimePickerLimits, startTimePickerLimits } from '@/utils/endTimePicker'
import { toShanghaiDateTimeLocal } from '@/utils/time'

const form = defineModel<{
    courseId: string
    title: string
    price: string
    startAt: string
    endAt: string
    targetSize: number
    totalStock: number
}>('form', { required: true })

defineProps<{
  type: PromotionType
  publishedCourses: Course[]
  isEditing: boolean
  saving: boolean
  drawer?: boolean
  startTimeLimits: ReturnType<typeof startTimePickerLimits>
  endTimeLimits: ReturnType<typeof endTimePickerLimits>
}>()

defineEmits<{ submit: []; close: [] }>()

const defaultStartTime = () =>
  new Date(toShanghaiDateTimeLocal(new Date(Math.ceil(Date.now() / 60_000) * 60_000)))

const defaultEndTime = () => {
  const start = form.value.startAt ? new Date(form.value.startAt) : defaultStartTime()
  return new Date(start.getTime() + 24 * 60 * 60_000)
}

const setStartTime = (value: unknown) => {
  if (typeof value !== 'string') {
    form.value.startAt = ''
    return
  }
  const previousDay = form.value.startAt.slice(0, 10)
  const selectedDay = value.slice(0, 10)
  if (previousDay === selectedDay) {
    form.value.startAt = value
    return
  }
  const today = toShanghaiDateTimeLocal(new Date()).slice(0, 10)
  form.value.startAt = selectedDay === today
    ? toShanghaiDateTimeLocal(new Date(Math.ceil(Date.now() / 60_000) * 60_000))
    : `${selectedDay}T00:00`
}
</script>

<template>
  <form class="promotion-form" :class="{ 'is-drawer': drawer }" @submit.prevent="$emit('submit')">
    <label>
      <span class="required-field-label">活动名称</span>
      <input v-model.trim="form.title" required maxlength="100" placeholder="请输入活动名称" />
    </label>
    <label>
      <span class="required-field-label">课程</span>
      <select v-model="form.courseId" :disabled="isEditing" required>
        <option value="" disabled>选择已发布课程</option>
        <option v-for="course in publishedCourses" :key="course.id" :value="course.id">
          {{ course.title }}
        </option>
      </select>
    </label>
    <label>
      <span class="required-field-label">活动价（元）</span>
      <input v-model="form.price" required inputmode="decimal" placeholder="例如 129.00" />
    </label>
    <label v-if="type === 'group-buy'">
      <span class="required-field-label">成团人数</span>
      <input v-model.number="form.targetSize" required type="number" min="2" placeholder="例如：2" />
    </label>
    <label v-else>
      <span class="required-field-label">秒杀库存</span>
      <input v-model.number="form.totalStock" required type="number" min="1" placeholder="例如：20" />
    </label>
    <label for="promotion-start">
      <span class="required-field-label">开始时间</span>
      <ElDatePicker
        id="promotion-start"
        :model-value="form.startAt"
        data-promotion-time
        type="datetime"
        format="YYYY-MM-DD HH:mm"
        value-format="YYYY-MM-DDTHH:mm"
        placeholder="请选择时间"
        :prefix-icon="TimePickerClockIcon"
        :teleported="false"
        :default-value="defaultStartTime()"
        :default-time="defaultStartTime()"
        :disabled-date="startTimeLimits.disabledDate"
        :disabled-hours="startTimeLimits.disabledHours"
        :disabled-minutes="startTimeLimits.disabledMinutes"
        @update:model-value="setStartTime"
      />
    </label>
    <label for="promotion-end">
      <span class="required-field-label">结束时间</span>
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
        :default-value="defaultEndTime()"
        :default-time="defaultEndTime()"
        :disabled-date="endTimeLimits.disabledDate"
        :disabled-hours="endTimeLimits.disabledHours"
        :disabled-minutes="endTimeLimits.disabledMinutes"
      />
    </label>
    <button v-if="drawer" type="button" class="secondary-action" data-close-promotion @click="$emit('close')">取消</button>
    <button class="primary-action" type="submit" :disabled="saving">
      {{ saving ? '正在保存…' : isEditing ? '保存修改' : `创建${type === 'group-buy' ? '拼团活动' : '秒杀活动'}` }}
    </button>
  </form>
</template>

<style scoped lang="scss">
.promotion-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; max-width: 920px; padding: 28px; border: 1px solid #e0e7f0; border-radius: 16px; background: #fff; }
.promotion-form.is-drawer { grid-template-columns: 1fr; padding: 0; border: 0; }
label { display: grid; gap: 7px; color: #44536a; font-size: 13px; font-weight: 700; }
input, select { width: 100%; min-height: 40px; padding: 8px 10px; border: 1px solid #cfd9e6; border-radius: 9px; color: #182c48; background: #fff; font: inherit; font-weight: 400; }
input:focus, select:focus { border-color: #2878ff; outline: 3px solid rgba(40,120,255,.13); }
label :deep(.el-date-editor) { width: 100%; min-height: 40px; }
.secondary-action, .primary-action { min-height: 42px; border-radius: 9px; cursor: pointer; font-weight: 800; }
.secondary-action { border: 1px solid #cfdae8; color: #2878ff; background: #fff; }
.primary-action { border: 0; color: #fff; background: #2878ff; }
.primary-action:disabled { opacity: .55; }
.secondary-action:focus-visible, .primary-action:focus-visible { outline: 3px solid rgba(40,120,255,.25); outline-offset: 2px; }
@media (max-width: 900px) { .promotion-form { grid-template-columns: 1fr; } }
</style>
