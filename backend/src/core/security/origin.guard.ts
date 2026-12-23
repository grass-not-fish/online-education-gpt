import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';

import type { AuthOptions } from './jwt.service';

@Injectable()
export class OriginGuard implements CanActivate {
  constructor(@Inject('AUTH_OPTIONS') private readonly options: AuthOptions) {}

  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<FastifyRequest>();
    const origin = request.headers.origin;
    const referer = request.headers.referer;
    const requestOrigin = origin ?? (referer ? new URL(referer).origin : undefined);
    if (!this.options.corsOrigin || requestOrigin !== new URL(this.options.corsOrigin).origin) {
      throw new ForbiddenException({ code: 'INVALID_ORIGIN', message: '请求来源无效' });
    }
    return true;
  }
}
