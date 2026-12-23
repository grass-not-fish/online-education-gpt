import { type CanActivate, type ExecutionContext, HttpException, Injectable } from '@nestjs/common';

import type { AuthenticatedRequest } from '../../core/security/access-token.guard';
import { RateLimitService } from '../../core/security/rate-limit.module';

@Injectable()
export class AdminCourseRateLimitGuard implements CanActivate {
  constructor(private readonly rateLimit: RateLimitService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (request.method === 'GET' || request.method === 'HEAD') return true;
    if (!(await this.rateLimit.consume('adminWrite', request.user.id))) {
      throw new HttpException({ code: 'RATE_LIMITED', message: '请求过于频繁' }, 429);
    }
    return true;
  }
}
