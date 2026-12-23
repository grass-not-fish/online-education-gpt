export type ActivityLifecycle = 'upcoming' | 'active' | 'ended' | 'cancelled';

export interface PromotionTiming {
  startAt: Date;
  endAt: Date;
  cancelledAt: Date | null;
}

export function activityState(promotion: PromotionTiming, now: Date): ActivityLifecycle {
  if (promotion.cancelledAt) return 'cancelled';
  if (now < promotion.startAt) return 'upcoming';
  if (now >= promotion.endAt) return 'ended';
  return 'active';
}

export function assertUpcomingMutation(promotion: PromotionTiming, now: Date): void {
  if (activityState(promotion, now) !== 'upcoming') throw new Error('PROMOTION_NOT_UPCOMING');
}

export function isPromotionVisible(
  promotion: PromotionTiming & { state: 'published' | 'downlisted' | 'cancelled' },
  courseStatus: string,
  now: Date,
): boolean {
  return (
    promotion.state === 'published' &&
    courseStatus === 'published' &&
    activityState(promotion, now) !== 'cancelled'
  );
}
