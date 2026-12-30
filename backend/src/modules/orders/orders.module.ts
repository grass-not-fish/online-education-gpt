import { Module } from '@nestjs/common';

import { IdempotencyModule } from '../../core/idempotency/idempotency.module';
import {
  PendingOrderCleanupHost,
  PendingOrderCleanupProcessor,
} from '../../queues/pending-order-cleanup.processor';
import { AuthModule } from '../auth/auth.module';
import { CouponsModule } from '../coupons/coupons.module';
import { EntitlementsModule } from '../learning/entitlements.module';
import { AdminOrdersController } from './admin-orders.controller';
import { OrdersController } from './orders.controller';
import { OrdersRepository } from './orders.repository';
import { ORDER_CLOCK, OrdersService } from './orders.service';
import { PricingService } from './pricing.service';
import { PromotionPricingRepository } from './promotion-pricing.repository';

@Module({
  imports: [AuthModule, CouponsModule, EntitlementsModule, IdempotencyModule],
  controllers: [OrdersController, AdminOrdersController],
  providers: [
    OrdersRepository,
    OrdersService,
    PricingService,
    PromotionPricingRepository,
    PendingOrderCleanupProcessor,
    PendingOrderCleanupHost,
    { provide: ORDER_CLOCK, useValue: () => new Date() },
  ],
  exports: [OrdersService, PendingOrderCleanupProcessor],
})
export class OrdersModule {}
