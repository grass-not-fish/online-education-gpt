import { Injectable } from '@nestjs/common';

export interface PriceSnapshot {
  originalPrice: number;
  currentPrice: number;
  discountAmount: number;
  payableAmount: number;
}

@Injectable()
export class PricingService {
  calculate(originalPrice: number, currentPrice: number, couponAmount = 0): PriceSnapshot {
    const discountAmount = Math.min(currentPrice, Math.max(0, couponAmount));
    return {
      originalPrice,
      currentPrice,
      discountAmount,
      payableAmount: currentPrice - discountAmount,
    };
  }

  expiresAt(now: Date): Date {
    return new Date(now.getTime() + 10 * 60_000);
  }
}
