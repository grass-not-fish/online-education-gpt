import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';

import type { TransactionClient } from '../../core/database/transaction.types';
import {
  CouponPolicyError,
  couponDisplayStatus,
  normalizeCouponTemplateInput,
} from './coupon-policy';
import { CouponRepository } from './coupons.repository';
import type {
  CouponTemplateCreateDto,
  CouponTemplateInputDto,
  CouponTemplateUpdateDto,
} from './dto/coupon-template.dto';

export const COUPON_CLOCK = Symbol('COUPON_CLOCK');
export type CouponClock = () => Date;

@Injectable()
export class CouponService {
  constructor(
    private readonly repository: CouponRepository,
    @Inject(COUPON_CLOCK) private readonly clock: CouponClock,
  ) {}

  listTemplates() {
    return this.repository.listTemplates();
  }

  async getTemplate(id: string) {
    const template = await this.repository.findTemplate(id);
    if (!template) this.notFound();
    return template;
  }

  async createTemplate(input: CouponTemplateCreateDto) {
    const normalized = await this.normalize(input);
    return this.repository.createTemplate({ ...normalized, enabled: input.enabled ?? false });
  }

  async updateTemplate(id: string, input: CouponTemplateUpdateDto, expectedVersion: number) {
    const normalized = await this.normalize(input);
    const template = await this.repository.updateTemplate(id, expectedVersion, normalized);
    if (!template) {
      throw new ConflictException({
        code: 'COUPON_TEMPLATE_VERSION_CONFLICT',
        message: '优惠券已启用或已被其他操作更新',
      });
    }
    return template;
  }

  async setEnabled(id: string, enabled: boolean, expectedVersion: number) {
    const template = await this.repository.setEnabled(id, enabled, expectedVersion);
    if (!template) {
      throw new ConflictException({
        code: 'COUPON_TEMPLATE_VERSION_CONFLICT',
        message: '优惠券已被其他操作更新',
      });
    }
    return template;
  }

  async claim(userId: string, templateId: string) {
    const result = await this.repository.claim(userId, templateId, this.clock());
    if (result.kind === 'not-claimable') {
      throw new ConflictException({
        code: 'COUPON_NOT_CLAIMABLE',
        message: '优惠券不存在、已停用或不在领取时间内',
      });
    }
    if (result.kind === 'exhausted') {
      throw new ConflictException({ code: 'COUPON_EXHAUSTED', message: '优惠券已领完' });
    }
    return result.coupon;
  }

  async listClaimableForCourse(courseId: string, userId: string | null) {
    const now = this.clock();
    return {
      items: await this.repository.listClaimableForCourse(courseId, userId, now),
      serverTime: now.toISOString(),
    };
  }

  async listUserCoupons(userId: string, page = 1, pageSize = 20) {
    const now = this.clock();
    const coupons = await this.repository.listUserCoupons(userId, page, pageSize);
    return {
      items: coupons.items.map(({ template, ...coupon }) => ({
        coupon: {
          ...coupon,
          status: couponDisplayStatus(coupon.status, template.endAt, now),
        },
        template: {
          ...template,
          amount: Number(template.amount),
          courseIds: template.courses.map(({ courseId }) => courseId),
          courses: undefined,
        },
      })),
      page,
      pageSize,
      total: coupons.total,
      serverTime: now.toISOString(),
    };
  }

  async listUsableForCourse(userId: string, courseId: string) {
    const now = this.clock();
    const coupons = await this.repository.listUsableForCourse(userId, courseId, now);
    return {
      items: coupons.map(({ template, ...coupon }) => ({
        coupon,
        template: {
          ...template,
          amount: Number(template.amount),
          courseIds: template.courses.map(({ courseId }) => courseId),
          courses: undefined,
        },
      })),
      serverTime: now.toISOString(),
    };
  }

  reserve(
    transaction: TransactionClient,
    userId: string,
    couponId: string,
    courseId: string,
    now: Date,
  ) {
    return this.repository.reserve(transaction, userId, couponId, courseId, now);
  }

  async use(
    transaction: TransactionClient,
    userId: string,
    couponId: string,
    orderId: string,
    usedAt: Date,
  ) {
    if (!(await this.repository.use(transaction, userId, couponId, orderId, usedAt))) {
      throw new ConflictException({ code: 'COUPON_NOT_USABLE', message: '优惠券不可用' });
    }
  }

  async restore(transaction: TransactionClient, userId: string, couponId: string) {
    if (!(await this.repository.restore(transaction, userId, couponId))) {
      throw new ConflictException({ code: 'COUPON_NOT_RESTORABLE', message: '优惠券不能恢复' });
    }
  }

  private async normalize(input: CouponTemplateInputDto) {
    try {
      return normalizeCouponTemplateInput(
        input,
        await this.repository.publishedCourseIds(input.courseIds),
      );
    } catch (error) {
      if (error instanceof CouponPolicyError) {
        throw new UnprocessableEntityException({
          code: 'INVALID_COUPON_TEMPLATE',
          message: error.message,
        });
      }
      throw error;
    }
  }

  private notFound(): never {
    throw new NotFoundException({
      code: 'COUPON_TEMPLATE_NOT_FOUND',
      message: '优惠券不存在',
    });
  }
}
