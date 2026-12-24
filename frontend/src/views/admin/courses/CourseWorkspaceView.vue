<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import ConfirmActionDialog, {
  type ConfirmActionOptions,
} from '@/components/common/ConfirmActionDialog.vue'
import CourseEditor from '@/components/course/CourseEditor.vue'
import RichTextEditor from '@/components/editor/RichTextEditor.vue'
import { uploadAdminMedia } from '@/services/imageUploadService'
import {
  CHAPTER_TITLE_MAX_LENGTH,
  type ChapterInput,
  type CreateCourseInput,
  type UpdateCourseInput,
} from '@/services/courseService'
import { useCourseStore } from '@/stores/courseStore'
import type { CourseStatus } from '@/types/course'

type ConfirmDialogInstance = InstanceType<typeof ConfirmActionDialog> & {
  request: (options: ConfirmActionOptions) => Promise<boolean>
}

const route = useRoute()
const router = useRouter()
const courseStore = useCourseStore()
const confirmation = ref<ConfirmDialogInstance | null>(null)
const chapterTitle = ref('')
const chapterContent = ref('')
const chapterMediaInput = ref<HTMLInputElement | null>(null)
const uploadingMedia = ref(false)
const uploadMedia = async (event: Event) => {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  uploadingMedia.value = true
  actionError.value = ''
  try { chapterContent.value = await uploadAdminMedia(file) }
  catch (error) { actionError.value = error instanceof Error ? error.message : '媒体上传失败' }
  finally { uploadingMedia.value = false }
}
const actionError = ref('')
const actionSuccess = ref('')
const actionPending = ref(false)
const course = computed(() => courseStore.currentCourse)
const routeCourseId = computed(() => {
  const id = route.params.id
  return typeof id === 'string' ? id : ''
})
const isChapterStep = computed(
  () => Boolean(course.value) && route.query.step === 'chapters',
)
const typeLabels = { video: '视频', audio: '音频', article: '图文' } as const
const inputSuggestionAttributes = {
  autocomplete: 'off',
  autocorrect: 'off',
  autocapitalize: 'off',
  spellcheck: 'false',
} as const

const loadRouteCourse = async (id: string) => {
  if (!id || courseStore.currentCourse?.id === id) return
  await courseStore.loadCourse(id).catch(() => undefined)
}

onMounted(() => {
  if (!routeCourseId.value) courseStore.currentCourse = null
  else void loadRouteCourse(routeCourseId.value)
})

watch(routeCourseId, (id) => {
  if (id) {
    void loadRouteCourse(id)
    return
  }
  courseStore.currentCourse = null
  chapterTitle.value = ''
  chapterContent.value = ''
  resetFeedback()
})

const resetFeedback = () => {
  actionError.value = ''
  actionSuccess.value = ''
}

const confirm = async (options: ConfirmActionOptions) =>
  confirmation.value?.request(options) ?? false

const runConfirmed = async (
  options: ConfirmActionOptions,
  operation: () => Promise<void>,
) => {
  if (actionPending.value || !(await confirm(options))) return
  actionPending.value = true
  resetFeedback()
  try {
    await operation()
  } finally {
    actionPending.value = false
  }
}

const changeStatus = async (status: CourseStatus) => {
  if (!course.value) return
  const publishing = status === 'published'
  await runConfirmed(
    {
      title: publishing ? '发布课程' : '下架课程',
      message: publishing
        ? '发布后，符合条件的用户可在课程列表中看到这门课程。'
        : '下架后将停止新的课程报名，已购买用户仍可继续学习。',
      confirmLabel: publishing ? '确认发布' : '确认下架',
      tone: publishing ? 'primary' : 'danger',
    },
    async () => {
      try {
        await courseStore.changeStatus(course.value!.id, status)
        actionSuccess.value = publishing ? '课程已发布' : '课程已下架'
      } catch (error) {
        actionError.value = error instanceof Error ? error.message : '状态更新失败'
      }
    },
  )
}

