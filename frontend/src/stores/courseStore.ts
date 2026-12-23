import { defineStore } from 'pinia'
import type { CourseSummary } from '@/api/courses'
import type { AdminCourse } from '@/api/admin'
import { ApiError } from '@/api/client'

import {
  addAdminChapter as addAdminChapterRequest,
  createAdminCourse as createAdminCourseRequest,
  deleteAdminChapter as deleteAdminChapterRequest,
  getAdminCourse as getAdminCourseRequest,
  listAdminCourses as listAdminCoursesRequest,
  moveAdminChapter as moveAdminChapterRequest,
  setAdminCourseStatus as statusAdminCourseRequest,
  setAdminCourseType as typeAdminCourseRequest,
  updateAdminCourse as updateAdminCourseRequest,
  listPublishedCoursePage,
  type ChapterInput,
  type CreateCourseInput,
  type UpdateCourseInput,
} from '@/services/courseService'
import type { CourseStatus, CourseType } from '@/types/course'

export const useCourseStore = defineStore('courses', {
  state: () => ({
    courses: [] as AdminCourse[],
    publicCourses: [] as CourseSummary[],
    publicPage: 1,
    publicPageSize: 12,
    publicTotal: 0,
    publicKeyword: '',
    publicRequestId: 0,
    currentCourse: null as AdminCourse | null,
    creating: false,
    createKey: null as string | null,
    loading: false,
    errorMessage: '',
  }),
  actions: {
    async run<T>(operation: () => Promise<T>, captureError = true): Promise<T> {
      // 只有页面级读取才切换 loading；表单变更必须保持组件挂载，
      // 否则校验失败或章节操作会丢失管理员尚未保存的输入。
      if (captureError) {
        this.loading = true
        this.errorMessage = ''
      }
      try {
        return await operation()
      } catch (error) {
        if (captureError) {
          this.errorMessage = error instanceof Error ? error.message : '课程数据读取失败'
        }
        throw error
      } finally {
        if (captureError) this.loading = false
      }
    },
    async loadPublished(page = 1, keyword = ''): Promise<void> {
      const requestId = ++this.publicRequestId
      this.loading = true
      this.errorMessage = ''
      try {
        const result = await listPublishedCoursePage({ page, pageSize: this.publicPageSize, keyword })
        if (requestId !== this.publicRequestId) return
        this.publicCourses = result.items
        this.publicPage = result.page
        this.publicTotal = result.total
        this.publicKeyword = keyword
      } catch (error) {
        if (requestId === this.publicRequestId) this.errorMessage = error instanceof Error ? error.message : '课程数据读取失败'
      } finally {
        if (requestId === this.publicRequestId) this.loading = false
      }
    },
    async loadAll(): Promise<void> {
      this.courses = await this.run(async () => {
        const all: AdminCourse[] = []
        for (let page = 1; ; page += 1) {
          const result = await listAdminCoursesRequest(page)
          all.push(...result.items)
          if (!result.items.length || all.length >= result.total) return all
        }
      })
    },
    async loadCourse(id: string): Promise<AdminCourse | null> {
      const course = await this.run(() => getAdminCourseRequest(id))
      this.currentCourse = course
      return course
    },
    async create(input: CreateCourseInput): Promise<AdminCourse> {
      if (this.creating) throw new Error('正在创建课程')
      this.creating = true
      try {
        this.createKey ??= crypto.randomUUID()
        const course = await createAdminCourseRequest(input, this.createKey)
        this.createKey = null
        this.courses.push(course)
        this.currentCourse = course
        return course
      } finally { this.creating = false }
    },
    async changeStatus(id: string, status: CourseStatus): Promise<AdminCourse> {
      const course = await this.versioned(id, (version) => statusAdminCourseRequest(id, status, version))
      this.replaceCourse(course)
      return course
    },
    async appendChapter(id: string, input: ChapterInput): Promise<AdminCourse> {
      const course = await this.versioned(id, (version) => addAdminChapterRequest(id, input, version))
      this.replaceCourse(course)
      return course
    },
    async changeType(id: string, type: CourseType): Promise<AdminCourse> {
      const course = await this.versioned(id, (version) => typeAdminCourseRequest(id, type, version))
      this.replaceCourse(course)
      return course
    },
    async update(id: string, input: UpdateCourseInput): Promise<AdminCourse> {
      const course = await this.versioned(id, (version) => updateAdminCourseRequest(id, input, version,
        this.currentCourse?.status ?? 'draft'))
      this.replaceCourse(course)
      return course
    },
    async removeChapter(courseId: string, chapterId: string): Promise<AdminCourse> {
      const course = await this.versioned(courseId, (version) => deleteAdminChapterRequest(courseId, chapterId, version))
      this.replaceCourse(course)
      return course
    },
    async reorderChapter(
      courseId: string,
      chapterId: string,
      direction: 'up' | 'down',
    ): Promise<AdminCourse> {
      const course = await this.versioned(courseId, (version) => moveAdminChapterRequest(courseId, chapterId, direction, version))
      this.replaceCourse(course)
      return course
    },
    async versioned(id: string, request: (version: number) => Promise<AdminCourse>): Promise<AdminCourse> {
      const current = this.currentCourse?.id === id ? this.currentCourse : await getAdminCourseRequest(id)
      if (!current.version) throw new Error('缺少课程版本，请重新加载')
      try { return await request(current.version) }
      catch (error) {
        if (error instanceof ApiError && error.status === 409) {
          this.currentCourse = await getAdminCourseRequest(id)
          throw new Error('课程已被其他人修改，已刷新最新内容，请核对后重试', { cause: error })
        }
        throw error
      }
    },
    replaceCourse(course: AdminCourse): void {
      const index = this.courses.findIndex((candidate) => candidate.id === course.id)
      if (index >= 0) this.courses[index] = course
      this.currentCourse = course
    },
  },
})
