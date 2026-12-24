<script setup lang="ts">
import { computed, ref } from 'vue'

import AutoResizeTextarea from '@/components/common/AutoResizeTextarea.vue'
import RichTextContent from '@/components/editor/RichTextContent.vue'
import RichTextEditor from '@/components/editor/RichTextEditor.vue'
import {
  COURSE_TITLE_MAX_LENGTH,
  type CreateCourseInput,
} from '@/services/courseService'
import type { Course, CourseType } from '@/types/course'
import { adminImageUploadAdapter } from '@/services/imageUploadService'
import { parseMoneyInput, sanitizeMoneyInput } from '@/utils/money'

const props = withDefaults(
  defineProps<{ course?: Course; submitLabel?: string; submitting?: boolean }>(),
  { course: undefined, submitLabel: '保存课程', submitting: false },
)
const emit = defineEmits<{ submit: [input: CreateCourseInput] }>()

const formatMoneyInput = (cents?: number) => {
  if (cents === undefined) return '0'
  return (cents / 100).toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')
}

const title = ref(props.course?.title ?? '')
const type = ref<CourseType>(props.course?.type ?? 'video')
const cover = ref(props.course?.cover ?? '')
const summary = ref(props.course?.summary ?? '')
const description = ref(props.course?.description ?? '')
const instructor = ref(props.course?.instructor ?? '')
const originalPrice = ref(formatMoneyInput(props.course?.originalPrice))
const salePrice = ref(formatMoneyInput(props.course?.salePrice))
const errorMessage = ref('')
const uploadingCover = ref(false)
const uploadCover = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  input.value = ''
  uploadingCover.value = true
  errorMessage.value = ''
  try { cover.value = await adminImageUploadAdapter.upload(file) }
  catch (error) { errorMessage.value = error instanceof Error ? error.message : '封面上传失败' }
  finally { uploadingCover.value = false }
}
const inputSuggestionAttributes = {
  autocomplete: 'off',
  autocorrect: 'off',
  autocapitalize: 'off',
  spellcheck: 'false',
} as const

const isPublished = computed(() => props.course?.status === 'published')
const isDownlisted = computed(() => props.course?.status === 'downlisted')
const lockCommercialFields = computed(() => isPublished.value || isDownlisted.value)
const hasLockedType = computed(() =>
  Boolean(props.course && (props.course.typeLocked ?? props.course.chapters.length > 0)),
)
const lockType = computed(
  () => lockCommercialFields.value || hasLockedType.value,
)

const handleMoneyInput = (event: Event, target: 'original' | 'sale') => {
  const input = event.target as HTMLInputElement
  const value = sanitizeMoneyInput(input.value)
  if (target === 'original') originalPrice.value = value
  else salePrice.value = value
  input.value = value
}

const submit = () => {
  if (props.submitting || uploadingCover.value) return
  errorMessage.value = ''
  try {
    emit('submit', {
      type: type.value,
      title: title.value,
      cover: cover.value,
      summary: summary.value,
      description: description.value,
      instructor: instructor.value,
      originalPrice: parseMoneyInput(originalPrice.value),
      salePrice: parseMoneyInput(salePrice.value),
    })
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '请检查课程信息'
  }
}
</script>

