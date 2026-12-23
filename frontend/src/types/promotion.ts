/** 平台支持的营销活动类型。 */
export type PromotionType = 'group-buy' | 'seckill'
/** 根据活动时间实时计算的生命周期状态。 */
export type TimedState = 'upcoming' | 'active' | 'ended'
/** 拼团实例可能处于的业务状态。 */
export type GroupStatus = 'pending' | 'succeeded' | 'failed'

/** 拼团与秒杀活动共享的字段。 */
interface PromotionBase {
  id: string
  courseId: string
  title: string
  price: number
  startAt: string
  endAt: string
  cancelled: boolean
  createdAt: string
}

/** 包含成团人数规则的拼团活动。 */
export interface GroupBuyPromotion extends PromotionBase {
  type: 'group-buy'
  targetSize: number
}

/** 包含库存规则的秒杀活动。 */
export interface SeckillPromotion extends PromotionBase {
  type: 'seckill'
  totalStock: number
  remainingStock: number
}

/** 以 type 字段区分业务规则的活动联合类型。 */
export type Promotion = GroupBuyPromotion | SeckillPromotion

/** 拼团成员及其支付订单关系。 */
export interface GroupMember {
  userId: string
  orderId: string
  joinedAt: string
  paid: boolean
}

/** 某个拼团活动下的具体团组。 */
export interface Group {
  id: string
  promotionId: string
  leaderId: string
  status: GroupStatus
  members: GroupMember[]
  createdAt: string
}
