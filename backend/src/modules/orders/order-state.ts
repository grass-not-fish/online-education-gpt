import { ConflictException } from '@nestjs/common';

import type { OrderStatus } from '../../generated/prisma/enums';

export function assertPayable(status: OrderStatus, expiresAt: Date | null, now: Date) {
  if (status === 'paid') return;
  if (status !== 'pending_payment') {
    throw new ConflictException({ code: 'ORDER_NOT_PAYABLE', message: '订单不可支付' });
  }
  if (!expiresAt || expiresAt <= now) {
    throw new ConflictException({ code: 'ORDER_EXPIRED', message: '订单已过期' });
  }
}
