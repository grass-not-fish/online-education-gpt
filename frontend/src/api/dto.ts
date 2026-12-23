/** Transport shapes verified against backend response DTOs and controllers. */
export interface Page<T> {
  items: T[]
  page: number
  pageSize: number
  total: number
}

export interface ApiErrorDto {
  code?: unknown
  message?: unknown
  fieldErrors?: unknown
  hitWords?: unknown
  requestId?: unknown
}

export interface PublicUserDto {
  id: string
  email: string
  nickname: string
  avatarFileId: string | null
  gender: string
  role: 'user' | 'admin'
}

export interface AuthSessionDto {
  accessToken: string
  user: PublicUserDto
}

export interface CourseSummaryDto {
  id: string
  title: string
  type: 'video' | 'audio' | 'article'
  coverFileId: string | null
  summary: string
  instructor: string
  originalPrice: number
  salePrice: number
  status: 'draft' | 'published' | 'downlisted'
  createdAt: string
}

export interface FeaturedCourseDto {
  id: string
  title: string
  type: 'video' | 'audio' | 'article'
  originalPrice: number
  salePrice: number
  createdAt: string
}

export interface CourseDetailDto extends CourseSummaryDto {
  descriptionHtml: string
  chapters: Array<{ id: string; title: string; order: number }>
  entitlement: { purchased: boolean; learningAvailable: boolean; pendingGroup: boolean; source: string | null }
}

export interface HomePromotionDto {
  id: string
  type: 'group-buy' | 'seckill'
  lifecycle: 'active'
  price: number
  startAt: string
  endAt: string
}

export interface HomePromotionsDto {
  items: HomePromotionDto[]
  serverTime: string
}

export interface PromotionDto {
  id: string
  courseId: string
  type: 'group-buy' | 'seckill'
  title: string
  price: number
  startAt: string
  endAt: string
  lifecycle: 'upcoming' | 'active' | 'ended'
  groupBuyRule?: { targetSize: number } | null
  seckillRule?: { totalStock: number; remainingStock: number } | null
  groups?: Array<{ id: string; memberCount: number; status: string; remainingSlots: number; expiresAt: string }>
  serverTime?: string
}

export interface PromotionListDto {
  items: PromotionDto[]
  serverTime: string
}

export interface QuoteDto {
  id: string
  courseId: string
  purchaseKind: string
  originalPrice: number
  currentPrice: number
  discountAmount: number
  payableAmount: number
  expiresAt: string
}

export interface OrderDto extends Omit<QuoteDto, 'expiresAt'> {
  promotionId?: string | null
  couponId?: string | null
  orderNo: string
  quoteId: string
  status: string
  expiresAt: string | null
  paidAt: string | null
  createdAt: string
}
