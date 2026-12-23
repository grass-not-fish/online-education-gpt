import { Injectable } from '@nestjs/common';

import type { TransactionClient } from '../../core/database/transaction.types';
import { NO_COURSE_ENTITLEMENT, type EntitlementPort } from '../courses/ports/entitlement.port';
import {
  EntitlementRepository,
  type EntitlementSourceValue,
  type GrantEntitlementInput,
} from './entitlement.repository';

export interface EntitlementSummary {
  purchased: boolean;
  learningAvailable: boolean;
  pendingGroup: boolean;
  source: EntitlementSourceValue | null;
}

@Injectable()
export class EntitlementService implements EntitlementPort {
  constructor(private readonly repository: EntitlementRepository) {}

  async canLearn(userId: string, courseId: string): Promise<EntitlementSummary> {
    const entitlement = await this.repository.findActive(userId, courseId);
    if (entitlement) {
      return {
        purchased: true,
        learningAvailable: true,
        pendingGroup: false,
        source: entitlement.source,
      };
    }
    return {
      purchased: false,
      learningAvailable: false,
      pendingGroup: await this.repository.hasPendingGroup(userId, courseId),
      source: null,
    };
  }

  async getEntitlement(userId: string | null, courseId: string) {
    return userId ? this.canLearn(userId, courseId) : NO_COURSE_ENTITLEMENT;
  }

  grant(transaction: TransactionClient, input: GrantEntitlementInput) {
    return this.repository.grant(transaction, input);
  }
}
