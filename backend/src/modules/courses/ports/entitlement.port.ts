import { Injectable } from '@nestjs/common';

export const ENTITLEMENT_PORT = Symbol('ENTITLEMENT_PORT');

export interface CourseEntitlementSummary {
  purchased: boolean;
  learningAvailable: boolean;
  pendingGroup: boolean;
  source: string | null;
}

export const NO_COURSE_ENTITLEMENT: CourseEntitlementSummary = {
  purchased: false,
  learningAvailable: false,
  pendingGroup: false,
  source: null,
};

export interface EntitlementPort {
  getEntitlement(userId: string | null, courseId: string): Promise<CourseEntitlementSummary>;
}

@Injectable()
export class DenyEntitlementAdapter implements EntitlementPort {
  getEntitlement() {
    return Promise.resolve(NO_COURSE_ENTITLEMENT);
  }
}
