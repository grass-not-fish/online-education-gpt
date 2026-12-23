import { listFeatured, type CoursePreview } from '@/api/courses'
import { listHomePromotions } from '@/api/promotions'
import type { HomePromotionsDto } from '@/api/dto'

export const listFeaturedCourses = (): Promise<CoursePreview[]> => listFeatured()

export const listActiveHomePromotions = (): Promise<HomePromotionsDto> => listHomePromotions()
