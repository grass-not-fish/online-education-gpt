import { getPublicCourse, listPublicCourses } from '@/api/courses'
import { addAdminChapterRequest, createAdminCourseRequest, deleteAdminChapterRequest, getAdminCourseRequest, listAdminCoursesRequest, moveAdminChapterRequest, statusAdminCourseRequest, typeAdminCourseRequest, updateAdminCourseRequest } from '@/api/admin'
import type { Course, CourseType } from '@/types/course'
export const COURSE_TITLE_MAX_LENGTH = 40
export const listPublishedCoursePage = listPublicCourses
export const getPublishedCourse = getPublicCourse
export const CHAPTER_TITLE_MAX_LENGTH = 60
export const listAdminCourses = listAdminCoursesRequest
export const listAllAdminCourses = async (): Promise<Course[]> => {
  const items: Course[] = []
  for (let page = 1; ; page += 1) {
    const result = await listAdminCoursesRequest(page)
    items.push(...result.items)
    if (items.length >= result.total || result.items.length === 0) return items
  }
}
export const getAdminCourse = getAdminCourseRequest
export const createAdminCourse = createAdminCourseRequest
export const updateAdminCourse = updateAdminCourseRequest
export const setAdminCourseStatus = statusAdminCourseRequest
export const setAdminCourseType = typeAdminCourseRequest
export const addAdminChapter = addAdminChapterRequest
export const deleteAdminChapter = deleteAdminChapterRequest
export const moveAdminChapter = moveAdminChapterRequest

export interface CreateCourseInput {
  type: CourseType
  title: string
  cover: string
  summary: string
  description: string
  instructor: string
  originalPrice: number
  salePrice: number
}

export type UpdateCourseInput = CreateCourseInput

export type ChapterInput =
  | { type: 'video'; title: string; source: string }
  | { type: 'audio'; title: string; source: string }
  | { type: 'article'; title: string; content: string }

