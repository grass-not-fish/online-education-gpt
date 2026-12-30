import { apiClient } from './client'
export interface AdminDashboardSummary {
  todayOrderCount: number; todayOrderAmountCents: number; todayRefundedOrderCount: number
  users: number; publishedCourses: number; activeGroupBuys: number; activeSeckills: number; enabledCoupons: number
}
export const getAdminDashboardSummary = async (): Promise<AdminDashboardSummary> =>
  (await apiClient.get<AdminDashboardSummary>('/admin/dashboard/summary')).data
export interface AdminDashboardTrendDay {
  date: string
  userCount: number
  orderCount: number
  orderAmountCents: number
}
export const getAdminDashboardTrends = async (): Promise<AdminDashboardTrendDay[]> =>
  (await apiClient.get<AdminDashboardTrendDay[]>('/admin/dashboard/trends')).data
export * from './adminDomains'
import type { Page } from './dto'
import { fileUrl } from './mappers'
import type { ChapterInput, CreateCourseInput, UpdateCourseInput } from '@/services/courseService'
import type { Course, CourseStatus, CourseType } from '@/types/course'

interface AdminCourseDto {
  id: string; title: string; type: CourseType; coverFileId: string | null; summary: string
  descriptionHtml: string; instructor: string; originalPrice: number; salePrice: number
  status: CourseStatus; createdAt: string; typeLocked: boolean; version: number
  chapters: Array<{ id: string; title: string; order: number; type: CourseType;
    mediaFileId: string | null; contentHtml: string | null }>
}
interface AdminCourseListItemDto extends Omit<AdminCourseDto, 'descriptionHtml' | 'chapters' | 'typeLocked'> {
  chaptersCount: number
}
export type AdminCourse = Course & { version: number; chaptersCount?: number }
const coverId = (cover: string): string | null => cover ? cover.replace(/^\/api\/files\//, '') : null
const payload = (input: CreateCourseInput | UpdateCourseInput) => ({
  title: input.title, type: input.type, coverFileId: coverId(input.cover), summary: input.summary,
  descriptionHtml: input.description, instructor: input.instructor,
  originalPrice: input.originalPrice, salePrice: input.salePrice,
})
const mapCourse = (dto: AdminCourseDto): AdminCourse => ({
  id: dto.id, title: dto.title, type: dto.type, cover: fileUrl(dto.coverFileId),
  summary: dto.summary, description: dto.descriptionHtml, instructor: dto.instructor,
  originalPrice: dto.originalPrice, salePrice: dto.salePrice, status: dto.status,
  enrollmentCount: 0, createdAt: dto.createdAt, typeLocked: dto.typeLocked, version: dto.version,
  chapters: dto.chapters.map((chapter) => ({ id: chapter.id, title: chapter.title,
    order: chapter.order, type: chapter.type,
    ...(chapter.type === 'article' ? { content: chapter.contentHtml ?? '' } : { source: chapter.mediaFileId ?? '' }),
  })) as Course['chapters'],
}) as AdminCourse
const path = (id: string) => `/admin/courses/${encodeURIComponent(id)}`
const headers = (version: number) => ({ 'If-Match': String(version) })
export const listAdminCoursesRequest = async (page = 1): Promise<{ items: AdminCourse[]; total: number }> => {
  const { data } = await apiClient.get<Page<AdminCourseListItemDto>>('/admin/courses', { params: { page, pageSize: 20 } })
  return { total: data.total, items: data.items.map((item) => ({ ...item, cover: fileUrl(item.coverFileId),
    description: '', enrollmentCount: 0, chapters: [], typeLocked: false })) as AdminCourse[] }
}
export const getAdminCourseRequest = async (id: string): Promise<AdminCourse> =>
  mapCourse((await apiClient.get<AdminCourseDto>(path(id))).data)
export const createAdminCourseRequest = async (input: CreateCourseInput, key: string): Promise<AdminCourse> =>
  mapCourse((await apiClient.post<AdminCourseDto>('/admin/courses', payload(input), { headers: { 'Idempotency-Key': key } })).data)
export const updateAdminCourseRequest = async (id: string, input: UpdateCourseInput, version: number,
  status: CourseStatus): Promise<AdminCourse> => {
  const body = payload(input)
  const patch = status === 'downlisted' ? { coverFileId: body.coverFileId, summary: body.summary,
    descriptionHtml: body.descriptionHtml, instructor: body.instructor } : body
  return mapCourse((await apiClient.patch<AdminCourseDto>(path(id), patch, { headers: headers(version) })).data)
}
export const statusAdminCourseRequest = async (id: string, status: CourseStatus, version: number): Promise<AdminCourse> =>
  mapCourse((await apiClient.post<AdminCourseDto>(`${path(id)}/${status === 'published' ? 'publish' : 'offline'}`, undefined, { headers: headers(version) })).data)
export const typeAdminCourseRequest = async (id: string, type: CourseType, version: number): Promise<AdminCourse> =>
  mapCourse((await apiClient.post<AdminCourseDto>(`${path(id)}/type`, { type }, { headers: headers(version) })).data)
export const addAdminChapterRequest = async (id: string, input: ChapterInput, version: number): Promise<AdminCourse> =>
  mapCourse((await apiClient.post<AdminCourseDto>(`${path(id)}/chapters`, { title: input.title, type: input.type,
    ...(input.type === 'article' ? { contentHtml: input.content } : { mediaFileId: input.source }) }, { headers: headers(version) })).data)
export const deleteAdminChapterRequest = async (id: string, chapterId: string, version: number): Promise<AdminCourse> =>
  mapCourse((await apiClient.delete<AdminCourseDto>(`${path(id)}/chapters/${encodeURIComponent(chapterId)}`, { headers: headers(version) })).data)
export const moveAdminChapterRequest = async (id: string, chapterId: string, direction: 'up' | 'down', version: number): Promise<AdminCourse> => {
  await apiClient.post(`${path(id)}/chapters/${encodeURIComponent(chapterId)}/moves`, { direction }, { headers: headers(version) })
  return getAdminCourseRequest(id)
}
