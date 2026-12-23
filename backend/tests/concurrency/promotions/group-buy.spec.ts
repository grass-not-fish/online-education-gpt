/* eslint-disable @typescript-eslint/require-await */
import { GroupBuyService } from '../../../src/modules/promotions/group-buy.service';

describe('group buy transaction', () => {
  it('locks the group, rejects excess members before order creation and succeeds once', async () => {
    const group = {
      id: 'group',
      promotionId: 'promotion',
      status: 'forming',
      memberCount: 1,
      targetSize: 2,
    };
    const repository = {
      transaction: async (work: (transaction: object) => Promise<unknown>) => work({}),
      lockGroup: jest.fn(async () => group),
      activePromotionForUpdate: jest.fn(async () => ({ id: 'promotion', type: 'group_buy' })),
      addMember: jest.fn(async () => ({ memberCount: ++group.memberCount })),
      succeedGroup: jest.fn(async () => {
        group.status = 'succeeded';
        return group;
      }),
      completeGroupOrders: jest.fn(async () => []),
    };
    const orders = { createPaidPromotionOrder: jest.fn(async () => ({ id: 'order-2' })) };
    const entitlements = { grant: jest.fn() };
    const service = new GroupBuyService(
      repository as never,
      orders as never,
      entitlements as never,
      () => new Date('2026-11-27T08:00:00.000Z'),
    );

    await expect(service.join('user-2', 'group', 'quote-2')).resolves.toMatchObject({
      status: 'succeeded',
      order: { id: 'order-2', status: 'paid' },
    });
    await expect(service.join('user-3', 'group', 'quote-3')).rejects.toMatchObject({
      response: { code: 'GROUP_NOT_JOINABLE' },
    });
    expect(orders.createPaidPromotionOrder).toHaveBeenCalledTimes(1);
    expect(repository.succeedGroup).toHaveBeenCalledTimes(1);
  });

  it('rejects a quoted join when the promotion or course was downlisted before payment', async () => {
    const repository = {
      transaction: async (work: (transaction: object) => Promise<unknown>) => work({}),
      lockGroup: jest.fn(async () => ({
        id: 'group',
        promotionId: 'promotion',
        status: 'forming',
        memberCount: 1,
        targetSize: 3,
        expiresAt: new Date('2026-11-27T09:00:00.000Z'),
      })),
      activePromotionForUpdate: jest.fn(async () => null),
    };
    const orders = { createPaidPromotionOrder: jest.fn() };
    const service = new GroupBuyService(
      repository as never,
      orders as never,
      { grant: jest.fn() } as never,
      () => new Date('2026-11-27T08:00:00.000Z'),
    );

    await expect(service.join('user', 'group', 'quote')).rejects.toMatchObject({
      response: { code: 'GROUP_NOT_JOINABLE' },
    });
    expect(orders.createPaidPromotionOrder).not.toHaveBeenCalled();
  });
});
