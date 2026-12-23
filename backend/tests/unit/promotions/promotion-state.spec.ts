import {
  activityState,
  assertUpcomingMutation,
  isPromotionVisible,
} from '../../../src/modules/promotions/promotion-state';

describe('promotion state', () => {
  const now = new Date('2026-11-27T08:00:00.000Z');

  it('uses server time to derive upcoming, active and ended states', () => {
    expect(
      activityState(
        {
          startAt: new Date('2026-11-27T09:00:00.000Z'),
          endAt: new Date('2026-11-27T10:00:00.000Z'),
          cancelledAt: null,
        },
        now,
      ),
    ).toBe('upcoming');
    expect(
      activityState(
        {
          startAt: new Date('2026-11-27T07:00:00.000Z'),
          endAt: new Date('2026-11-27T09:00:00.000Z'),
          cancelledAt: null,
        },
        now,
      ),
    ).toBe('active');
    expect(
      activityState(
        { startAt: new Date('2026-11-27T06:00:00.000Z'), endAt: now, cancelledAt: null },
        now,
      ),
    ).toBe('ended');
  });

  it('allows edits and cancellation only before the activity starts', () => {
    expect(() =>
      assertUpcomingMutation(
        {
          startAt: new Date('2026-11-27T09:00:00.000Z'),
          endAt: new Date('2026-11-27T10:00:00.000Z'),
          cancelledAt: null,
        },
        now,
      ),
    ).not.toThrow();
    expect(() =>
      assertUpcomingMutation(
        {
          startAt: new Date('2026-11-27T07:00:00.000Z'),
          endAt: new Date('2026-11-27T09:00:00.000Z'),
          cancelledAt: null,
        },
        now,
      ),
    ).toThrow('PROMOTION_NOT_UPCOMING');
  });

  it('downlisting changes visibility without changing lifecycle dates', () => {
    const promotion = {
      state: 'downlisted' as const,
      startAt: new Date('2026-11-27T07:00:00.000Z'),
      endAt: new Date('2026-11-27T09:00:00.000Z'),
      cancelledAt: null,
    };
    expect(isPromotionVisible(promotion, 'published', now)).toBe(false);
    expect(isPromotionVisible({ ...promotion, state: 'published' }, 'published', now)).toBe(true);
    expect(promotion.startAt.toISOString()).toBe('2026-11-27T07:00:00.000Z');
  });
});