const saveBasicInfo = async (input: CreateCourseInput | UpdateCourseInput) => {
  const creating = !course.value
  await runConfirmed(
    {
      title: creating ? '创建课程' : '保存课程',
      message: creating
        ? '确认保存课程基本信息，并继续在当前页面添加章节吗？'
        : '确认保存当前课程基本信息吗？',
      confirmLabel: creating ? '确认创建' : '确认保存',
    },
    async () => {
      try {
        if (creating) {
          const created = await courseStore.create(input)
          courseStore.replaceCourse(created)
          actionSuccess.value = '课程基本信息已保存，现在可以添加章节'
          await router.replace({
            name: 'admin-course-detail',
            params: { id: created.id },
            query: { step: 'chapters' },
          })
        } else {
          const courseId = course.value!.id
          await courseStore.update(courseId, input)
          actionSuccess.value = '课程基本信息已保存'
          await router.push({
            name: 'admin-course-detail',
            params: { id: courseId },
            query: { step: 'chapters' },
          })
        }
      } catch (error) {
        actionError.value = error instanceof Error ? error.message : '课程保存失败'
      }
    },
  )
}

const buildChapterInput = (): ChapterInput => {
  if (course.value?.type === 'article') {
    return { type: 'article', title: chapterTitle.value, content: chapterContent.value }
  }
  if (course.value?.type === 'audio') {
    return { type: 'audio', title: chapterTitle.value, source: chapterContent.value }
  }
  return { type: 'video', title: chapterTitle.value, source: chapterContent.value }
}

const saveChapter = async () => {
  if (!course.value || uploadingMedia.value || actionPending.value) return
  await runConfirmed(
    {
      title: '保存章节',
      message: '确认将当前章节添加到课程目录吗？',
      confirmLabel: '确认保存',
    },
    async () => {
      try {
        await courseStore.appendChapter(course.value!.id, buildChapterInput())
        chapterTitle.value = ''
        chapterContent.value = ''
        if (chapterMediaInput.value) chapterMediaInput.value.value = ''
        actionSuccess.value = '章节已保存'
      } catch (error) {
        actionError.value = error instanceof Error ? error.message : '章节保存失败'
      }
    },
  )
}

const removeChapter = async (chapterId: string) => {
  if (!course.value) return
  await runConfirmed(
    {
      title: '删除章节',
      message: '删除后无法恢复，确认删除这个章节吗？',
      confirmLabel: '确认删除',
      tone: 'danger',
    },
    async () => {
      try {
        await courseStore.removeChapter(course.value!.id, chapterId)
        actionSuccess.value = '章节已删除'
      } catch (error) {
        actionError.value = error instanceof Error ? error.message : '章节删除失败'
      }
    },
  )
}

const moveChapter = async (chapterId: string, direction: 'up' | 'down') => {
  if (!course.value || actionPending.value) return
  resetFeedback()
  try {
    await courseStore.reorderChapter(course.value.id, chapterId, direction)
  } catch (error) {
    actionError.value = error instanceof Error ? error.message : '章节排序失败'
  }
}

const goToBasicInfo = async () => {
  if (!course.value) return
  await router.push({ name: 'admin-course-detail', params: { id: course.value.id } })
}

const goToChapters = async () => {
  if (!course.value) return
  await router.push({
    name: 'admin-course-detail',
    params: { id: course.value.id },
    query: { step: 'chapters' },
  })
}
</script>

