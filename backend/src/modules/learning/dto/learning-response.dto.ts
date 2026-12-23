import { courseSummary } from '../../courses/dto/course-response.dto';
import type { CourseRecord } from '../../courses/domain/course.types';

export interface LearningSnapshot {
  id: string;
  userId: string;
  courseId: string;
  lastChapterId: string | null;
  lastVisitedAt: Date;
  completedAt: Date | null;
  activeChapterIds: string[];
  visitedChapterIds: string[];
  course: CourseRecord;
}

export const learningResponse = (
  snapshot: LearningSnapshot,
  progress: {
    visited: number;
    total: number;
    percent: number;
    completed: boolean;
    visitedChapterIds: string[];
  },
) => ({
  id: snapshot.id,
  courseId: snapshot.courseId,
  course: courseSummary(snapshot.course),
  visitedChapterIds: progress.visitedChapterIds,
  lastChapterId: progress.visitedChapterIds.includes(snapshot.lastChapterId ?? '')
    ? snapshot.lastChapterId
    : (progress.visitedChapterIds.at(-1) ?? null),
  lastVisitedAt: snapshot.lastVisitedAt,
  completed: progress.completed,
  progress: {
    visited: progress.visited,
    total: progress.total,
    percent: progress.percent,
  },
});
