import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { IdempotencyModule } from '../../core/idempotency/idempotency.module';
import { AdminCouponsController } from './admin-coupons.controller';
import { COUPON_CLOCK, CouponService } from './coupons.service';
import { CouponsController } from './coupons.controller';
import { CouponRepository } from './coupons.repository';

@Module({
  imports: [AuthModule, IdempotencyModule],
  controllers: [CouponsController, AdminCouponsController],
  providers: [
    CouponRepository,
    CouponService,
    { provide: COUPON_CLOCK, useValue: () => new Date() },
  ],
  exports: [CouponService],
})
export class CouponsModule {}
