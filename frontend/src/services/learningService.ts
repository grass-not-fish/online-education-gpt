import { listLearningPage, readChapter, readChapterMedia, recordChapterVisit } from '@/api/learning'
import type { LearningRecord } from '@/api/learning'
import type { Chapter } from '@/types/course'

export type { LearningRecord } from '@/api/learning'

export const getChapter = async (courseId: string, chapterId: string): Promise<Chapter> => {
  const chapter = await readChapter(courseId, chapterId)
  if (chapter.type === 'article') {
    return { id: chapter.id, title: chapter.title, type: 'article', order: 0, content: chapter.contentHtml ?? '' }
  }
  return { id: chapter.id, title: chapter.title, type: chapter.type, order: 0, source: '' }
}

export const getChapterMediaUrl = async (courseId: string, chapterId: string): Promise<string> =>
  URL.createObjectURL(await readChapterMedia(courseId, chapterId))

export const visitChapter = async (_userId: string, courseId: string, chapterId: string): Promise<LearningRecord> =>
  recordChapterVisit(courseId, chapterId)

export const listLearningRecords = async (_userId: string): Promise<LearningRecord[]> => {
  void _userId
  const records: LearningRecord[] = []
  for (let page = 1; ; page += 1) {
    const response = await listLearningPage(page)
    records.push(...response.items)
    if (records.length >= response.total || response.items.length === 0) return records
  }
}

export const getLearningRecord = async (userId: string, courseId: string): Promise<LearningRecord | null> =>
  (await listLearningRecords(userId)).find((record) => record.courseId === courseId) ?? null
