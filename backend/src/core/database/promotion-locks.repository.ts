import { Injectable } from '@nestjs/common';

import type { TransactionClient } from './transaction.types';

@Injectable()
export class PromotionLocksRepository {
  lockCourse(transaction: TransactionClient, courseId: string) {
    return transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${courseId}, 0))`;
  }
}
