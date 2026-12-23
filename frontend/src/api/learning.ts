import { apiClient } from './client'
import type { CourseSummaryDto, Page } from './dto'
import { mapCourseSummary } from './mappers'

export interface ChapterContentDto {
  id: string
  title: string
  type: 'video' | 'audio' | 'article'
  contentHtml: string | null
  mediaFileId: string | null
}

export interface LearningRecordDto {
  id: string
  courseId: string
  course: CourseSummaryDto
  visitedChapterIds: string[]
  lastChapterId: string | null
  lastVisitedAt: string
  completed: boolean
  progress: { visited: number; total: number; percent: number }
}

export type LearningRecord = Omit<LearningRecordDto, 'course'> & {
  course: ReturnType<typeof mapCourseSummary>
}

const chapterPath = (courseId: string, chapterId: string): string =>
  `/courses/${encodeURIComponent(courseId)}/chapters/${encodeURIComponent(chapterId)}`

export const readChapter = async (courseId: string, chapterId: string): Promise<ChapterContentDto> =>
  (await apiClient.get<ChapterContentDto>(chapterPath(courseId, chapterId))).data

export const readChapterMedia = async (courseId: string, chapterId: string): Promise<Blob> =>
  (await apiClient.get<Blob>(`${chapterPath(courseId, chapterId)}/media`, { responseType: 'blob' })).data

const mapRecord = (record: LearningRecordDto): LearningRecord => ({
  ...record, course: mapCourseSummary(record.course),
})

export const recordChapterVisit = async (courseId: string, chapterId: string): Promise<LearningRecord> =>
  mapRecord((await apiClient.post<LearningRecordDto>(`/me/learning/${encodeURIComponent(courseId)}/chapters/${encodeURIComponent(chapterId)}/visit`)).data)

export const listLearningPage = async (page = 1, pageSize = 20): Promise<Page<LearningRecord>> => {
  const { data } = await apiClient.get<Page<LearningRecordDto>>('/me/learning', { params: { page, pageSize } })
  return { ...data, items: data.items.map(mapRecord) }
}

export const listFavoritesPage = async (page = 1, pageSize = 20): Promise<Page<ReturnType<typeof mapCourseSummary>>> => {
  const { data } = await apiClient.get<Page<CourseSummaryDto>>('/me/favorites', { params: { page, pageSize } })
  return { ...data, items: data.items.map(mapCourseSummary) }
}

export const addFavorite = async (courseId: string): Promise<boolean> =>
  (await apiClient.put<{ favorited: boolean }>(`/me/favorites/${encodeURIComponent(courseId)}`)).data.favorited

export const removeFavorite = async (courseId: string): Promise<boolean> =>
  (await apiClient.delete<{ favorited: boolean }>(`/me/favorites/${encodeURIComponent(courseId)}`)).data.favorited