<template>
  <form class="course-editor" autocomplete="off" @submit.prevent="submit">
    <div class="form-field form-field--wide">
      <div class="field-heading"><label for="course-title" class="required-field-label">课程名称</label><span>建议不超过 40 字</span></div>
      <input id="course-title" v-model="title" v-bind="inputSuggestionAttributes" required :maxlength="COURSE_TITLE_MAX_LENGTH" placeholder="例如：TypeScript 系统入门" :disabled="lockCommercialFields" />
    </div>
    <div class="form-field">
      <label for="course-type" class="required-field-label">课程类型</label>
      <select id="course-type" v-model="type" required :disabled="lockType"><option value="video">视频</option><option value="audio">音频</option><option v-if="props.course?.type === 'article'" value="article">图文（已有课程）</option></select>
      <small v-if="hasLockedType">保存首个章节后，课程类型已锁定</small>
    </div>
    <div class="form-field"><label for="course-instructor" class="required-field-label">讲师</label><input id="course-instructor" v-model="instructor" v-bind="inputSuggestionAttributes" required maxlength="40" placeholder="请输入讲师姓名" :disabled="isPublished" /></div>
    <div class="form-field"><label for="course-original-price" class="required-field-label">原价（元）</label><input id="course-original-price" :value="originalPrice" v-bind="inputSuggestionAttributes" type="text" inputmode="decimal" placeholder="例如：299.00" required :disabled="lockCommercialFields" @input="handleMoneyInput($event, 'original')" /></div>
    <div class="form-field"><label for="course-sale-price" class="required-field-label">售价（元）</label><input id="course-sale-price" :value="salePrice" v-bind="inputSuggestionAttributes" type="text" inputmode="decimal" placeholder="例如：199.00" required :disabled="lockCommercialFields" @input="handleMoneyInput($event, 'sale')" /></div>
    <div class="form-field form-field--wide"><label for="course-summary">课程简介</label><AutoResizeTextarea id="course-summary" v-model="summary" v-bind="inputSuggestionAttributes" maxlength="160" placeholder="用一句话介绍课程价值（可选）" :disabled="isPublished" /></div>
    <div class="form-field form-field--wide">
      <label>详细介绍（可选）</label>
      <RichTextContent v-if="isPublished" :html="description" class="readonly-content" />
      <RichTextEditor v-else v-model="description" />
    </div>
    <div class="form-field form-field--wide">
      <span class="field-label">课程封面（可选）</span>
      <label class="cover-picker" :class="{ 'is-disabled': isPublished || uploadingCover }" data-cover-picker>
        <img v-if="cover" :src="cover" alt="课程封面预览" />
        <span v-else class="cover-picker__empty">
          <span aria-hidden="true">＋</span>
          {{ isPublished ? '暂无封面' : '点击选择封面' }}
        </span>
        <span v-if="cover && !isPublished" class="cover-picker__change">点击更换封面</span>
        <input id="course-cover" class="cover-picker__input" type="file" accept="image/png,image/jpeg,image/webp" :aria-label="cover ? '更换课程封面' : '选择课程封面'" :disabled="isPublished || uploadingCover" @change="uploadCover" />
      </label>
      <small v-if="uploadingCover" role="status">正在上传封面…</small>
      <small v-else-if="!isPublished">点击封面选择图片。支持 PNG、JPEG、WebP，最大 2 MB。</small>
    </div>
    <p v-if="isDownlisted" class="form-note form-field--wide">已下架课程可修改讲师、简介、详细介绍和封面；名称、类型与价格已锁定。</p>
    <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>
    <div v-if="!isPublished" class="course-editor__actions form-field--wide"><RouterLink to="/admin/courses">取消</RouterLink><button type="submit" :disabled="submitting || uploadingCover">{{ submitting ? '提交中…' : submitLabel }}</button></div>
  </form>
</template>

<style scoped lang="scss">
.course-editor { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; padding: 26px; border: 1px solid var(--zx-border); border-radius: var(--zx-radius-md); background: #fff; }
.form-field { display: grid; gap: 8px; align-content: start; }
.form-field--wide { grid-column: 1 / -1; }
.field-heading { display: flex; align-items: center; justify-content: space-between; }
.field-heading span, small { color: var(--zx-ink-600); font-size: 11px; }
label, .field-label { color: var(--zx-navy-900); font-size: 13px; font-weight: 700; }
input, select, :deep(textarea) { width: 100%; padding: 11px 12px; border: 1px solid #ccd6e3; border-radius: 9px; color: var(--zx-ink-900); background: #fff; }
input:disabled, select:disabled, :deep(textarea:disabled) { color: #6d7c8f; background: #f1f4f8; cursor: not-allowed; }
.cover-picker { position: relative; display: grid; width: 200px; max-width: 100%; height: 200px; place-items: center; overflow: hidden; border: 1px dashed #9db3d0; border-radius: 12px; background: #f4f8fd; cursor: pointer; }
.cover-picker:hover:not(.is-disabled), .cover-picker:focus-within { border-color: var(--zx-blue-600); outline: 2px solid var(--zx-blue-600); outline-offset: 2px; }
.cover-picker.is-disabled { cursor: default; }
.cover-picker img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
.cover-picker__empty { display: grid; gap: 8px; justify-items: center; color: var(--zx-ink-600); font-size: 14px; }
.cover-picker__empty > span { color: var(--zx-blue-600); font-size: 32px; line-height: 1; }
.cover-picker__change { position: absolute; right: 0; bottom: 0; left: 0; padding: 10px; color: #fff; background: rgba(9, 31, 61, .78); text-align: center; }
.cover-picker .cover-picker__input { position: absolute; width: 1px; height: 1px; padding: 0; border: 0; opacity: 0; }
.readonly-content { min-height: 110px; padding: 16px; border: 1px solid var(--zx-border); border-radius: 9px; background: #f8fafc; }
.form-note { margin: 0; padding: 11px 13px; border-radius: 8px; color: #7b5a22; background: #fff8e8; font-size: 12px; }
.form-error { grid-column: 1 / -1; margin: 0; color: var(--zx-danger); }
.course-editor__actions { display: flex; gap: 12px; justify-content: flex-end; }
.course-editor__actions a, .course-editor__actions button { padding: 10px 18px; border: 1px solid var(--zx-border); border-radius: 9px; font-weight: 700; }
.course-editor__actions button { border-color: var(--zx-blue-600); color: #fff; background: var(--zx-blue-600); }
@media (max-width: 760px) { .course-editor { grid-template-columns: 1fr; } }
</style>
