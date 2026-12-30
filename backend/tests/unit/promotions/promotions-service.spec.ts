/* eslint-disable @typescript-eslint/require-await */
import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import { PromotionInputDto } from '../../../src/modules/promotions/promotions.dto';
import { PromotionsService } from '../../../src/modules/promotions/promotions.service';

describe('PromotionsService responses and lifecycle', () => {
  const now = new Date('2026-11-27T08:00:00.000Z');

  it('requires a nonblank activity title in creation requests', () => {
    const request = {
      courseId: '550e8400-e29b-41d4-a716-446655440000',
      type: 'seckill',
      price: 1_500,
      totalStock: 10,
      startAt: '2026-11-28T08:00:00Z',
      endAt: '2026-11-29T08:00:00Z',
    };
    for (const title of [undefined, '   ']) {
      const errors = validateSync(plainToInstance(PromotionInputDto, { ...request, title }));
      expect(errors.some((error) => error.property === 'title')).toBe(true);
    }
    expect(
      validateSync(plainToInstance(PromotionInputDto, { ...request, title: '周末秒杀' })),
    ).toEqual([]);
  });

  it('returns JSON-safe money for real-shaped public promotion records', async () => {
    const repository = {
      listPublic: jest.fn(async () => [
        {
          id: 'promotion',
          title: '自定义秒杀名称',
          type: 'seckill',
          price: 1_500n,
          startAt: new Date('2026-11-27T07:00:00.000Z'),
          endAt: new Date('2026-11-27T09:00:00.000Z'),
          cancelledAt: null,
          course: { id: 'course', title: '课程', status: 'published', originalPrice: 5_000n },
          groupBuyRule: null,
          seckillRule: { totalStock: 10, remainingStock: 3 },
        },
      ]),
    };
    const service = new PromotionsService(repository as never, {} as never, () => now);
    const response = await service.listPublic('seckill');
    expect(() => JSON.stringify(response)).not.toThrow();
    expect(response.items[0]).toMatchObject({
      title: '自定义秒杀名称',
      price: 1_500,
      course: { originalPrice: 5_000 },
    });
  });

  it('stores a custom activity title when creating a promotion', async () => {
    const repository = {
      transaction: jest.fn((work: (transaction: object) => Promise<unknown>) => work({})),
      findCourse: jest.fn(async () => ({ id: 'course' })),
      create: jest.fn(async (_transaction: object, input: { title: string }) => ({
        ...input,
        id: 'promotion',
        courseId: 'course',
        type: 'group_buy' as const,
        price: 1_500n,
        startAt: new Date('2026-11-28T08:00:00Z'),
        endAt: new Date('2026-11-29T08:00:00Z'),
        cancelledAt: null,
        course: { id: 'course', title: '原课程名', originalPrice: 5_000n },
      })),
    };
    const locks = { lockCourse: jest.fn(async () => undefined) };
    const service = new PromotionsService(repository as never, locks as never, () => now);
    const created = await service.create({
      courseId: 'course',
      title: ' 周末拼团 ',
      type: 'group-buy',
      price: 1_500,
      targetSize: 2,
      startAt: '2026-11-28T08:00:00Z',
      endAt: '2026-11-29T08:00:00Z',
    });
    expect(repository.create).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ title: '周末拼团' }),
    );
    expect(created.title).toBe('周末拼团');
  });

  it('does not republish a cancelled activity', async () => {
    const repository = {
      find: jest.fn(async () => ({
        id: 'promotion',
        type: 'seckill',
        price: 1_500n,
        state: 'cancelled',
        startAt: new Date('2026-11-27T09:00:00.000Z'),
        endAt: new Date('2026-11-27T10:00:00.000Z'),
        cancelledAt: new Date('2026-11-27T07:00:00.000Z'),
      })),
      setState: jest.fn(),
    };
    const service = new PromotionsService(repository as never, {} as never, () => now);
    await expect(service.setVisibility('promotion', 1, 'published')).rejects.toMatchObject({
      response: { code: 'PROMOTION_NOT_MUTABLE' },
    });
    expect(repository.setState).not.toHaveBeenCalled();
  });
});
