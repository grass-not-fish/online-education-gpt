export type CourseType = 'video' | 'audio' | 'article';
export type CourseStatus = 'draft' | 'published' | 'downlisted';

export interface ChapterRecord {
  id: string;
  courseId: string;
  title: string;
  orderNo: number;
  type: CourseType;
  mediaFileId: string | null;
  contentHtml: string | null;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CourseRecord {
  id: string;
  title: string;
  type: CourseType;
  coverFileId: string | null;
  summary: string;
  descriptionHtml: string;
  instructor: string;
  originalPrice: number;
  salePrice: number;
  status: CourseStatus;
  typeLocked: boolean;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CourseWithChapters extends CourseRecord {
  chapters: ChapterRecord[];
}

export type CourseEditableField =
  | 'title'
  | 'type'
  | 'coverFileId'
  | 'summary'
  | 'descriptionHtml'
  | 'instructor'
  | 'originalPrice'
  | 'salePrice';

export type UploadStatus = 'pending' | 'active' | 'rejected' | 'orphaned' | 'deleted';
