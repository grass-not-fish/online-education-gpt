import { addFavorite, listFavoritesPage, removeFavorite } from '@/api/learning'
import type { CourseSummary } from '@/api/courses'

export const listFavoriteCourses = async (_userId: string): Promise<CourseSummary[]> => {
  void _userId
  const courses: CourseSummary[] = []
  for (let page = 1; ; page += 1) {
    const response = await listFavoritesPage(page)
    courses.push(...response.items)
    if (courses.length >= response.total || response.items.length === 0) return courses
  }
}

export const isCourseFavorite = async (userId: string, courseId: string): Promise<boolean> =>
  (await listFavoriteCourses(userId)).some((course) => course.id === courseId)

export const toggleCourseFavorite = async (
  _userId: string,
  courseId: string,
  currentlyFavorited = false,
): Promise<boolean> =>
  currentlyFavorited ? removeFavorite(courseId) : addFavorite(courseId)
