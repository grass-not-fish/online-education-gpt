import { apiClient } from './client'
import type { CourseDetailDto, CourseSummaryDto, FeaturedCourseDto, Page } from './dto'
import { mapCourseSummary } from './mappers'

export interface CoursePreview {
  id: string
  title: string
  type: 'video' | 'audio' | 'article'
  originalPrice: number
  salePrice: number
  createdAt: string
  cover?: string
  summary?: string
  instructor?: string
}

export type CourseSummary = ReturnType<typeof mapCourseSummary>
export interface PublicCourseDetail extends CourseSummary {
  description: string
  chapters: Array<{ id: string; title: string; order: number }>
  entitlement: CourseDetailDto['entitlement']
}

export const listFeatured = async (): Promise<CoursePreview[]> =>
  (await apiClient.get<FeaturedCourseDto[]>('/home/featured')).data.map((item) => ({
    id: item.id, title: item.title, type: item.type,
    originalPrice: item.originalPrice, salePrice: item.salePrice, createdAt: item.createdAt,
  }))

export const listPublicCourses = async (query: { page: number; pageSize: number; keyword?: string }): Promise<Page<CourseSummary>> => {
  const keyword = query.keyword?.trim()
  const { data } = await apiClient.get<Page<CourseSummaryDto>>('/courses', {
    params: { page: query.page, pageSize: query.pageSize, ...(keyword ? { keyword } : {}) },
  })
  return { ...data, items: data.items.map(mapCourseSummary) }
}

export const getPublicCourse = async (id: string): Promise<PublicCourseDetail> => {
  const { data } = await apiClient.get<CourseDetailDto>(`/courses/${encodeURIComponent(id)}`)
  return {
    ...mapCourseSummary(data),
    description: data.descriptionHtml,
    chapters: data.chapters.map(({ id: chapterId, title, order }) => ({ id: chapterId, title, order })),
    entitlement: data.entitlement,
  }
}
