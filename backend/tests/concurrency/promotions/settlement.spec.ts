/* eslint-disable @typescript-eslint/require-await */
import { SettlementService } from '../../../src/modules/promotions/settlement.service';

describe('group settlement recovery', () => {
  it('finds expired groups without a queue job and refunds each member once across repeated scans', async () => {
    const group = {
      id: 'group',
      status: 'forming',
      expiresAt: new Date('2026-11-27T07:00:00.000Z'),
    };
    const order = { id: 'order', userId: 'user', couponId: 'coupon', status: 'pending_group' };
    const repository = {
      transaction: (work: (transaction: object) => Promise<unknown>) => work({}),
      expiredGroupIds: jest.fn(async () => (group.status === 'forming' ? [{ id: group.id }] : [])),
      lockGroup: jest.fn(async () => group),
      groupOrders: jest.fn(async () => (order.status === 'pending_group' ? [order] : [])),
      refundOrder: jest.fn(async () => {
        order.status = 'refunded';
      }),
      settlementEvent: jest.fn(),
      failGroup: jest.fn(async () => {
        group.status = 'failed';
      }),
    };
    const coupons = { restore: jest.fn() };
    const service = new SettlementService(
      repository as never,
      coupons as never,
      () => new Date('2026-11-27T08:00:00.000Z'),
    );

    await expect(service.settleExpiredGroups(100)).resolves.toMatchObject({
      processed: 1,
      refundedOrders: 1,
    });
    await expect(service.settleExpiredGroups(100)).resolves.toMatchObject({
      processed: 0,
      refundedOrders: 0,
    });
    expect(repository.refundOrder).toHaveBeenCalledTimes(1);
    expect(coupons.restore).toHaveBeenCalledTimes(1);
  });
});
