import { NotFoundException } from '@nestjs/common';

import { adminOrderWhere, OrdersRepository } from '../../../src/modules/orders/orders.repository';
import { OrdersService } from '../../../src/modules/orders/orders.service';

describe('admin order queries', () => {
  const now = new Date('2026-12-30T08:00:00.000Z');
  const filters = { page: 2, pageSize: 20 };

  it('combines course and username fuzzy search with status and a recent window', () => {
    expect(
      adminOrderWhere(
        { ...filters, courseName: ' Vue ', username: ' 林 ', status: 'paid', timeRange: 'week' },
        now,
      ),
    ).toEqual({
      course: { is: { title: { contains: 'Vue', mode: 'insensitive' } } },
      user: {
        is: {
          OR: [
            { nickname: { contains: '林', mode: 'insensitive' } },
            { email: { contains: '林', mode: 'insensitive' } },
          ],
        },
      },
      status: 'paid',
      createdAt: { gte: new Date('2026-12-23T08:00:00.000Z'), lte: now },
    });
  });

  it('uses distinct 15-day, 30-day and older-than-30-day boundaries', () => {
    expect(adminOrderWhere({ ...filters, timeRange: 'fifteen_days' }, now).createdAt).toEqual({
      gte: new Date('2026-12-15T08:00:00.000Z'),
      lte: now,
    });
    expect(adminOrderWhere({ ...filters, timeRange: 'month' }, now).createdAt).toEqual({
      gte: new Date('2026-11-30T08:00:00.000Z'),
      lte: now,
    });
    expect(adminOrderWhere({ ...filters, timeRange: 'older' }, now).createdAt).toEqual({
      lt: new Date('2026-11-30T08:00:00.000Z'),
    });
  });

  it('paginates and counts with the same filters', async () => {
    const order = {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(27),
    };
    const repository = new OrdersRepository({ order } as never);
    const result = await repository.listAdminOrders({ ...filters, status: 'refunded' }, now);
    expect(result).toEqual({ items: [], total: 27 });
    expect(order.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: 'refunded' },
        skip: 20,
        take: 20,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
    );
    expect(order.count).toHaveBeenCalledWith({ where: { status: 'refunded' } });
  });

  it('returns JSON-safe money and a 404 for an unknown detail', async () => {
    const record = {
      id: 'order',
      originalPrice: 10_000n,
      currentPrice: 8_000n,
      discountAmount: 1_000n,
      payableAmount: 7_000n,
      course: { title: '课程' },
      user: { nickname: '用户' },
    };
    const repository = {
      listAdminOrders: jest.fn().mockResolvedValue({ items: [record], total: 1 }),
      adminOrderDetail: jest.fn().mockResolvedValueOnce(record).mockResolvedValueOnce(null),
    };
    const service = new OrdersService(
      repository as never,
      {} as never,
      {} as never,
      {} as never,
      () => now,
    );
    const page = await service.listAdmin({ ...filters });
    expect(page.items[0]).toMatchObject({ payableAmount: 7000, course: { title: '课程' } });
    expect(() => JSON.stringify(page)).not.toThrow();
    await expect(service.adminDetail('order')).resolves.toMatchObject({ originalPrice: 10000 });
    await expect(service.adminDetail('missing')).rejects.toBeInstanceOf(NotFoundException);
  });
});
