import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
  UnprocessableEntityException,
} from '@nestjs/common';

import { PromotionLocksRepository } from '../../core/database/promotion-locks.repository';
import { CacheService } from '../../core/redis/cache.service';
import { activityState, assertUpcomingMutation } from './promotion-state';
import type { PromotionInputDto, PromotionUpdateDto } from './promotions.dto';
import { PromotionsRepository } from './promotions.repository';

export const PROMOTION_CLOCK = Symbol('PROMOTION_CLOCK');
export type PromotionClock = () => Date;

const isOverlap = (error: unknown) => {
  if (typeof error !== 'object' || error === null) return false;
  const code = 'code' in error ? String(error.code) : '';
  const message = 'message' in error ? String(error.message) : '';
  return (
    code === 'P2004' ||
    code === '23P01' ||
    message.includes('promotions_no_course_overlap') ||
    message.includes('exclusion constraint')
  );
};

@Injectable()
export class PromotionsService {
  constructor(
    private readonly repository: PromotionsRepository,
    private readonly locks: PromotionLocksRepository,
    @Inject(PROMOTION_CLOCK) private readonly clock: PromotionClock,
    @Optional() private readonly cache?: CacheService,
  ) {}

  async create(input: PromotionInputDto) {
    const normalized = this.normalize(input);
    const created = await this.repository.transaction(async (transaction) => {
      await this.locks.lockCourse(transaction, input.courseId);
      if (!(await this.repository.findCourse(input.courseId, transaction))) this.courseNotFound();
      try {
        return this.response(await this.repository.create(transaction, normalized));
      } catch (error) {
        if (
          isOverlap(error) ||
          (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2034')
        ) {
          throw new ConflictException({ code: 'PROMOTION_OVERLAP', message: '该课程活动时间重叠' });
        }
        throw error;
      }
    });
    await this.cache?.invalidate('promotions');
    return created;
  }

  async update(id: string, input: PromotionUpdateDto) {
    const now = this.clock();
    const normalized = this.normalize(input);
    const updatedPromotion = await this.repository.transaction(async (transaction) => {
      const current = await this.repository.find(id, transaction);
      if (!current) this.notFound();
      try {
        assertUpcomingMutation(current, now);
      } catch {
        this.notUpcoming();
      }
      if (current.type !== normalized.type || current.courseId !== normalized.courseId) {
        throw new UnprocessableEntityException({
          code: 'PROMOTION_KIND_IMMUTABLE',
          message: '活动课程和类型不可修改',
        });
      }
      await this.locks.lockCourse(transaction, current.courseId);
      const lockedCurrent = await this.repository.find(id, transaction);
      if (!lockedCurrent) this.notFound();
      try {
        assertUpcomingMutation(lockedCurrent, this.clock());
      } catch {
        this.notUpcoming();
      }
      let updated;
      try {
        updated = await this.repository.updateUpcoming(transaction, id, input.version, normalized);
      } catch (error) {
        if (isOverlap(error)) {
          throw new ConflictException({
            code: 'PROMOTION_OVERLAP',
            message: '该课程活动时间重叠',
          });
        }
        throw error;
      }
      if (!updated) this.versionConflict();
      return this.response(updated);
    });
    await this.cache?.invalidate('promotions');
    return updatedPromotion;
  }

  listAdmin() {
    return this.repository.listAdmin().then((items) => ({
      items: items.map((item) => this.response(item)),
      serverTime: this.clock().toISOString(),
    }));
  }

  async listPublic(type: 'group_buy' | 'seckill') {
    const now = this.clock();
    return {
      items: (await this.repository.listPublic(type, now)).map((item) => this.response(item, now)),
      serverTime: now.toISOString(),
    };
  }

  async detail(id: string, type: 'group_buy' | 'seckill') {
    const now = this.clock();
    const promotion = await this.repository.findPublic(id, type, now);
    if (!promotion) this.notFound();
    return { ...this.response(promotion, now), serverTime: now.toISOString() };
  }

  async setVisibility(id: string, version: number, state: 'published' | 'downlisted') {
    const now = this.clock();
    const current = await this.repository.find(id);
    if (!current) this.notFound();
    if (activityState(current, now) === 'cancelled' || activityState(current, now) === 'ended') {
      this.notMutable();
    }
    const updated = await this.repository.setState(id, version, state, now);
    if (!updated) this.versionConflict();
    await this.cache?.invalidate('promotions');
    return this.response(updated);
  }

  async cancel(id: string, version: number) {
    const now = this.clock();
    const current = await this.repository.find(id);
    if (!current) this.notFound();
    try {
      assertUpcomingMutation(current, now);
    } catch {
      this.notUpcoming();
    }
    const updated = await this.repository.setState(id, version, 'cancelled', now, now);
    if (!updated) this.versionConflict();
    await this.cache?.invalidate('promotions');
    return this.response(updated);
  }

  private normalize(input: PromotionInputDto) {
    const startAt = new Date(input.startAt);
    const endAt = new Date(input.endAt);
    if (
      endAt <= startAt ||
      (input.type === 'group-buy' ? !input.targetSize : input.totalStock === undefined)
    ) {
      throw new UnprocessableEntityException({
        code: 'INVALID_PROMOTION',
        message: '活动规则无效',
      });
    }
    return {
      courseId: input.courseId,
      type: input.type === 'group-buy' ? ('group_buy' as const) : ('seckill' as const),
      price: BigInt(input.price),
      startAt,
      endAt,
      ...(input.targetSize === undefined ? {} : { targetSize: input.targetSize }),
      ...(input.totalStock === undefined ? {} : { totalStock: input.totalStock }),
    };
  }

  private response<
    T extends {
      price: bigint;
      type: 'group_buy' | 'seckill';
      startAt: Date;
      endAt: Date;
      cancelledAt: Date | null;
    },
  >(promotion: T, now = this.clock()) {
    const shaped = promotion as T & {
      course?: { originalPrice: bigint } & Record<string, unknown>;
      seckillRule?: { totalStock: number; remainingStock: number } | null;
      groupBuyRule?: { targetSize: number } | null;
      groups?: Array<{ memberCount: number }>;
    };
    const targetSize = shaped.groupBuyRule?.targetSize;
    return {
      ...promotion,
      price: Number(promotion.price),
      type: promotion.type === 'group_buy' ? 'group-buy' : 'seckill',
      lifecycle: activityState(promotion, now),
      ...(shaped.course
        ? {
            title: shaped.course.title,
            course: { ...shaped.course, originalPrice: Number(shaped.course.originalPrice) },
          }
        : {}),
      ...(shaped.seckillRule ? { soldOut: shaped.seckillRule.remainingStock <= 0 } : {}),
      ...(targetSize === undefined || !shaped.groups
        ? {}
        : {
            groups: shaped.groups.map((group) => ({
              ...group,
              remainingSlots: Math.max(0, targetSize - group.memberCount),
            })),
          }),
    };
  }

  private courseNotFound(): never {
    throw new NotFoundException({ code: 'COURSE_NOT_FOUND', message: '课程不存在' });
  }
  private notFound(): never {
    throw new NotFoundException({ code: 'PROMOTION_NOT_FOUND', message: '活动不存在' });
  }
  private notUpcoming(): never {
    throw new ConflictException({
      code: 'PROMOTION_NOT_UPCOMING',
      message: '仅未开始活动可修改或取消',
    });
  }
  private notMutable(): never {
    throw new ConflictException({
      code: 'PROMOTION_NOT_MUTABLE',
      message: '已取消或已结束活动不可变更',
    });
  }
  private versionConflict(): never {
    throw new ConflictException({ code: 'PROMOTION_VERSION_CONFLICT', message: '活动已被修改' });
  }
}
