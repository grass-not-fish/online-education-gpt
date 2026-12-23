/** 课程及章节支持的内容媒介。 */
export type CourseType = 'video' | 'audio' | 'article'
/** 课程在管理流程中的发布状态。 */
export type CourseStatus = 'draft' | 'published' | 'downlisted'

/** 三类章节共享的排序与展示字段。 */
interface ChapterBase {
  id: string
  title: string
  order: number
}

/** 视频课程章节。 */
export interface VideoChapter extends ChapterBase {
  type: 'video'
  source: string
}

/** 音频课程章节。 */
export interface AudioChapter extends ChapterBase {
  type: 'audio'
  source: string
}

/** 图文课程章节。 */
export interface ArticleChapter extends ChapterBase {
  type: 'article'
  content: string
}

/** 以 type 字段区分内容载体的章节联合类型。 */
export type Chapter = VideoChapter | AudioChapter | ArticleChapter

/** 三类课程共享的业务字段。 */
interface CourseBase {
  id: string
  title: string
  cover: string
  summary: string
  description: string
  instructor: string
  originalPrice: number
  salePrice: number
  status: CourseStatus
  enrollmentCount: number
  createdAt: string
  /** 首个章节一旦保存即永久锁定课程类型，即使后续删除全部章节。 */
  typeLocked?: boolean
}

/** 仅包含视频章节的视频课程。 */
export interface VideoCourse extends CourseBase {
  type: 'video'
  chapters: VideoChapter[]
}

/** 仅包含音频章节的音频课程。 */
export interface AudioCourse extends CourseBase {
  type: 'audio'
  chapters: AudioChapter[]
}

/** 仅包含图文章节的图文课程。 */
export interface ArticleCourse extends CourseBase {
  type: 'article'
  chapters: ArticleChapter[]
}

/** 以 type 字段锁定章节类型的课程联合类型。 */
export type Course = VideoCourse | AudioCourse | ArticleCourse

/** 用户收藏课程的唯一关系记录。 */
export interface CourseFavorite {
  id: string
  userId: string
  courseId: string
  createdAt: string
}

/** 用户访问章节后形成的课程学习记录。 */
export interface LearningRecord {
  id: string
  userId: string
  courseId: string
  visitedChapterIds: string[]
  lastChapterId: string | null
  lastVisitedAt: string
  completed: boolean
}
