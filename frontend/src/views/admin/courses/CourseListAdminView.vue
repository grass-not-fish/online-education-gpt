<script setup lang="ts">
import { onMounted, ref } from 'vue'

import EmptyState from '@/components/admin/EmptyState.vue'
import StatusTag from '@/components/admin/StatusTag.vue'
import ConfirmActionDialog from '@/components/common/ConfirmActionDialog.vue'
import { useCourseStore } from '@/stores/courseStore'
import type { CourseStatus } from '@/types/course'

const courseStore = useCourseStore()
const confirmation = ref<InstanceType<typeof ConfirmActionDialog> | null>(null)
const pendingCourseId = ref<string | null>(null)
const actionError = ref('')
const actionSuccess = ref('')
const statusLabels: Record<CourseStatus, string> = {
  draft: '草稿',
  published: '已发布',
  downlisted: '已下架',
}
const statusTones: Record<CourseStatus, 'neutral' | 'success' | 'warning'> = {
  draft: 'neutral',
  published: 'success',
  downlisted: 'warning',
}

const changeStatus = async (course: { id: string; title: string; status: CourseStatus }) => {
  if (pendingCourseId.value) return
  const publishing = course.status !== 'published'
  const confirmed = await confirmation.value?.request({
    title: publishing ? '发布课程' : '下架课程',
    message: publishing
      ? `确认发布“${course.title}”吗？发布后用户可以看到这门课程。`
      : `确认下架“${course.title}”吗？下架后将停止新的课程报名，已购买用户仍可继续学习。`,
    confirmLabel: publishing ? '确认发布' : '确认下架',
    tone: publishing ? 'primary' : 'danger',
  })
  if (!confirmed) return
  pendingCourseId.value = course.id
  actionError.value = ''
  actionSuccess.value = ''
  try {
    await courseStore.changeStatus(course.id, publishing ? 'published' : 'downlisted')
    actionSuccess.value = publishing ? '课程已发布' : '课程已下架'
  } catch (error) {
    actionError.value = error instanceof Error ? error.message : '课程状态更新失败'
  } finally {
    pendingCourseId.value = null
  }
}

onMounted(() => {
  void courseStore.loadAll().catch(() => undefined)
})
</script>

<template>
  <section class="admin-course-page">
    <header class="admin-page-heading">
      <div><p>课程管理</p><h1>课程列表</h1><span>维护课程内容、章节与发布状态。</span></div>
      <RouterLink to="/admin/courses/create">创建课程</RouterLink>
    </header>

    <p v-if="actionError" class="admin-action-error" role="alert">{{ actionError }}</p>
    <p v-if="actionSuccess" class="admin-action-success" role="status">{{ actionSuccess }}</p>
    <p v-if="courseStore.loading" class="admin-state" role="status">正在读取课程…</p>
    <p v-else-if="courseStore.errorMessage" class="admin-state admin-state--error" role="alert">{{ courseStore.errorMessage }}</p>
    <div v-else-if="courseStore.courses.length" class="admin-table-wrap">
      <table>
        <thead><tr><th>课程名称</th><th>讲师</th><th>售价</th><th>状态</th><th>操作</th></tr></thead>
        <tbody>
          <tr v-for="course in courseStore.courses" :key="course.id">
            <td><strong>{{ course.title }}</strong><small>{{ course.chaptersCount ?? course.chapters.length }} 个章节</small></td>
            <td>{{ course.instructor }}</td>
            <td>¥{{ (course.salePrice / 100).toFixed(2) }}</td>
            <td><StatusTag :label="statusLabels[course.status]" :tone="statusTones[course.status]" /></td>
            <td>
              <div class="course-row-actions">
                <RouterLink :to="`/admin/courses/${course.id}`">查看与管理</RouterLink>
                <button
                  data-course-status-action
                  type="button"
                  :disabled="pendingCourseId !== null"
                  @click="changeStatus(course)"
                >{{ pendingCourseId === course.id ? '处理中…' : course.status === 'published' ? '下架' : '发布' }}</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <EmptyState
      v-else
      title="还没有课程。"
      description="先创建课程基本信息，再继续维护章节。"
      action-label="创建第一门课程"
      to="/admin/courses/create"
    />
    <ConfirmActionDialog ref="confirmation" />
  </section>
</template>

<style scoped lang="scss">
.admin-page-heading { display: flex; gap: 24px; align-items: center; justify-content: space-between; margin-bottom: 24px; }
.admin-page-heading p { margin: 0 0 6px; color: var(--zx-blue-600); font-size: 12px; font-weight: 800; }
.admin-page-heading h1 { margin: 0; color: var(--zx-navy-900); font-size: 28px; }
.admin-page-heading span { display: block; margin-top: 7px; color: var(--zx-ink-600); }
.admin-page-heading > a { padding: 11px 18px; border-radius: 9px; color: #fff; background: var(--zx-blue-600); font-weight: 700; }
.admin-table-wrap { overflow-x: auto; border: 1px solid var(--zx-border); border-radius: var(--zx-radius-md); background: #fff; }
table { width: 100%; min-width: 780px; border-collapse: collapse; }
th, td { padding: 15px 18px; border-bottom: 1px solid var(--zx-border); text-align: left; }
th { color: var(--zx-ink-600); background: #f7f9fc; font-size: 12px; }
td { font-size: 13px; }
td strong, td small { display: block; }
td small { margin-top: 4px; color: var(--zx-ink-600); }
.course-row-actions { display: flex; gap: 12px; align-items: center; white-space: nowrap; }
.course-row-actions a, .course-row-actions button { color: var(--zx-blue-600); font: inherit; font-weight: 700; }
.course-row-actions button { padding: 0; border: 0; background: none; cursor: pointer; }
.course-row-actions button:disabled { cursor: not-allowed; opacity: .55; }
.course-row-actions button:focus-visible { outline: 2px solid var(--zx-blue-600); outline-offset: 2px; }
.admin-action-error { color: var(--zx-danger); }
.admin-action-success { color: var(--zx-success); }
.admin-state { padding: 40px; border: 1px dashed var(--zx-border); border-radius: var(--zx-radius-md); color: var(--zx-ink-600); text-align: center; background: #fff; }
.admin-state--error { color: var(--zx-danger); }
</style>
