/** 订单对应的课程购买入口。 */
export type PurchaseKind = 'regular' | 'group-buy' | 'seckill'
/** 订单从支付到成团或退款的业务状态。 */
export type OrderStatus =
  | 'pending-payment'
  | 'pending-group'
  | 'paid'
  | 'refunded'
  | 'cancelled'

/** 一笔课程交易的价格、来源和状态快照。 */
export interface Order {
  id: string
  userId: string
  courseId: string
  purchaseKind: PurchaseKind
  promotionId: string | null
  couponId: string | null
  originalPrice: number
  currentPrice: number
  discount: number
  paidAmount: number
  status: OrderStatus
  createdAt: string
}

/** 管理员创建的固定金额优惠券模板。 */
export interface CouponTemplate {
  id: string
  name: string
  amount: number
  startAt: string
  endAt: string
  courseIds: string[]
  totalQuantity: number
  perUserLimit: number
  enabled: boolean
  /** 每次从停用切换为启用时递增；缺失表示需要兼容的旧数据。 */
  activationVersion?: number
}

/** 用户优惠券的领取与使用状态。 */
export type UserCouponStatus = 'unused' | 'used' | 'restored' | 'invalidated'

/** 用户领取某个优惠券模板后生成的记录。 */
export interface UserCoupon {
  id: string
  templateId: string
  userId: string
  status: UserCouponStatus
  claimedAt: string
  usedAt: string | null
  /** 领取时的模板启用批次；缺失表示需要兼容的旧数据。 */
  activationVersion?: number
}

/** 结算页展示的一次价格计算结果，所有金额均使用整数分。 */
export interface OrderQuote {
  courseId: string
  purchaseKind: PurchaseKind
  promotionId: string | null
  couponId: string | null
  originalPrice: number
  currentPrice: number
  discount: number
  paidAmount: number
}