<template>
  <section>
    <p v-if="routeCourseId && courseStore.loading" class="admin-state" role="status">
      正在读取课程…
    </p>
    <p
      v-else-if="routeCourseId && courseStore.errorMessage"
      class="admin-state admin-state--error"
      role="alert"
    >
      {{ courseStore.errorMessage }}
    </p>
    <div v-else-if="course || !routeCourseId" class="admin-course-detail">
      <header class="detail-heading">
        <div>
          <p>课程管理 / {{ course ? (isChapterStep ? '章节' : '详情') : '新建' }}</p>
          <h1>{{ course?.title ?? '创建课程' }}</h1>
          <span>{{ course?.summary ?? '填写并保存课程基本信息后，继续添加章节。' }}</span>
        </div>
        <RouterLink to="/admin/courses">返回列表</RouterLink>
      </header>

      <div v-if="course" class="status-actions">
        <button
          v-if="isChapterStep"
          data-previous-step
          class="secondary"
          type="button"
          @click="goToBasicInfo"
        >
          上一步：基本信息
        </button>
        <button
          v-if="isChapterStep && course.status !== 'published'"
          type="button"
          :disabled="actionPending"
          @click="changeStatus('published')"
        >
          发布课程
        </button>
        <button
          v-if="isChapterStep && course.status === 'published'"
          class="secondary"
          type="button"
          :disabled="actionPending"
          @click="changeStatus('downlisted')"
        >
          下架课程
        </button>
        <button
          v-if="!isChapterStep"
          data-next-step
          type="button"
          @click="goToChapters"
        >
          下一步：章节信息
        </button>
      </div>

      <p v-if="actionError" class="admin-error" role="alert">{{ actionError }}</p>
      <p v-if="actionSuccess" class="admin-success" role="status">{{ actionSuccess }}</p>

      <section v-if="!isChapterStep" class="basic-info">
        <div class="section-heading">
          <div><p>课程设置</p><h2>基本信息</h2></div>
        </div>
        <CourseEditor
          :key="course ? `${course.id}-${course.version}-${course.status}-${course.type}` : 'new-course'"
          :course="course ?? undefined"
          :submit-label="course ? '保存课程' : '保存基本信息'"
          :submitting="actionPending"
          @submit="saveBasicInfo"
        />
      </section>

      <section v-if="course && isChapterStep" class="chapter-admin">
        <div class="chapter-admin__list">
          <div class="section-heading">
            <div><p>课程章节</p><h2>内容目录</h2></div>
            <span>{{ course.chapters.length }} 节</span>
          </div>
          <ol v-if="course.chapters.length">
            <li v-for="(chapter, index) in course.chapters" :key="chapter.id">
              <b>{{ String(chapter.order).padStart(2, '0') }}</b>
              <span>{{ chapter.title }}</span>
              <div v-if="course.status !== 'published'" class="chapter-actions">
                <button
                  type="button"
                  data-move-chapter-up
                  :disabled="actionPending || index === 0"
                  aria-label="上移章节"
                  @click="moveChapter(chapter.id, 'up')"
                >上移</button>
                <button
                  type="button"
                  data-move-chapter-down
                  :disabled="actionPending || index === course.chapters.length - 1"
                  aria-label="下移章节"
                  @click="moveChapter(chapter.id, 'down')"
                >下移</button>
                <button
                  type="button"
                  data-delete-chapter
                  class="danger"
                  :disabled="actionPending"
                  aria-label="删除章节"
                  @click="removeChapter(chapter.id)"
                >删除</button>
              </div>
            </li>
          </ol>
          <p v-else class="empty-note">还没有章节，请保存首个章节。</p>
        </div>

        <form
          v-if="course.status !== 'published'"
          class="chapter-form"
          autocomplete="off"
          @submit.prevent="saveChapter"
        >
          <p>新增章节</p>
          <h2>{{ typeLabels[course.type] }}内容</h2>
          <div
            :data-course-type-locked="String(course.chapters.length > 0)"
            class="type-lock"
          >
            <strong>{{ typeLabels[course.type] }}课程</strong>
            <span>{{ course.chapters.length ? '保存首个章节后，课程类型已锁定' : '首个章节保存后将锁定此类型' }}</span>
          </div>
          <div class="field-heading">
            <label for="chapter-title" class="required-field-label">章节名称</label><span>建议不超过 60 字</span>
          </div>
          <input
            id="chapter-title"
            v-model="chapterTitle"
            v-bind="inputSuggestionAttributes"
            required
            :maxlength="CHAPTER_TITLE_MAX_LENGTH"
            placeholder="请输入章节名称"
            :disabled="actionPending"
          />
          <label class="required-field-label" :for="course.type === 'article' ? undefined : 'chapter-content'">
            {{ course.type === 'article' ? '图文内容' : '章节媒体' }}
          </label>
          <RichTextEditor v-if="course.type === 'article'" v-model="chapterContent" />
          <template v-else>
            <input id="chapter-content" ref="chapterMediaInput" type="file" :accept="course.type === 'video' ? 'video/*' : 'audio/*'" :disabled="actionPending || uploadingMedia" @change="uploadMedia" />
            <small v-if="uploadingMedia">正在上传媒体…</small>
            <small v-else-if="chapterContent">媒体文件已上传</small>
          </template>
          <button type="submit" :disabled="actionPending || uploadingMedia || (course.type !== 'article' && !chapterContent)">{{ actionPending ? '提交中…' : '保存章节' }}</button>
        </form>
        <div v-else data-course-type-locked="true" class="published-note">
          已发布课程不能维护章节，请先下架。
        </div>
      </section>
    </div>
    <p v-else class="admin-state">课程不存在。</p>

    <ConfirmActionDialog ref="confirmation" />
  </section>
