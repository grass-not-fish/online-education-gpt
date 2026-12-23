import type { Gender } from '@/types/auth'
import type { OrderStatus, PurchaseKind } from '@/types/commerce'
import type { CourseSummaryDto, OrderDto } from './dto'

const unknownValue = (field: string, value: string): never => {
  throw new Error(`Unknown ${field}: ${value}`)
}

export const fromDtoGender = (value: string): Gender => {
  switch (value) {
    case 'undisclosed': return 'unspecified'
    case 'female': case 'male': return value
    default: return unknownValue('gender', value)
  }
}

export const toDtoGender = (value: Gender): 'undisclosed' | 'female' | 'male' => {
  switch (value) {
    case 'unspecified': return 'undisclosed'
    case 'female': case 'male': return value
    default: return unknownValue('gender', value)
  }
}

export const fromDtoPurchaseKind = (value: string): PurchaseKind => {
  switch (value) {
    case 'group_buy': return 'group-buy'
    case 'regular': case 'seckill': return value
    default: return unknownValue('purchaseKind', value)
  }
}

export const toDtoPurchaseKind = (value: PurchaseKind): 'regular' | 'group_buy' | 'seckill' => {
  switch (value) {
    case 'group-buy': return 'group_buy'
    case 'regular': case 'seckill': return value
    default: return unknownValue('purchaseKind', value)
  }
}

export const fromDtoOrderStatus = (value: string): OrderStatus => {
  switch (value) {
    case 'pending_payment': return 'pending-payment'
    case 'pending_group': return 'pending-group'
    case 'paid': case 'refunded': case 'cancelled': return value
    default: return unknownValue('orderStatus', value)
  }
}

export const fileUrl = (fileId: string | null): string =>
  fileId === null ? '' : `/api/files/${encodeURIComponent(fileId)}`

export const mapCourseSummary = (dto: CourseSummaryDto) => ({
  id: dto.id,
  title: dto.title,
  type: dto.type,
  cover: fileUrl(dto.coverFileId),
  summary: dto.summary,
  instructor: dto.instructor,
  originalPrice: dto.originalPrice,
  salePrice: dto.salePrice,
  status: dto.status,
  createdAt: dto.createdAt,
})

export const mapOrder = (dto: Pick<OrderDto, 'id' | 'courseId' | 'purchaseKind' | 'status' | 'originalPrice' | 'currentPrice' | 'discountAmount' | 'payableAmount'>) => ({
  id: dto.id,
  courseId: dto.courseId,
  purchaseKind: fromDtoPurchaseKind(dto.purchaseKind),
  status: fromDtoOrderStatus(dto.status),
  originalPrice: dto.originalPrice,
  currentPrice: dto.currentPrice,
  discountAmount: dto.discountAmount,
  payableAmount: dto.payableAmount,
})
