import { defineStore } from 'pinia'
import { getPublicPromotion, joinGroupRequest, purchaseSeckillRequest, startGroupRequest } from '@/api/promotions'

import { listApiUsableCoupons } from '@/services/couponService'
import { getPublishedCourse } from '@/services/courseService'
import { createApiOrder, mapApiOrder, payApiOrder, quoteApiOrder } from '@/services/orderService'
import type { ApiOrderQuote } from '@/services/orderService'
import type { PublicCourseDetail } from '@/api/courses'
import type { Order, OrderQuote, UserCoupon } from '@/types/commerce'
import type { Course } from '@/types/course'

export interface CheckoutContext {
  purchaseKind: 'regular' | 'group-buy' | 'seckill'
  promotionId?: string | null
  groupId?: string | null
}

export const useCheckoutStore = defineStore('checkout', {
  state: () => ({
    course: null as Course | PublicCourseDetail | null,
    coupons: [] as UserCoupon[],
    selectedCouponId: null as string | null,
    requestedCourseId: null as string | null,
    purchaseKind: 'regular' as CheckoutContext['purchaseKind'],
    promotionId: null as string | null,
    groupId: null as string | null,
    groupStatus: null as string | null,
    currentPrice: null as number | null,
    quote: null as OrderQuote | null,
    apiQuote: null as ApiOrderQuote | null,
    pendingOrderId: null as string | null,
    createKey: null as string | null,
    payKey: null as string | null,
    quoteVersion: 0,
    loading: false,
    submitting: false,
    errorMessage: '',
  }),
  actions: {
    async load(
      userId: string,
      courseId: string,
      context: CheckoutContext = { purchaseKind: 'regular' },
    ): Promise<void> {
      this.loading = true
      this.errorMessage = ''
      this.requestedCourseId = courseId
      this.course = null
      this.coupons = []
      this.selectedCouponId = null
      this.quote = null
      this.apiQuote = null
      this.pendingOrderId = null
      this.createKey = null
      this.payKey = null
      this.purchaseKind = context.purchaseKind
      this.promotionId = context.promotionId ?? null
      this.groupId = context.groupId ?? null
      this.groupStatus = null
      this.currentPrice = null
      try {
        const course = await getPublishedCourse(courseId)
        if (!course || course.status !== 'published') throw new Error('课程当前不可购买')
        if (context.purchaseKind !== 'regular') {
          const response = await getPublicPromotion(context.purchaseKind, context.promotionId ?? '')
          const promotion = response.item
          if (
            promotion.courseId !== courseId ||
            promotion.type !== context.purchaseKind ||
            promotion.lifecycle !== 'active' ||
            (promotion.type === 'seckill' && promotion.remainingStock <= 0)
          ) {
            throw new Error('活动当前不可参与')
          }
          this.currentPrice = promotion.price
        }
        this.course = course
        this.coupons = (await listApiUsableCoupons(courseId)).map(({ coupon }) => coupon as UserCoupon)
        this.selectedCouponId = null
        await this.refreshQuote(userId)
      } catch (error) {
        this.errorMessage = error instanceof Error ? error.message : '结算信息读取失败'
      } finally {
        this.loading = false
      }
    },
    async selectCoupon(userId: string, couponId: string | null): Promise<void> {
      this.selectedCouponId = couponId
      await this.refreshQuote(userId)
    },
    async refreshQuote(userId: string): Promise<void> {
      void userId
      if (!this.course) return
      if (this.course) {
        const version = ++this.quoteVersion
        this.quote = null
        this.apiQuote = null
        this.pendingOrderId = null
        this.createKey = null
        this.payKey = null
        try {
          const quoted = await quoteApiOrder(this.course.id, this.selectedCouponId,
            { purchaseKind: this.purchaseKind, promotionId: this.promotionId, groupId: this.groupId })
          if (version !== this.quoteVersion) return
          this.apiQuote = quoted
          this.quote = { courseId: quoted.courseId, purchaseKind: this.purchaseKind, promotionId: this.promotionId,
            couponId: this.selectedCouponId, originalPrice: quoted.originalPrice,
            currentPrice: quoted.currentPrice, discount: quoted.discount, paidAmount: quoted.paidAmount }
          this.errorMessage = ''
        } catch (error) {
          if (version === this.quoteVersion) this.errorMessage = error instanceof Error ? error.message : '报价失败'
        }
        return
      }
    },
    async submit(userId: string): Promise<Order> {
      if (
        !this.course ||
        this.course.id !== this.requestedCourseId ||
        this.submitting
      ) {
        throw new Error('订单信息已失效，请重新加载')
      }
      this.submitting = true
      this.errorMessage = ''
      try {
        if (!this.apiQuote || !this.quote || Date.parse(this.apiQuote.expiresAt) <= Date.now()) {
            await this.refreshQuote(userId)
            if (!this.apiQuote) throw new Error(this.errorMessage || '报价已过期，请重新报价')
            throw new Error('报价已更新，请核对金额后重新提交')
        }
        if (this.purchaseKind === 'regular') {
          this.createKey ??= crypto.randomUUID()
          let order = this.pendingOrderId
            ? null : await createApiOrder(userId, this.apiQuote.id, this.createKey)
          if (order) this.pendingOrderId = order.id
          if (order?.status === 'paid') return order
          this.payKey ??= crypto.randomUUID()
          order = await payApiOrder(userId, this.pendingOrderId!, this.payKey)
          if (order.status !== 'paid') throw new Error('支付尚未完成，请稍后重试')
          return order
        }
        if (this.purchaseKind === 'group-buy' && this.promotionId) {
          this.createKey ??= crypto.randomUUID()
          const group = this.groupId
            ? await joinGroupRequest(this.groupId, this.apiQuote.id, this.createKey)
            : await startGroupRequest(this.promotionId, this.apiQuote.id, this.createKey)
          this.groupStatus = group.status
          return mapApiOrder(group.order, userId)
        }
        if (this.purchaseKind === 'seckill' && this.promotionId) {
          this.createKey ??= crypto.randomUUID()
          return mapApiOrder(await purchaseSeckillRequest(this.promotionId, this.apiQuote.id, this.createKey), userId)
        }
        throw new Error('活动信息已失效')
      } catch (error) {
        this.errorMessage = error instanceof Error ? error.message : '订单提交失败'
        throw error
      } finally {
        this.submitting = false
      }
    },
  },
})