</template>

<style scoped lang="scss">
.detail-heading { display: flex; gap: 24px; align-items: center; justify-content: space-between; margin-bottom: 18px; }
.detail-heading p, .section-heading p, .chapter-form > p { margin: 0 0 6px; color: var(--zx-blue-600); font-size: 12px; font-weight: 800; }
.detail-heading h1, .section-heading h2, .chapter-form h2 { margin: 0; color: var(--zx-navy-900); }
.detail-heading h1 { font-size: 28px; }
.detail-heading span { display: block; margin-top: 7px; color: var(--zx-ink-600); }
.detail-heading > a { color: var(--zx-blue-600); font-weight: 700; }
.status-actions { display: flex; gap: 10px; justify-content: flex-end; margin-bottom: 18px; }
.status-actions button, .chapter-form > button { padding: 10px 16px; border: 1px solid var(--zx-blue-600); border-radius: 8px; color: #fff; background: var(--zx-blue-600); font-weight: 700; }
.status-actions .secondary { color: #9a5b13; border-color: #e8c58f; background: #fff8ed; }
.status-actions button:disabled, .chapter-form > button:disabled { cursor: not-allowed; opacity: .55; }
.basic-info { margin-top: 18px; }
.basic-info > .section-heading { margin-bottom: 12px; }
.chapter-admin { display: grid; grid-template-columns: minmax(0, 1fr) 420px; gap: 22px; margin-top: 22px; }
.chapter-admin__list, .chapter-form, .published-note { padding: 24px; border: 1px solid var(--zx-border); border-radius: var(--zx-radius-md); background: #fff; }
.section-heading { display: flex; align-items: end; justify-content: space-between; }
.section-heading > span { color: var(--zx-ink-600); font-size: 12px; }
.chapter-admin ol { display: grid; gap: 9px; margin: 22px 0 0; padding: 0; list-style: none; }
.chapter-admin li { display: flex; gap: 14px; align-items: center; padding: 13px; border-radius: 8px; background: #f5f8fc; }
.chapter-admin li b { color: var(--zx-blue-600); }
.chapter-admin li > span { min-width: 0; flex: 1; }
.chapter-actions { display: flex; gap: 6px; }
.chapter-actions button { padding: 5px 8px; border: 1px solid #cbd6e4; border-radius: 6px; color: var(--zx-ink-600); background: #fff; font-size: 11px; }
.chapter-actions button:disabled { opacity: .45; }
.chapter-actions .danger { color: var(--zx-danger); }
.empty-note { margin-top: 22px; padding: 24px; border: 1px dashed var(--zx-border); color: var(--zx-ink-600); text-align: center; }
.chapter-form { display: grid; gap: 10px; align-content: start; }
.type-lock { display: grid; gap: 4px; margin: 8px 0; padding: 12px; border-radius: 8px; color: #4e6179; background: #eef4fb; }
.type-lock span { font-size: 11px; }
.field-heading { display: flex; align-items: center; justify-content: space-between; margin-top: 6px; }
.field-heading span { color: var(--zx-ink-600); font-size: 11px; }
.chapter-form label { color: var(--zx-navy-900); font-size: 12px; font-weight: 700; }
.chapter-form input { width: 100%; padding: 10px; border: 1px solid #ccd6e3; border-radius: 8px; }
.published-note { color: var(--zx-ink-600); }
.admin-state { padding: 40px; border: 1px dashed var(--zx-border); border-radius: var(--zx-radius-md); text-align: center; background: #fff; }
.admin-state--error, .admin-error { color: var(--zx-danger); }
.admin-error, .admin-success { padding: 12px 15px; border-radius: 8px; }
.admin-error { background: #fff1f1; }
.admin-success { color: #14734b; background: #eaf8f1; }
@media (max-width: 1180px) { .chapter-admin { grid-template-columns: 1fr; } }
</style>
