import { Module } from '@nestjs/common';

import { PromotionLocksRepository } from '../../core/database/promotion-locks.repository';
import { IdempotencyModule } from '../../core/idempotency/idempotency.module';
import {
  GroupSettlementHost,
  GroupSettlementProcessor,
} from '../../queues/group-settlement.processor';
import { AuthModule } from '../auth/auth.module';
import { CouponsModule } from '../coupons/coupons.module';
import { EntitlementsModule } from '../learning/entitlements.module';
import { OrdersModule } from '../orders/orders.module';
import { AdminPromotionsController } from './admin-promotions.controller';
import { GroupBuyService } from './group-buy.service';
import { PromotionsController } from './promotions.controller';
import { PROMOTION_CLOCK, PromotionsService } from './promotions.service';
import { PromotionsRepository } from './promotions.repository';
import { SeckillService } from './seckill.service';
import { SettlementService } from './settlement.service';

@Module({
  imports: [AuthModule, CouponsModule, EntitlementsModule, OrdersModule, IdempotencyModule],
  controllers: [PromotionsController, AdminPromotionsController],
  providers: [
    PromotionsRepository,
    PromotionLocksRepository,
    PromotionsService,
    GroupBuyService,
    SeckillService,
    SettlementService,
    GroupSettlementProcessor,
    GroupSettlementHost,
    { provide: PROMOTION_CLOCK, useValue: () => new Date() },
  ],
  exports: [PromotionsService, SettlementService],
})
export class PromotionsModule {}
